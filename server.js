const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const { hashPassword, verifyPassword, signToken, requireAuth } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Health ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'CodeAlpha_EcommerceStore', timestamp: new Date().toISOString() });
});

// ---------- Auth ----------
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, address } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = hashPassword(String(password));
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, address) VALUES (?, ?, ?, ?)')
    .run(String(name).trim(), cleanEmail, passwordHash, String(address || '').trim());

  const user = {
    id: Number(info.lastInsertRowid),
    name: String(name).trim(),
    email: cleanEmail,
    address: String(address || '').trim(),
  };
  const token = signToken({ id: user.id, name: user.name, email: user.email });
  res.status(201).json({ user, token });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const row = db
    .prepare('SELECT id, name, email, password_hash, address FROM users WHERE email = ?')
    .get(cleanEmail);
  if (!row || !verifyPassword(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const user = { id: row.id, name: row.name, email: row.email, address: row.address };
  const token = signToken({ id: user.id, name: user.name, email: user.email });
  res.json({ user, token });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db
    .prepare('SELECT id, name, email, address, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user });
});

// ---------- Products ----------
app.get('/api/products', (req, res) => {
  const { category, q, sort } = req.query;
  const clauses = [];
  const params = [];

  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(String(category));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    clauses.push('(name LIKE ? OR description LIKE ? OR category LIKE ?)');
    params.push(like, like, like);
  }

  let orderBy = 'id ASC';
  if (sort === 'price_asc') orderBy = 'price ASC';
  else if (sort === 'price_desc') orderBy = 'price DESC';
  else if (sort === 'rating') orderBy = 'rating DESC';

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const products = db
    .prepare(`SELECT * FROM products ${where} ORDER BY ${orderBy}`)
    .all(...params)
    .map((p) => ({ ...p, specs: JSON.parse(p.specs || '{}') }));

  const categories = db
    .prepare('SELECT DISTINCT category FROM products ORDER BY category ASC')
    .all()
    .map((r) => r.category);

  res.json({ products, categories });
});

app.get('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC, id DESC')
    .all(id);
  const related = db
    .prepare('SELECT * FROM products WHERE category = ? AND id != ? LIMIT 4')
    .all(product.category, id)
    .map((p) => ({ ...p, specs: JSON.parse(p.specs || '{}') }));

  res.json({
    product: { ...product, specs: JSON.parse(product.specs || '{}') },
    reviews,
    related,
  });
});

app.post('/api/products/:id/reviews', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { rating, comment } = req.body || {};
  const numRating = Number(rating);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product ID.' });
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  }
  if (!comment || String(comment).trim().length < 4) {
    return res.status(400).json({ error: 'Please write a short review comment.' });
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const info = db
    .prepare('INSERT INTO reviews (product_id, user_id, user_name, rating, comment) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, req.user.name, numRating, String(comment).trim());

  const avgRow = db
    .prepare('SELECT ROUND(AVG(rating), 1) AS avg_rating FROM reviews WHERE product_id = ?')
    .get(id);
  if (avgRow && avgRow.avg_rating) {
    db.prepare('UPDATE products SET rating = ? WHERE id = ?').run(avgRow.avg_rating, id);
  }

  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ review, rating: avgRow?.avg_rating });
});

// ---------- Cart ----------
function getUserCart(userId) {
  const items = db
    .prepare(`
      SELECT c.id, c.quantity, p.id AS product_id, p.name, p.category, p.price, p.stock, p.image_url
      FROM cart_items c
      JOIN products p ON p.id = c.product_id
      WHERE c.user_id = ?
      ORDER BY c.id DESC
    `)
    .all(userId);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal === 0 || subtotal >= 2500 ? 0 : 99;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return { items, subtotal, shipping, total: subtotal + shipping, count };
}

app.get('/api/cart', requireAuth, (req, res) => {
  res.json(getUserCart(req.user.id));
});

app.post('/api/cart', requireAuth, (req, res) => {
  const { product_id, quantity = 1 } = req.body || {};
  const pid = Number(product_id);
  const qty = Number(quantity);
  if (!Number.isInteger(pid) || !Number.isInteger(qty) || qty < 1) {
    return res.status(400).json({ error: 'Valid product_id and quantity (>=1) are required.' });
  }
  const product = db.prepare('SELECT id, stock, name FROM products WHERE id = ?').get(pid);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?')
    .get(req.user.id, pid);

  const nextQty = existing ? existing.quantity + qty : qty;
  if (nextQty > product.stock) {
    return res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
  }

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(nextQty, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(
      req.user.id,
      pid,
      qty
    );
  }

  res.status(201).json(getUserCart(req.user.id));
});

app.put('/api/cart/:itemId', requireAuth, (req, res) => {
  const itemId = Number(req.params.itemId);
  const qty = Number(req.body?.quantity);
  if (!Number.isInteger(itemId) || !Number.isInteger(qty)) {
    return res.status(400).json({ error: 'Valid itemId and quantity are required.' });
  }
  const item = db
    .prepare('SELECT id, product_id FROM cart_items WHERE id = ? AND user_id = ?')
    .get(itemId, req.user.id);
  if (!item) return res.status(404).json({ error: 'Cart item not found.' });

  if (qty <= 0) {
    db.prepare('DELETE FROM cart_items WHERE id = ?').run(itemId);
    return res.json(getUserCart(req.user.id));
  }

  const product = db.prepare('SELECT stock, name FROM products WHERE id = ?').get(item.product_id);
  if (qty > product.stock) {
    return res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
  }

  db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(qty, itemId);
  res.json(getUserCart(req.user.id));
});

app.delete('/api/cart/:itemId', requireAuth, (req, res) => {
  const itemId = Number(req.params.itemId);
  db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(itemId, req.user.id);
  res.json(getUserCart(req.user.id));
});

// ---------- Orders ----------
app.post('/api/orders', requireAuth, (req, res) => {
  const { shipping_name, shipping_address, shipping_city, shipping_postal, payment_method } = req.body || {};
  if (!shipping_name || !shipping_address || !shipping_city || !shipping_postal || !payment_method) {
    return res.status(400).json({ error: 'All shipping and payment fields are required.' });
  }

  const cart = getUserCart(req.user.id);
  if (cart.items.length === 0) {
    return res.status(400).json({ error: 'Your shopping cart is empty.' });
  }

  for (const item of cart.items) {
    if (item.quantity > item.stock) {
      return res.status(400).json({ error: `Insufficient stock for ${item.name}.` });
    }
  }

  const orderNumber = `CA-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  db.exec('BEGIN TRANSACTION');
  try {
    const info = db
      .prepare(`
        INSERT INTO orders (order_number, user_id, total_amount, shipping_name, shipping_address, shipping_city, shipping_postal, payment_method, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')
      `)
      .run(
        orderNumber,
        req.user.id,
        cart.total,
        String(shipping_name).trim(),
        String(shipping_address).trim(),
        String(shipping_city).trim(),
        String(shipping_postal).trim(),
        String(payment_method).trim()
      );
    const orderId = Number(info.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);
    const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const item of cart.items) {
      insertItem.run(orderId, item.product_id, item.name, item.price, item.quantity);
      updateStock.run(item.quantity, item.product_id);
    }

    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    db.exec('COMMIT');

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    res.status(201).json({ order: { ...order, items } });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Order error:', err);
    res.status(500).json({ error: 'Failed to place order. Please try again.' });
  }
});

app.get('/api/orders', requireAuth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map((o) => ({ ...o, items: getItems.all(o.id) }));
  res.json({ orders: enriched });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  res.json({ order: { ...order, items } });
});

// Fallback for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.listen(PORT, () => {
  console.log(`CodeAlpha E-commerce Store running at http://localhost:${PORT}`);
});
