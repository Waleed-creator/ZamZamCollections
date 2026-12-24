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
  const js = (v) => esc(JSON.stringify(v));            // safe inside onclick="..."

  const CAT_INFO = {};                                  // category id -> { short name, asCheck }: the small tag on cards that appear in another section
  const CAT_NAME = {};                                  // category id -> name (filled in by loadProducts)
  const colTitle = (name, colour) => { if (String(colour).includes(' | ')) return String(colour); const i = String(name).indexOf(' | '); return (i > 0 ? String(name).slice(0, i) : String(name)) + ' | ' + colour; };   // card title follows the picked colour
  function card(p, i, sec) {
    const id = Number(p.id), out = p.stock <= 0, img = encodeURI(p.image), href = `/product/${id}`, off = A.offPct(p), from = p.price;
    const badge = out ? 'Sold out' : (off ? `${off}% OFF` : p.badge);
    const sub = p.subtitle || ((CAT_NAME[p.category] || '') + ' watch');
    const title = A.hasColors(p) ? colTitle(p.name, p.colors[0].name) : p.name;
    return `<article class="product-card pc reveal${out ? ' is-out' : ''}" style="--i:${i % 4}" data-id="${id}" data-price="${from}" data-i="${i}" data-t="${esc(p.createdAt || '')}">
      <div class="pc-media">
        <a href="${href}" aria-label="${esc(p.name)}"><img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" draggable="false" width="600" height="600"></a>
        ${badge ? `<span class="pc-badge${out ? ' out' : ''}">${esc(badge)}</span>` : ''}
        ${p.reviewCount ? `<a class="pc-rate" href="${href}#reviews" aria-label="Rated ${p.rating} out of 5"><i class="fas fa-star"></i> ${p.rating}</a>` : ''}
        <button class="wishlist-btn" aria-label="Add to wishlist" onclick="toggleWishlist(${id}, ${js(p.name)}, ${Number(from)}, this.parentElement.querySelector('img').src)"><i class="fas fa-heart"></i></button>
      </div>
      <div class="pc-body">
        <h3><a href="${href}">${esc(title)}</a></h3>
        ${forLine(p, sec)}
        <p class="pc-sub">${esc(sub)}</p>
                ${A.hasColors(p) ? `<div class="pc-cols"><button type="button" class="pc-cn" data-dir="-1" aria-label="Previous colours"><i class="fas fa-chevron-left"></i></button><div class="pc-ct">${p.colors.map((c, k) => `<button type="button" class="pc-th${k === 0 ? ' on' : ''}${c.stock <= 0 ? ' soldout' : ''}" data-img="${esc(encodeURI(c.image || p.image))}" data-color="${esc(c.name)}" title="${esc(c.name)}${c.stock <= 0 ? ' — sold out' : ''}" aria-label="${esc(c.name)}"><img src="${esc(encodeURI(c.image || p.image))}" alt="" loading="lazy" draggable="false"></button>`).join('')}</div><button type="button" class="pc-cn" data-dir="1" aria-label="More colours"><i class="fas fa-chevron-right"></i></button></div>` : ''}
        ${p.gift ? `<p class="gift-line">${p.giftImage ? `<img src="${esc(encodeURI(p.giftImage))}" alt="${esc(p.gift)}" data-zoom="Free ${esc(p.gift)}" loading="lazy">` : '<i class="fas fa-gift"></i>'} Free ${esc(p.gift)}</p>` : ''}
        ${!out && p.stock <= 5 ? `<p class="low-stock">Only ${p.stock} left</p>` : ''}
        <div class="pc-price"><s class="was">${p.comparePrice > p.price ? A.money(p.comparePrice) : ''}</s><span class="price">${A.money(from)}</span></div>
        <a class="quick-buy" href="${href}">${out ? 'View Details' : 'Quick Buy'}</a>
      </div>
    </article>`;
  }

  // plain text line under the name ("Men's watch") on a card shown inside another section, e.g. GenZ / New Arrivals; not in its own category, not when its main category is itself a tick box
  const forLine = (p, sec) => { const m = sec && p.category !== sec.id && CAT_INFO[p.category]; return m && !m.asCheck && CAT_NAME[p.category] ? `<p class="pc-for">${esc(CAT_NAME[p.category].replace(/\s*watches$/i, ''))} watch</p>` : ''; };
  const LIMIT = 12;                                      // cards shown first in each category; "Show more" reveals the rest
  const section = (c, list) => `<section class="products" id="cat-${esc(c.id)}" data-cat="${esc(c.id)}">
      <div class="sec-head reveal"><h2 class="section-title">${esc(c.title || c.name)}</h2></div>
      <div class="filter-bar reveal">
        <button class="filter-button" type="button" aria-pressed="false"><i class="fas fa-check"></i> In stock</button>
        <label class="sort-wrap"><span class="sr-only">Sort products</span><select class="sort-select" aria-label="Sort products"><option value="default">Sort by</option><option value="price-low">Price: Low to High</option><option value="price-high">Price: High to Low</option><option value="newest">Newest</option></select></label>
      </div>
      <div class="product-grid">${list.map((p, i) => card(p, i, c)).join('')}</div>
      ${list.length > LIMIT ? `<div class="pc-more"><button type="button" class="show-more">Show more watches</button></div>` : ''}
    </section>`;

  function applyLimit(sec) {                             // hide cards beyond the limit until "Show more" is pressed
    const grid = sec.querySelector('.product-grid'), btn = sec.querySelector('.show-more'); if (!btn) return;
    const open = grid.dataset.open === '1', stockOnly = grid.classList.contains('only-stock');
    let shown = 0, hidden = 0;
    [...grid.children].forEach((c) => {
      if (stockOnly && c.classList.contains('is-out')) { c.classList.remove('pc-hide'); return; }
      if (open || shown < LIMIT) { c.classList.remove('pc-hide'); shown++; } else { c.classList.add('pc-hide'); hidden++; }
    });
    btn.parentElement.hidden = !hidden && !open;
    btn.textContent = open ? 'Show fewer' : `Show more watches (${hidden})`;
  }

  function wireCatalogControls() {
    const cat = document.getElementById('catalog');
    cat.addEventListener('change', (e) => {
      const sel = e.target.closest('.sort-select'); if (!sel) return;
      const grid = sel.closest('section').querySelector('.product-grid'), cards = [...grid.children];
      const by = { default: (a, b) => a.dataset.i - b.dataset.i, 'price-low': (a, b) => a.dataset.price - b.dataset.price, 'price-high': (a, b) => b.dataset.price - a.dataset.price, newest: (a, b) => String(b.dataset.t).localeCompare(a.dataset.t) };
      cards.sort(by[sel.value] || by.default).forEach((c) => grid.appendChild(c));
      applyLimit(sel.closest('section'));
    });
    cat.addEventListener('click', (e) => {
      const more = e.target.closest('.show-more');
      if (more) { const sec = more.closest('section'), g = sec.querySelector('.product-grid'); g.dataset.open = g.dataset.open === '1' ? '0' : '1'; applyLimit(sec); if (g.dataset.open !== '1') sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const b = e.target.closest('.filter-button'); if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.classList.toggle('on', on);
      b.closest('section').querySelector('.product-grid').classList.toggle('only-stock', on);
      applyLimit(b.closest('section'));
    });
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
      categories.forEach((c) => { CAT_NAME[c.id] = c.name.replace(/^(Men|Ladies)$/i, (m) => (/^men$/i.test(m) ? "Men's" : "Ladies'")); CAT_INFO[c.id] = { short: c.name.replace(/\s*watches$/i, ''), asCheck: c.asCheck === true }; });
      const inCat = (p, c) => p.category === c.id || (p.collections || []).includes(c.id);     // main category, or ticked under "Also show in"
      const shown = categories.filter((c) => products.some((p) => inCat(p, c)));    // empty categories stay hidden until they get a product
      window.TWG_CATEGORIES = shown;
      document.getElementById('catalog').innerHTML = shown.map((c) => section(c, products.filter((p) => inCat(p, c)))).join('') || '<p class="empty-note">New pieces arriving soon.</p>';
      const nav = document.getElementById('navLinks');
      if (nav) nav.innerHTML = shown.slice(0, 6).map((c) => `<a href="#cat-${esc(c.id)}">${esc(c.name)}</a>`).join('') + '<a href="#about">About</a><a href="#contact">Contact</a>';
      const sf = document.getElementById('sfShop');
      if (sf) sf.innerHTML = '<h4>Shop</h4>' + shown.map((c) => `<a href="#cat-${esc(c.id)}">${esc(c.name)}</a>`).join('');
      wireCatalogControls();
      document.querySelectorAll('#catalog section.products').forEach(applyLimit);
    } catch (e) { console.warn('API unavailable, showing the built-in catalogue.', e.message); }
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
        a2.href = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent('Hello ZamZam Collections, I have a question about your watches.')}`;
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
  const tl = card.querySelector('.pc-body h3 a'); if (tl && th.dataset.color) { const nm = tl.dataset.name || (tl.dataset.name = tl.textContent); const i = nm.indexOf(' | '); tl.textContent = th.dataset.color.includes(' | ') ? th.dataset.color : (i > 0 ? nm.slice(0, i) : nm) + ' | ' + th.dataset.color; }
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