/* Shared storefront API, product helpers and cart dialog behavior. */
(function () {
  const BASE = location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api';
  const TK = 'twg_token';
  const token = () => localStorage.getItem(TK);

  async function request(path, { method = 'GET', body, authenticated = true } = {}) {
    let res;
    try {
      const headers = {};
      if (body) headers['Content-Type'] = 'application/json';
      const session = authenticated && token();
      if (session) headers.Authorization = 'Bearer ' + session;
      res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch { throw new Error('Cannot reach the server. Check your internet connection.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }
  const saveSession = (d) => { localStorage.setItem(TK, d.token); return d.user; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Share public reads within this page. Failed requests can be retried.
  function publicResource(path) {
    let pending;
    return () => pending ??= request(path, { authenticated: false }).catch((error) => {
      pending = undefined;
      throw error;
    });
  }

  function cartDrawer(overlay, trigger) {
    const closeButton = overlay.querySelector('.close-cart');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Shopping cart');
    overlay.inert = true;
    let opener, previousOverflow;
    function close() {
      if (overlay.inert) return;
      overlay.inert = true;
      overlay.classList.remove('active');
      document.body.style.overflow = previousOverflow;
      (opener?.isConnected ? opener : trigger).focus({ preventScroll: true });
    }
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('.close-cart')) close();
    });
    document.addEventListener('keydown', (e) => {
      if (overlay.inert) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key !== 'Tab') return;
      const buttons = overlay.querySelectorAll('button:not(:disabled), a[href]');
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (!overlay.contains(document.activeElement)) { e.preventDefault(); closeButton.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return () => {
      if (!overlay.inert) return;
      opener = document.activeElement === document.body ? trigger : document.activeElement;
      previousOverflow = document.body.style.overflow;
      overlay.inert = false;
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
      closeButton.focus();
    };
  }

  window.TWG_API = {
    token, request, esc, cartDrawer,
    money: (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK'),
    num: (s) => Number(String(s).replace(/^\s*Rs\.?/i, '').replace(/[^\d.]/g, '')) || 0,      // reads 'Rs. 11,999' and the older 'Rs 11,999'
    sku: (p) => (p.sku && !/noda/i.test(p.sku) ? p.sku : 'ZZC-' + String(p.id).replace(/\D/g, '').padStart(3, '0')),
    config: publicResource('/config'),
    categories: publicResource('/categories'),
    products: publicResource('/products'),
    login: async (email, password) => saveSession(await request('/auth/login', { method: 'POST', body: { email, password } })),
    register: async (name, email, password) => (await request('/auth/register', { method: 'POST', body: { name, email, password } })).user,   // creating an account does NOT sign the customer in
    logout: () => localStorage.removeItem(TK),
    me: () => request('/auth/me'),
    updateProfile: (data) => request('/auth/me', { method: 'PUT', body: data }),
    myOrders: () => request('/orders/mine'),
    placeOrder: (data) => request('/orders', { method: 'POST', body: data }),
    forgot: (email) => request('/auth/forgot', { method: 'POST', body: { email } }),
    resetPassword: (token, password) => request('/auth/reset', { method: 'POST', body: { token, password } }),
    // ---- colours / stock / price helpers shared by every page ----
    hasColors: (p) => !!(p.colors && p.colors.length),
    variant: (p, color) => (p.colors || []).find((c) => c.name === color) || null,
    stockOf(p, color) { return p.colors && p.colors.length ? (this.variant(p, color)?.stock ?? 0) : Number(p.stock) || 0; },
    priceOf(p, color) { return (this.variant(p, color)?.price) || p.price; },
    imageOf(p, color) { return (this.variant(p, color)?.image) || p.image; },
    minPrice: (p) => (p.colors && p.colors.length ? Math.min(...p.colors.map((c) => c.price || p.price)) : p.price),
    cartKey: (i) => String(i.id) + (i.color ? '|' + i.color : ''),
    offPct: (p, price = p.price) => (p.comparePrice > price ? Math.round((1 - price / p.comparePrice) * 100) : 0),
    stars: (r) => { r = Math.round(r); return '★★★★★'.slice(0, r) + '☆☆☆☆☆'.slice(0, 5 - r); },
  };

  // Click-to-enlarge for gift photos (any <img data-zoom="caption">)
  document.addEventListener('click', (e) => {
    const im = e.target.closest && e.target.closest('img[data-zoom]'); if (!im) return;
    e.preventDefault(); e.stopPropagation();
    const box = document.createElement('div'); box.className = 'zoom-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Photo');
    box.innerHTML = `<figure><img src="${esc(im.currentSrc || im.src)}" alt="${esc(im.alt)}"><figcaption>${esc(im.dataset.zoom)}</figcaption></figure><button type="button" aria-label="Close">&times;</button>`;
    const shut = () => { box.remove(); document.removeEventListener('keydown', key, true); };
    const key = (k) => { if (k.key === 'Escape') { k.stopPropagation(); shut(); } };
    box.addEventListener('click', (x) => { x.stopPropagation(); shut(); }); document.addEventListener('keydown', key, true); document.body.appendChild(box);
  }, true);
  // Clicking the logo while already on the home page refreshes it (and returns to the top)
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a.logo');
    if (a && location.pathname === '/') { e.preventDefault(); history.replaceState(null, '', '/'); location.reload(); }
  });
  try {                                           // visitor statistics (counted once per page view, new visitors once per day)
    if (location.protocol !== 'file:' && navigator.sendBeacon) {
      const day = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
      let vid = localStorage.getItem('twg_vid'); if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('twg_vid', vid); }
      const isNew = localStorage.getItem('twg_vd') !== day; localStorage.setItem('twg_vd', day);
      navigator.sendBeacon('/api/visit', new Blob([JSON.stringify({ vid, path: location.pathname, isNew })], { type: 'application/json' }));
    }
  } catch { /* statistics are optional */ }
})();
