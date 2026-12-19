const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const IMG_DIR = path.join(__dirname, 'public', 'images');
if (!fs.existsSync(IMG_DIR)) fs.mkdirSync(IMG_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'store.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`PRAGMA journal_mode = WAL;`);
db.exec(`PRAGMA foreign_keys = ON;`);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    address TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    original_price REAL,
    stock INTEGER NOT NULL DEFAULT 0,
    rating REAL NOT NULL DEFAULT 4.5,
    description TEXT NOT NULL,
    specs TEXT NOT NULL,
    image_url TEXT NOT NULL,
    badge TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    UNIQUE(user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    total_amount REAL NOT NULL,
    shipping_name TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    shipping_city TEXT NOT NULL,
    shipping_postal TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Confirmed',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    user_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function generateSvg({ bg1, bg2, accent, iconSvg, label, category }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 480" width="600" height="480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="48%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="480" fill="url(#bg)"/>
  <circle cx="300" cy="210" r="190" fill="url(#glow)"/>
  <circle cx="300" cy="210" r="132" fill="#ffffff" fill-opacity="0.55" stroke="${accent}" stroke-opacity="0.18" stroke-width="2"/>
  <g transform="translate(300,210)">
    ${iconSvg}
  </g>
  <rect x="44" y="400" width="512" height="46" rx="23" fill="#ffffff" fill-opacity="0.72"/>
  <text x="300" y="429" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="600" fill="#1e293b" letter-spacing="0.4">${label}</text>
  <text x="44" y="48" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="${accent}" letter-spacing="2">${category.toUpperCase()}</text>
</svg>`;
}

const PRODUCT_SEEDS = [
  {
    slug: 'aurora-anc-headphones',
    name: 'Aurora Wireless ANC Headphones',
    category: 'Electronics',
    price: 4999,
    original_price: 6999,
    stock: 24,
    rating: 4.8,
    badge: 'Bestseller',
    description: 'Studio-grade hybrid active noise cancellation with plush memory-foam ear cushions, multipoint Bluetooth 5.4, and up to 42 hours of battery life on a single USB-C charge.',
    specs: JSON.stringify({ Driver: '40mm Neodymium', Battery: '42 hrs', Connectivity: 'Bluetooth 5.4 + AUX', Weight: '254g', Warranty: '1 Year' }),
    art: {
      bg1: '#eef2ff', bg2: '#e0e7ff', accent: '#4f46e5',
      iconSvg: `<path d="M-74 20 C-74 -58, 74 -58, 74 20" fill="none" stroke="#1e293b" stroke-width="14" stroke-linecap="round"/><rect x="-88" y="8" width="32" height="68" rx="16" fill="#4f46e5"/><rect x="56" y="8" width="32" height="68" rx="16" fill="#4f46e5"/><rect x="-66" y="16" width="12" height="52" rx="6" fill="#1e293b"/><rect x="54" y="16" width="12" height="52" rx="6" fill="#1e293b"/>`,
    },
  },
  {
    slug: 'nomad-mechanical-keyboard',
    name: 'Nomad 75% Mechanical Keyboard',
    category: 'Electronics',
    price: 3899,
    original_price: 4999,
    stock: 18,
    rating: 4.7,
    badge: 'Hot',
    description: 'Hot-swappable gasket-mounted mechanical keyboard featuring pre-lubed tactile switches, double-shot PBT keycaps, aluminum rotary knob, and wireless tri-mode connectivity.',
    specs: JSON.stringify({ Layout: '75% (82 keys)', Switches: 'Hot-swappable Tactile', Keycaps: 'PBT Double-Shot', Battery: '4000mAh', Modes: 'USB-C / 2.4G / BT' }),
    art: {
      bg1: '#f1f5f9', bg2: '#e2e8f0', accent: '#0f766e',
      iconSvg: `<rect x="-98" y="-44" width="196" height="92" rx="14" fill="#1e293b"/><rect x="-84" y="-30" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="-54" y="-30" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="-24" y="-30" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="6" y="-30" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="36" y="-30" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="66" y="-30" width="18" height="18" rx="4" fill="#14b8a6"/><rect x="-84" y="-6" width="32" height="18" rx="4" fill="#cbd5e1"/><rect x="-46" y="-6" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="-16" y="-6" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="14" y="-6" width="24" height="18" rx="4" fill="#e2e8f0"/><rect x="44" y="-6" width="40" height="18" rx="4" fill="#0f766e"/><rect x="-84" y="18" width="24" height="18" rx="4" fill="#cbd5e1"/><rect x="-54" y="18" width="84" height="18" rx="4" fill="#f8fafc"/><rect x="36" y="18" width="48" height="18" rx="4" fill="#cbd5e1"/>`,
    },
  },
  {
    slug: 'pulse-smartwatch-pro',
    name: 'Pulse Fit Smartwatch Pro',
    category: 'Electronics',
    price: 3499,
    original_price: 4499,
    stock: 30,
    rating: 4.6,
    badge: 'New',
    description: 'AMOLED fitness smartwatch with continuous SpO2 & heart-rate tracking, built-in GPS, 100+ workout modes, 5ATM water resistance, and 10-day battery endurance.',
    specs: JSON.stringify({ Display: '1.78" AMOLED', WaterRating: '5ATM', Sensors: 'HR / SpO2 / GPS', Battery: '10 days', Strap: '22mm Quick-Release' }),
    art: {
      bg1: '#ecfeff', bg2: '#cffafe', accent: '#0891b2',
      iconSvg: `<rect x="-28" y="-92" width="56" height="48" rx="12" fill="#334155"/><rect x="-28" y="44" width="56" height="48" rx="12" fill="#334155"/><rect x="-54" y="-56" width="108" height="112" rx="28" fill="#0f172a" stroke="#0891b2" stroke-width="5"/><polyline points="-34,6 -16,6 -6,-20 6,24 18,-6 34,-6" fill="none" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="52" y="-14" width="10" height="28" rx="4" fill="#64748b"/>`,
    },
  },
  {
    slug: 'canvas-urban-backpack',
    name: 'Canvas Urban Commuter Backpack',
    category: 'Fashion',
    price: 2199,
    original_price: 2899,
    stock: 40,
    rating: 4.7,
    badge: 'Popular',
    description: 'Water-resistant waxed canvas backpack designed for daily commuters. Fits up to a 16-inch laptop with padded sleeve, hidden anti-theft pocket, and luggage strap.',
    specs: JSON.stringify({ Capacity: '24 Liters', LaptopFit: 'Up to 16"', Material: 'Waxed Canvas', Weight: '820g', Color: 'Olive Charcoal' }),
    art: {
      bg1: '#fef3c7', bg2: '#fde68a', accent: '#b45309',
      iconSvg: `<path d="M-28 -58 C-28 -86, 28 -86, 28 -58" fill="none" stroke="#78350f" stroke-width="10" stroke-linecap="round"/><rect x="-66" y="-54" width="132" height="134" rx="26" fill="#92400e"/><rect x="-52" y="-42" width="104" height="54" rx="16" fill="#b45309"/><rect x="-46" y="22" width="92" height="44" rx="12" fill="#78350f"/><rect x="-10" y="-4" width="20" height="26" rx="5" fill="#fbbf24"/>`,
    },
  },
  {
    slug: 'minimalist-linen-overshirt',
    name: 'Minimalist Cotton-Linen Overshirt',
    category: 'Fashion',
    price: 1799,
    original_price: 2499,
    stock: 35,
    rating: 4.5,
    badge: '',
    description: 'Breathable blend overshirt tailored for effortless layering. Features corozo buttons, twin chest pockets, and relaxed drop-shoulder silhouette.',
    specs: JSON.stringify({ Fabric: '55% Linen, 45% Cotton', Fit: 'Relaxed', Sizes: 'S, M, L, XL', Care: 'Machine Wash Cold' }),
    art: {
      bg1: '#fff1f2', bg2: '#ffe4e6', accent: '#be123c',
      iconSvg: `<path d="M-40 -66 L-18 -76 L0 -54 L18 -76 L40 -66 L86 -36 L68 12 L46 2 L46 78 L-46 78 L-46 2 L-68 12 L-86 -36 Z" fill="#e11d48" fill-opacity="0.9"/><line x1="0" y1="-54" x2="0" y2="78" stroke="#fff1f2" stroke-width="4"/><circle cx="0" cy="-26" r="4" fill="#fff1f2"/><circle cx="0" cy="4" r="4" fill="#fff1f2"/><circle cx="0" cy="34" r="4" fill="#fff1f2"/><rect x="14" y="-18" width="22" height="22" rx="4" fill="#be123c"/>`,
    },
  },
  {
    slug: 'stride-knit-sneakers',
    name: 'Stride Knit Runner Sneakers',
    category: 'Fashion',
    price: 2899,
    original_price: 3799,
    stock: 22,
    rating: 4.6,
    badge: 'Trending',
    description: 'Ultra-lightweight engineered knit sneakers with dual-density EVA cushioning for all-day comfort from morning walks to late-evening errands.',
    specs: JSON.stringify({ Upper: 'Breathable Fly-Knit', Sole: 'EVA Foam + Rubber Grip', Sizes: 'UK 6–11', Weight: '240g per shoe' }),
    art: {
      bg1: '#f0fdf4', bg2: '#dcfce7', accent: '#15803d',
      iconSvg: `<path d="M-92 34 C-92 6, -54 -22, -26 -36 L0 -6 C16 -18, 28 -36, 42 -42 C58 -36, 86 -2, 92 34 Z" fill="#16a34a"/><path d="M-94 34 L94 34 C94 50, 82 58, 66 58 L-74 58 C-90 58, -94 48, -94 34 Z" fill="#f8fafc" stroke="#15803d" stroke-width="3"/><line x1="-18" y1="-16" x2="10" y2="6" stroke="#dcfce7" stroke-width="5" stroke-linecap="round"/><line x1="-2" y1="-22" x2="22" y2="0" stroke="#dcfce7" stroke-width="5" stroke-linecap="round"/>`,
    },
  },
  {
    slug: 'ceramic-pour-over-set',
    name: 'Artisan Ceramic Pour-Over Set',
    category: 'Home',
    price: 1599,
    original_price: 2199,
    stock: 28,
    rating: 4.9,
    badge: 'Editor Pick',
    description: 'Hand-glazed stoneware V60 dripper paired with a 600ml heat-retaining carafe. Ribbed interior ensures even extraction and silky morning coffee.',
    specs: JSON.stringify({ Material: 'Lead-Free Stoneware', Capacity: '600 ml', Included: 'Dripper + Carafe + 40 Filters', DishwasherSafe: 'Yes' }),
    art: {
      bg1: '#fff7ed', bg2: '#ffedd5', accent: '#c2410c',
      iconSvg: `<polygon points="-58,-58 58,-58 24,-4 -24,-4" fill="#ea580c"/><rect x="-32" y="-4" width="64" height="12" rx="6" fill="#7c2d12"/><path d="M-38 14 L38 14 L52 72 C52 80, 44 86, 36 86 L-36 86 C-44 86, -52 80, -52 72 Z" fill="#fed7aa" stroke="#c2410c" stroke-width="5"/><path d="M44 28 C72 28, 72 64, 48 64" fill="none" stroke="#c2410c" stroke-width="7" stroke-linecap="round"/>`,
    },
  },
  {
    slug: 'nordic-desk-lamp',
    name: 'Nordic Dimmable LED Desk Lamp',
    category: 'Home',
    price: 1899,
    original_price: 2599,
    stock: 19,
    rating: 4.7,
    badge: '',
    description: 'Architect-style matte aluminum desk lamp with 3 color temperatures (3000K–6000K), stepless touch dimming, eye-care diffuser, and memory function.',
    specs: JSON.stringify({ Power: '12W LED (CRI 95+)', ColorTemp: '3000K / 4500K / 6000K', Material: 'Anodized Aluminum', Cord: '1.8m Braided' }),
    art: {
      bg1: '#fefce8', bg2: '#fef9c3', accent: '#a16207',
      iconSvg: `<ellipse cx="0" cy="74" rx="58" ry="12" fill="#334155"/><rect x="-12" y="10" width="14" height="64" rx="7" fill="#475569"/><path d="M-8 14 L36 -38" stroke="#475569" stroke-width="12" stroke-linecap="round"/><path d="M12 -52 L72 -24 L46 6 L-6 -20 Z" fill="#ca8a04"/><polygon points="46,6 -6,-20 -38,52 72,52" fill="#facc15" fill-opacity="0.28"/>`,
    },
  },
  {
    slug: 'bamboo-desk-organizer',
    name: 'Modular Bamboo Desk Organizer',
    category: 'Home',
    price: 999,
    original_price: 1499,
    stock: 50,
    rating: 4.6,
    badge: 'Value',
    description: 'Sustainably sourced bamboo organizer with phone dock, cable channel, pen cup, and sticky-note tray to keep your workspace clutter-free.',
    specs: JSON.stringify({ Material: '100% Moso Bamboo', Dimensions: '28 × 14 × 11 cm', Finish: 'Natural Matte Oil', Compartments: '5' }),
    art: {
      bg1: '#f7fee7', bg2: '#ecfccb', accent: '#4d7c0f',
      iconSvg: `<rect x="-86" y="10" width="172" height="62" rx="10" fill="#a16207"/><rect x="-74" y="-34" width="52" height="58" rx="8" fill="#ca8a04"/><rect x="-10" y="-12" width="84" height="36" rx="8" fill="#854d0e"/><rect x="-56" y="-66" width="12" height="44" rx="4" fill="#65a30d"/><rect x="-40" y="-58" width="12" height="36" rx="4" fill="#1e293b"/><rect x="10" y="-48" width="44" height="42" rx="6" fill="#fef08a"/>`,
    },
  },
  {
    slug: 'aero-insulated-bottle',
    name: 'Aero Vacuum Insulated Bottle 1L',
    category: 'Accessories',
    price: 899,
    original_price: 1299,
    stock: 60,
    rating: 4.8,
    badge: 'Bestseller',
    description: 'Double-wall stainless steel flask that keeps drinks icy cold for 24 hours or piping hot for 12 hours. Leak-proof sport lid and sweat-free powder coat.',
    specs: JSON.stringify({ Capacity: '1000 ml', Material: '18/8 Stainless Steel', Insulation: '24h Cold / 12h Hot', BPAFree: 'Yes' }),
    art: {
      bg1: '#f0f9ff', bg2: '#e0f2fe', accent: '#0369a1',
      iconSvg: `<rect x="-24" y="-82" width="48" height="22" rx="8" fill="#0f172a"/><rect x="-36" y="-56" width="72" height="136" rx="22" fill="#0284c7"/><rect x="-36" y="-2" width="72" height="26" fill="#e0f2fe" fill-opacity="0.35"/><path d="M-24 -72 C-24 -94, 24 -94, 24 -72" fill="none" stroke="#0f172a" stroke-width="6"/>`,
    },
  },
  {
    slug: 'folio-leather-wallet',
    name: 'Slim RFID Leather Card Wallet',
    category: 'Accessories',
    price: 1199,
    original_price: 1699,
    stock: 42,
    rating: 4.5,
    badge: '',
    description: 'Full-grain vegetable-tanned leather bifold engineered with RFID shielding, quick-draw pull tab, and storage for up to 8 cards plus crisp bills.',
    specs: JSON.stringify({ Material: 'Full-Grain Leather', Protection: 'RFID Blocking', Capacity: '8 Cards + Cash', Thickness: '9 mm' }),
    art: {
      bg1: '#faf5ff', bg2: '#f3e8ff', accent: '#7e22ce',
      iconSvg: `<rect x="-78" y="-44" width="156" height="96" rx="16" fill="#581c87"/><rect x="-66" y="-58" width="110" height="24" rx="6" fill="#a855f7"/><rect x="-54" y="-50" width="84" height="16" rx="4" fill="#e9d5ff"/><rect x="18" y="-12" width="66" height="32" rx="10" fill="#7e22ce" stroke="#d8b4fe" stroke-width="3"/><circle cx="38" cy="4" r="6" fill="#fef08a"/>`,
    },
  },
  {
    slug: 'polarized-wayfarer-shades',
    name: 'Horizon Polarized Sunglasses',
    category: 'Accessories',
    price: 1499,
    original_price: 2199,
    stock: 27,
    rating: 4.6,
    badge: 'New',
    description: 'UV400 polarized lenses housed in lightweight bio-acetate frames with stainless steel spring hinges and hard travel case included.',
    specs: JSON.stringify({ Lens: 'Polarized UV400', Frame: 'Bio-Acetate', Hinges: '5-Barrel Spring', Included: 'Hard Case + Cloth' }),
    art: {
      bg1: '#f8fafc', bg2: '#e2e8f0', accent: '#334155',
      iconSvg: `<path d="M-92 -18 L92 -18 L86 2 C82 36, 36 42, 18 14 L8 -4 L-8 -4 L-18 14 C-36 42, -82 36, -86 2 Z" fill="#0f172a"/><path d="M-76 -10 L-20 -10 L-24 12 C-34 26, -68 24, -74 6 Z" fill="#38bdf8" fill-opacity="0.72"/><path d="M20 -10 L76 -10 L74 6 C68 24, 34 26, 24 12 Z" fill="#38bdf8" fill-opacity="0.72"/>`,
    },
  },
];

function ensureAssetsAndSeed() {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  const insertProduct = db.prepare(`
    INSERT INTO products (slug, name, category, price, original_price, stock, rating, description, specs, image_url, badge)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of PRODUCT_SEEDS) {
    const filePath = path.join(IMG_DIR, `${p.slug}.svg`);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(
        filePath,
        generateSvg({ ...p.art, label: p.name, category: p.category }),
        'utf8'
      );
    }
    if (count === 0) {
      insertProduct.run(
        p.slug,
        p.name,
        p.category,
        p.price,
        p.original_price,
        p.stock,
        p.rating,
        p.description,
        p.specs,
        `/images/${p.slug}.svg`,
        p.badge
      );
    }
  }

  const demoEmail = 'demo@codealpha.tech';
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail);
  let demoUserId;
  if (!existingUser) {
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, address) VALUES (?, ?, ?, ?)')
      .run('Aarav Sharma', demoEmail, hashPassword('Demo@1234'), '24 MG Road, Bengaluru');
    demoUserId = Number(info.lastInsertRowid);
  } else {
    demoUserId = existingUser.id;
  }

  const reviewCount = db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt;
  if (reviewCount === 0) {
    const firstProd = db.prepare('SELECT id FROM products WHERE slug = ?').get('aurora-anc-headphones');
    const secondProd = db.prepare('SELECT id FROM products WHERE slug = ?').get('ceramic-pour-over-set');
    const insertReview = db.prepare(
      'INSERT INTO reviews (product_id, user_id, user_name, rating, comment) VALUES (?, ?, ?, ?, ?)'
    );
    if (firstProd) {
      insertReview.run(firstProd.id, demoUserId, 'Aarav Sharma', 5, 'Noise cancellation easily rivals headphones twice the price. Super comfy for long coding sessions!');
    }
    if (secondProd) {
      insertReview.run(secondProd.id, demoUserId, 'Aarav Sharma', 5, 'Gorgeous matte glaze and brews a really clean cup of coffee every morning.');
    }
  }
}

ensureAssetsAndSeed();

module.exports = db;
