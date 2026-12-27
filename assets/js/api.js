/* ZamZam Collections storefront <-> backend. Shared helpers for every page; on the home page it also renders products and starts the store. */
(function () {
  const BASE = location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api';
  const TK = 'twg_token';
  const token = () => localStorage.getItem(TK);

  async function request(path, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: 'Bearer ' + token() } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch { throw new Error('Cannot reach the server. Check your internet connection.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }
  const saveSession = (d) => { localStorage.setItem(TK, d.token); return d.user; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let cfgPromise;

  window.TWG_API = {
    token, request, esc,
    money: (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK'),
    num: (s) => Number(String(s).replace(/^\s*Rs\.?/i, '').replace(/[^\d.]/g, '')) || 0,      // reads 'Rs. 11,999' and the older 'Rs 11,999'
    sku: (p) => (p.sku && !/noda/i.test(p.sku) ? p.sku : 'ZZC-' + String(p.id).replace(/\D/g, '').padStart(3, '0')),
    config: () => (cfgPromise = cfgPromise || request('/config')),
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
    offPct: (p) => (p.comparePrice > p.price ? Math.round((1 - p.price / p.comparePrice) * 100) : 0),
    stars: (r) => { r = Math.round(r); return '★★★★★'.slice(0, r) + '☆☆☆☆☆'.slice(0, 5 - r); },
  };
  const A = window.TWG_API;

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
  if (!document.getElementById('catalog')) return;     // other pages only need the helpers above

  /* ---------- home page ---------- */

  const CAT_NAME = {};                                  // category id -> name (filled in by loadProducts)
  const plural = (n) => n + (n === 1 ? ' product' : ' products');
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
  const url = (u) => esc(encodeURI(/^(https?:|\/)/i.test(u) ? u : '/' + u));

  /* ---- Shop by category: one row of pictures per group (names, groups, order and pictures come from Admin -> Categories) ---- */
  function tiles(categories, products) {
    const groups = new Map();
    categories.filter((c) => c.asMain).forEach((c) => { const g = c.group || 'More'; groups.set(g, (groups.get(g) || []).concat(c)); });
    if (!groups.size) return '';
    const tile = (c) => {
      const n = c.productCount, img = c.image || (products.find((p) => p.category === c.id) || {}).image;
      return `<li class="reveal"><a class="sc-tile" href="${n ? '#cat-' + esc(c.id) : '/request-quote?item=' + encodeURIComponent(c.name)}">
        <span class="sc-pic">${img ? `<img src="${url(img)}" alt="" loading="lazy" draggable="false" width="448" height="560">` : ''}</span>
        <span class="sc-tag"><span><b>${esc(c.name)}</b><small>${n ? plural(n) : 'Ask for a price'}</small></span>${ARROW}</span></a></li>`;
    };
    const cols = (n) => Math.max(3, n <= 5 ? n : Math.min(5, Math.ceil(n / 2)));
    return `<section class="sc" aria-labelledby="scTitle"><h2 class="sh" id="scTitle">Shop by category</h2>
      ${[...groups].map(([g, list]) => `${groups.size > 1 ? `<h3 class="sc-group"><span>${esc(g)}</span></h3>` : ''}<ul class="sc-row" style="--n:${cols(list.length)}">${list.map(tile).join('')}</ul>`).join('')}</section>`;
  }

  /* ---- Products: one grid, the buttons above it pick the category ---- */
  function card(p, i) {
    const id = Number(p.id), out = p.stock <= 0, href = `/product/${id}`, off = A.offPct(p), from = p.price;
    const badge = out ? 'Sold out' : (off ? `${off}% off` : p.badge);
    return `<article class="product-card pc reveal${out ? ' is-out' : ''}" style="--i:${i % 4}" data-id="${id}" data-price="${from}" data-i="${i}" data-t="${esc(p.createdAt || '')}" data-cats="${esc([p.category, ...(p.collections || [])].join(' '))}">
      <div class="pc-media">
        <a href="${href}" aria-label="${esc(p.name)}"><img src="${url(p.image)}" alt="${esc(p.name)}" loading="lazy" draggable="false" width="600" height="750"></a>
        <button type="button" class="wishlist-btn" data-wish="${id}" aria-label="Add to wishlist"><i class="fas fa-heart"></i></button>
        ${badge ? `<span class="pc-badge${out ? ' out' : ''}">${esc(badge)}</span>` : ''}
        ${p.reviewCount ? `<a class="pc-rate" href="${href}#reviews" aria-label="Rated ${p.rating} out of 5"><i class="fas fa-star"></i> ${p.rating}</a>` : ''}
      </div>
      <div class="pc-body">
        <h3><a href="${href}">${esc(p.name)}</a></h3>
        <p class="pc-sub">${esc(A.hasColors(p) ? p.colors[0].name : p.subtitle || CAT_NAME[p.category] || '')}</p>
        ${A.hasColors(p) ? `<div class="pc-cols"><button type="button" class="pc-cn" data-dir="-1" aria-label="Previous colours"><i class="fas fa-chevron-left"></i></button><div class="pc-ct">${p.colors.map((c, k) => `<button type="button" class="pc-th${k === 0 ? ' on' : ''}${c.stock <= 0 ? ' soldout' : ''}" data-img="${url(c.image || p.image)}" data-color="${esc(c.name)}" title="${esc(c.name)}${c.stock <= 0 ? ' (sold out)' : ''}" aria-label="${esc(c.name)}"><img src="${url(c.image || p.image)}" alt="" loading="lazy" draggable="false"></button>`).join('')}</div><button type="button" class="pc-cn" data-dir="1" aria-label="More colours"><i class="fas fa-chevron-right"></i></button></div>` : ''}
        ${p.gift ? `<p class="gift-line">${p.giftImage ? `<img src="${url(p.giftImage)}" alt="${esc(p.gift)}" data-zoom="Free ${esc(p.gift)}" loading="lazy">` : '<i class="fas fa-gift"></i>'} Free ${esc(p.gift)}</p>` : ''}
        <div class="pc-price"><span class="price">${A.money(from)}</span>${p.comparePrice > p.price ? `<s class="was">${A.money(p.comparePrice)}</s>` : ''}${!out && p.stock <= 5 ? `<span class="pc-left">Only ${p.stock} left</span>` : ''}</div>
        <a class="quick-buy" href="${href}">View product</a>
      </div>
    </article>`;
  }
  const LIMIT = 12;                                      // cards shown first; "Show more" reveals the rest
  const shop = (categories, products) => (!products.length
    ? `<section class="products" id="products"><div class="pr-soon"><h2 class="sh">New pieces are on the way</h2><p>Tell us the product, quantity and country, and we will send you a price.</p><a class="hero-btn full" href="/request-quote"><span>Request a quote</span>${ARROW}</a></div></section>`
    : `<section class="products" id="products" aria-labelledby="prTitle">
      <div class="pr-head"><h2 class="sh" id="prTitle">Our collection</h2>
        <div class="filter-bar"><button class="filter-button" type="button" aria-pressed="false">In stock</button>
        <label class="sort-wrap"><span class="sr-only">Sort products</span><select class="sort-select" aria-label="Sort products"><option value="default">Sort by</option><option value="price-low">Price: Low to High</option><option value="price-high">Price: High to Low</option><option value="newest">Newest</option></select></label></div></div>
      <div class="pr-tabs" role="group" aria-label="Category"><button type="button" class="on" aria-pressed="true" data-cat="">All <small>${products.length}</small></button>${categories.filter((c) => c.productCount).map((c) => `<button type="button" aria-pressed="false" id="cat-${esc(c.id)}" data-cat="${esc(c.id)}">${esc(c.name)} <small>${c.productCount}</small></button>`).join('')}</div>
      <div class="product-grid">${products.map(card).join('')}</div>
      <p class="pr-none" hidden>Nothing here is in stock right now.</p>
      <div class="pc-more"><button type="button" class="show-more"></button></div>
    </section>`);

  function wireShop() {
    const sec = document.getElementById('products'), grid = sec && sec.querySelector('.product-grid'); if (!grid) return;
    const more = sec.querySelector('.show-more'), stock = sec.querySelector('.filter-button'), tabs = [...sec.querySelectorAll('.pr-tabs button')];
    let cat = '', open = false;
    const paint = () => {
      const fit = [...grid.children].filter((c) => { const ok = (!cat || c.dataset.cats.split(' ').includes(cat)) && !(stock.classList.contains('on') && c.classList.contains('is-out')); c.classList.toggle('pc-hide', !ok); return ok; });
      if (!open) fit.slice(LIMIT).forEach((c) => c.classList.add('pc-hide'));
      more.parentElement.hidden = fit.length <= LIMIT;
      more.textContent = open ? 'Show fewer' : `Show ${fit.length - LIMIT} more`;
      sec.querySelector('.pr-none').hidden = fit.length > 0;
    };
    const pick = (id) => {
      cat = id; open = false;
      tabs.forEach((b) => { const on = b.dataset.cat === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - 16, behavior: 'smooth' }); });
      paint();
    };
    const top = () => window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - document.querySelector('.navbar').offsetHeight, behavior: 'smooth' });
    sec.querySelector('.pr-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.cat); });
    grid.addEventListener('click', (e) => {
      const button = e.target.closest('[data-wish]');
      if (!button || !window.toggleWishlist) return;
      const p = window.TWG_PRODUCTS[button.dataset.wish];
      window.toggleWishlist(Number(p.id), p.name, p.price, button.closest('.pc-media').querySelector('img').src);
    });
    more.onclick = () => { open = !open; paint(); if (!open) top(); };
    stock.onclick = () => { const on = !stock.classList.contains('on'); stock.classList.toggle('on', on); stock.setAttribute('aria-pressed', on); paint(); };
    sec.querySelector('.sort-select').addEventListener('change', (e) => {
      const by = { 'price-low': (a, b) => a.dataset.price - b.dataset.price, 'price-high': (a, b) => b.dataset.price - a.dataset.price, newest: (a, b) => b.dataset.t.localeCompare(a.dataset.t) }[e.target.value] || ((a, b) => a.dataset.i - b.dataset.i);
      [...grid.children].sort(by).forEach((c) => grid.append(c)); paint();
    });
    // links like /#cat-bags (category pictures, header menu, footer) pick that category
    const fromHash = () => { const b = tabs.find((x) => x.id && '#' + x.id === decodeURIComponent(location.hash)); if (b) { pick(b.dataset.cat); top(); } };
    window.addEventListener('hashchange', fromHash);
    document.addEventListener('click', (e) => { const a = e.target.closest('a[href*="#cat-"]'); if (a && a.hash === location.hash && a.pathname === location.pathname) { e.preventDefault(); fromHash(); } });
    paint(); fromHash();
  }

  function reveal() {
    document.querySelectorAll('.about-grid, .contact-content, .feature, .about-section .section-title, .contact-section .section-title').forEach((el) => el.classList.add('reveal'));
    const els = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) return els.forEach((el) => el.classList.add('in'));
    const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach((el) => io.observe(el));
  }

  async function loadProducts() {
    try {
      const [{ categories }, { products }] = await Promise.all([A.request('/categories'), A.request('/products')]);
      window.TWG_PRODUCTS = Object.fromEntries(products.map((p) => [p.id, p]));
      categories.forEach((c) => { CAT_NAME[c.id] = c.name; });
      window.TWG_CATEGORIES = categories;
      document.getElementById('catalog').innerHTML = tiles(categories, products) + shop(categories, products);
      wireShop();
    } catch {
      document.getElementById('catalog').innerHTML = '<p class="empty-note">The collection could not load. <a href="/">Reload the store</a> or <a href="/request-quote">request a quote</a>.</p>';
    }
  }

  async function applyConfig() {
    try {
      const c = await A.config();
      const set = (icon, text) => { const el = document.querySelector(`.contact-info p .${icon}`)?.parentElement; if (el && text) el.lastChild.textContent = ' ' + text; };
      set('fa-envelope', c.email && 'Email: ' + c.email); set('fa-phone', c.phone && 'Phone: ' + c.phone); set('fa-map-marker-alt', c.address && 'Address: ' + c.address); set('fa-clock', c.hours && 'Hours: ' + c.hours);
      const links = { facebook: c.facebook && (/^https?:\/\//i.test(c.facebook) ? c.facebook : /^\d{6,}$/.test(c.facebook) ? `https://www.facebook.com/profile.php?id=${c.facebook}` : `https://www.facebook.com/${c.facebook}`), instagram: c.instagram && `https://www.instagram.com/${c.instagram}`, tiktok: c.tiktok && `https://www.tiktok.com/@${c.tiktok}`, whatsapp: c.whatsapp && `https://wa.me/${c.whatsapp}` };
      document.querySelectorAll('[aria-label="Facebook"],[aria-label="Instagram"],[aria-label="TikTok"],[aria-label="WhatsApp"]').forEach((a2) => { const u = links[a2.getAttribute('aria-label').toLowerCase()]; if (a2.tagName !== 'A') return; if (u) a2.href = u; a2.hidden = !u; });
      const follow = document.querySelector('.ct-follow'); if (follow) follow.hidden = !Object.values(links).some(Boolean);
      if (c.whatsapp) {
        const a2 = document.createElement('a');
        a2.className = 'wa-float'; a2.target = '_blank'; a2.rel = 'noopener'; a2.setAttribute('aria-label', 'Chat on WhatsApp');
        a2.href = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent('Hello ZamZam Collections, I have a question about your leather products.')}`;
        a2.innerHTML = '<i class="fab fa-whatsapp"></i>'; document.body.appendChild(a2);
      }
    } catch { /* optional */ }
  }

  // the Topic and Order number boxes are added in front of the message, so the server receives the same three fields as before
  function contactText(form) {
    const msg = form.querySelector('#message').value, topic = form.querySelector('#topic')?.value, order = form.querySelector('#order')?.value.trim();
    return (topic ? 'Topic: ' + topic + '\n' : '') + (order ? 'Order: ' + order + '\n' : '') + (topic || order ? '\n' : '') + msg;
  }

  function wireContactForm() {
    const form = document.querySelector('.ct-form form, .contact-form form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('.submit-btn'); const label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending...';
      try {
        await A.request('/contact', { method: 'POST', body: { name: form.querySelector('#name').value, email: form.querySelector('#email').value, message: contactText(form) } });
        form.reset(); btn.textContent = 'Message sent ✓';
      } catch (err) { btn.textContent = err.message; }
      setTimeout(() => { btn.disabled = false; btn.textContent = label; }, 2500);
    });
  }

  const hideLoader = () => { const l = document.getElementById('loader'); if (l) { l.classList.add('done'); setTimeout(() => l.remove(), 500); } };
  const load = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = ok; document.body.appendChild(s); });

  loadProducts().then(async () => {
    wireContactForm(); applyConfig();
    await load('assets/js/script.js');
    await load('assets/js/extras.js');
    reveal();
    setTimeout(hideLoader, Math.max(0, 900 - performance.now()));
  });
})();

/* colour thumbnails on a card: click one -> the big picture changes (and the product page opens with that colour); arrows scroll the strip */
document.addEventListener('click', (e) => {
  const th = e.target.closest('.pc-th'), cn = e.target.closest('.pc-cn');
  if (cn) { const box = cn.closest('.pc-cols').querySelector('.pc-ct'); box.scrollBy({ left: Number(cn.dataset.dir) * 120, behavior: 'smooth' }); return; }
  if (!th) return;
  const card = th.closest('.pc'); if (!card) return;
  card.querySelectorAll('.pc-th').forEach((b) => b.classList.toggle('on', b === th));
  const im = card.querySelector('.pc-media img'); if (im && th.dataset.img) im.src = th.dataset.img;
  const href = '/product/' + card.dataset.id + '?color=' + encodeURIComponent(th.dataset.color);
  card.querySelectorAll('.pc-media a:not(.pc-rate), .pc-body h3 a, .quick-buy').forEach((a) => { a.href = href; });
  card.querySelector('.pc-sub').textContent = th.dataset.color;
});

/* arrows only appear when the colour strip has more thumbnails than fit; they grey out at either end */
(function () {
  const fit = () => document.querySelectorAll('.pc-cols').forEach((box) => {
    const ct = box.querySelector('.pc-ct'), over = ct.scrollWidth > ct.clientWidth + 2;
    box.classList.toggle('more', over);
    const [pv, nx] = box.querySelectorAll('.pc-cn');
    if (pv) pv.disabled = ct.scrollLeft <= 1;
    if (nx) nx.disabled = ct.scrollLeft + ct.clientWidth >= ct.scrollWidth - 1;
  });
  let t; const soon = () => { clearTimeout(t); t = setTimeout(fit, 80); };
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', soon); window.addEventListener('load', soon);
  document.addEventListener('scroll', soon, true); document.addEventListener('click', (e) => { if (e.target.closest('.pc-cn')) setTimeout(fit, 400); });
})();