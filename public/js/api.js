const StoreAPI = {
  getToken() {
    return localStorage.getItem('ca_store_token');
  },
  getUser() {
    try {
      return JSON.parse(localStorage.getItem('ca_store_user') || 'null');
    } catch {
      return null;
    }
  },
  setSession(user, token) {
    localStorage.setItem('ca_store_token', token);
    localStorage.setItem('ca_store_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('ca_store_token');
    localStorage.removeItem('ca_store_user');
  },
  async request(url, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  },
  formatINR(value) {
    return `₹${Number(value || 0).toLocaleString('en-IN')}`;
  },
  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  toast(message, type = 'info') {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  },
  async updateCartBadge() {
    const badges = document.querySelectorAll('[data-cart-count]');
    if (!this.getToken()) {
      badges.forEach((b) => (b.textContent = '0'));
      return 0;
    }
    try {
      const cart = await this.request('/api/cart');
      badges.forEach((b) => (b.textContent = String(cart.count || 0)));
      return cart.count || 0;
    } catch {
      return 0;
    }
  },
  renderNavbar(activePage) {
    const user = this.getUser();
    const header = document.getElementById('site-header');
    if (!header) return;
    header.className = 'navbar';
    header.innerHTML = `
      <div class="container nav-inner">
        <a href="/index.html" class="brand">
          <span class="brand-mark">CA</span>
          <span>CodeAlpha Store</span>
        </a>
        <nav class="nav-links">
          <a href="/index.html" class="nav-link ${activePage === 'shop' ? 'active' : ''}">Shop</a>
          <a href="/cart.html" class="nav-link ${activePage === 'cart' ? 'active' : ''}">
            Cart <span class="cart-badge" data-cart-count>0</span>
          </a>
          <a href="/orders.html" class="nav-link ${activePage === 'orders' ? 'active' : ''}">Orders</a>
          ${
            user
              ? `<span class="nav-link" style="color:var(--ink);font-weight:600;">Hi, ${this.escapeHtml(user.name.split(' ')[0])}</span>
                 <button class="btn btn-outline btn-sm" id="logout-btn">Logout</button>`
              : `<a href="/auth.html" class="btn btn-primary btn-sm">Login / Register</a>`
          }
        </nav>
      </div>
    `;
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        this.clearSession();
        this.toast('Logged out successfully.');
        setTimeout(() => (window.location.href = '/index.html'), 400);
      });
    }
    this.updateCartBadge();
  },
};
