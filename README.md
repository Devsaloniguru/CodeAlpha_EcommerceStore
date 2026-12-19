# CodeAlpha_EcommerceStore — Task 1 (Simple E-commerce Store)

Full-stack e-commerce web application built for the **CodeAlpha Full Stack Development Internship (Task 1)**.

## Features
- **Product Listings**: Responsive catalog with category filters, live search, and sorting (Price Low→High, High→Low, Top Rated).
- **Product Details Page**: Full product description, specifications table, stock indicator, quantity selector, related products, and customer reviews (read + submit).
- **Shopping Cart**: Add items, update quantities with stock validation, remove items, and real-time navbar cart counter.
- **Order Processing**: Checkout shipping form, simulated payment method selection, transactional order creation (`order_items` + automatic stock decrement), order confirmation screen, and order history page.
- **User Registration & Login**: Password hashing with Node `crypto.scryptSync` + per-user salt, signed HMAC-SHA256 bearer tokens.
- **Persistent Database**: SQLite (`node:sqlite`, zero external DB server needed) storing `users`, `products`, `cart_items`, `orders`, `order_items`, and `reviews`.

## Tech Stack
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Node.js (v22.5+), Express.js
- **Database**: SQLite (`data/store.db`)

## Quick Start
```bash
npm install
npm start
```
Open: **http://localhost:3001**

### Demo Credentials
- **Email**: `demo@codealpha.tech`
- **Password**: `Demo@1234`

## API Endpoints
| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and obtain token |
| GET | `/api/auth/me` | Get authenticated user profile |
| GET | `/api/products` | List products (`?category=&q=&sort=`) |
| GET | `/api/products/:id` | Get product details, reviews, related |
| POST | `/api/products/:id/reviews` | Post a product review (auth) |
| GET | `/api/cart` | Get current user's cart (auth) |
| POST | `/api/cart` | Add item to cart (auth) |
| PUT | `/api/cart/:itemId` | Update cart quantity (auth) |
| DELETE | `/api/cart/:itemId` | Remove cart item (auth) |
| POST | `/api/orders` | Place an order from cart (auth) |
| GET | `/api/orders` | List user's orders (auth) |
