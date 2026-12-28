/* Home storefront: product cards, filters and store interactions. */
(function () {
  const A = window.TWG_API, esc = A.esc;
  const CAT_NAME = {};                                  // category id -> name (filled in by loadProducts)
  const url = (u) => esc(encodeURI(/^(https?:|\/)/i.test(u) ? u : '/' + u));

  /* ---- Products: one grid, the buttons above it pick the category ---- */
  function offer(p, color) {
    const price = A.priceOf(p, color), stock = A.stockOf(p, color);
    const off = A.offPct(p, price);
    const badge = stock <= 0 ? 'Sold out' : off ? `${off}% off` : p.badge;
    const href = '/product/' + encodeURIComponent(p.id) + (color ? '?color=' + encodeURIComponent(color) : '');
    const image = A.imageOf(p, color);
    const photo = image ? `<img src="${url(image)}" alt="" loading="lazy" draggable="false" width="600" height="750">` : '';
    const prices = `<span class="price">${A.money(price)}</span>${p.comparePrice > price ? `<s class="was">${A.money(p.comparePrice)}</s>` : ''}${stock > 0 && stock <= 5 ? `<span class="pc-left">Only ${stock} left</span>` : ''}`;
    return { price, href, badge, photo, prices, stock };
  }

  function card(p, i) {
    const id = esc(p.id), out = p.stock <= 0;
    const initial = (p.colors || []).find((c) => c.stock > 0) || p.colors?.[0];
    const { price, href, badge, photo, prices } = offer(p, initial?.name);
    return `<article class="product-card pc reveal${out ? ' is-out' : ''}" style="--i:${i % 4}" data-id="${id}" data-price="${price}" data-i="${i}" data-t="${esc(p.createdAt || '')}" data-cats="${esc([p.category, ...(p.collections || [])].join(' '))}">
      <div class="pc-media">
        <a href="${href}" aria-label="${esc(p.name)}">${photo}</a>
        <button type="button" class="wishlist-btn" data-wish="${id}" aria-pressed="false" aria-label="Add to wishlist"><i class="fas fa-heart"></i></button>
        <span class="pc-badge${out ? ' out' : ''}"${badge ? '' : ' hidden'}>${esc(badge)}</span>
        ${p.reviewCount ? `<a class="pc-rate" href="${href}#reviews" aria-label="Rated ${p.rating} out of 5"><i class="fas fa-star"></i> ${p.rating}</a>` : ''}
      </div>
      <div class="pc-body">
        <h3><a href="${href}">${esc(p.name)}</a></h3>
        <p class="pc-sub">${esc(initial?.name || p.subtitle || CAT_NAME[p.category] || '')}</p>
        ${A.hasColors(p) ? `<div class="pc-cols"><button type="button" class="pc-cn" data-dir="-1" aria-label="Previous colours"><i class="fas fa-chevron-left"></i></button><div class="pc-ct">${p.colors.map((c) => `<button type="button" class="pc-th${c === initial ? ' on' : ''}${c.stock <= 0 ? ' soldout' : ''}" aria-pressed="${c === initial}" data-color="${esc(c.name)}" title="${esc(c.name)}${c.stock <= 0 ? ' (sold out)' : ''}" aria-label="${esc(c.name)}">${c.image || p.image ? `<img src="${url(c.image || p.image)}" alt="" loading="lazy" draggable="false">` : esc(c.name)}</button>`).join('')}</div><button type="button" class="pc-cn" data-dir="1" aria-label="More colours"><i class="fas fa-chevron-right"></i></button></div>` : ''}
        ${p.gift ? `<p class="gift-line">${p.giftImage ? `<img src="${url(p.giftImage)}" alt="${esc(p.gift)}" data-zoom="Free ${esc(p.gift)}" loading="lazy">` : '<i class="fas fa-gift"></i>'} Free ${esc(p.gift)}</p>` : ''}
        <div class="pc-price">${prices}</div>
        <a class="quick-buy" href="${href}">View product</a>
      </div>
    </article>`;
  }
  const LIMIT = 12;                                      // cards shown first; "Show more" reveals the rest
  const shop = (categories, products) => `<section class="products" id="products" aria-labelledby="prTitle">
      <div class="pr-head"><h2 class="sh" id="prTitle">Our collection</h2>
        <div class="filter-bar"><button class="filter-button" type="button" aria-pressed="false">In stock</button>
        <label class="sort-wrap"><span class="sr-only">Sort products</span><select class="sort-select" aria-label="Sort products"><option value="default">Sort by</option><option value="price-low">Price: Low to High</option><option value="price-high">Price: High to Low</option><option value="newest">Newest</option></select></label></div></div>
      <div class="pr-tabs" role="group" aria-label="Category"><button type="button" class="on" aria-pressed="true" data-cat="">All <small>${products.length}</small></button>${categories.filter((c) => c.productCount).map((c) => `<button type="button" aria-pressed="false" id="cat-${esc(c.id)}" data-cat="${esc(c.id)}">${esc(c.name)} <small>${c.productCount}</small></button>`).join('')}</div>
      <div class="product-grid">${products.map(card).join('')}</div>
      <p class="pr-none" hidden>Nothing here is in stock right now.</p>
      <div class="pc-more"><button type="button" class="show-more"></button></div>
    </section>`;

  function wireSwatches(grid) {
    const strips = grid.querySelectorAll('.pc-cols');
    if (!strips.length) return;
    function fit(box) {
      if (!box.clientWidth) return;
      const ct = box.querySelector('.pc-ct');
      const last = ct.lastElementChild;
      const contentWidth = last.getBoundingClientRect().right - ct.firstElementChild.getBoundingClientRect().left;
      box.classList.toggle('more', contentWidth > box.clientWidth + 1);
      const [prev, next] = box.querySelectorAll('.pc-cn');
      prev.disabled = ct.scrollLeft <= 1;
      next.disabled = ct.scrollLeft + ct.clientWidth >= ct.scrollWidth - 1;
    }
    const observer = window.ResizeObserver && new ResizeObserver(entries => entries.forEach(e => fit(e.target)));
    for (const box of strips) {
      box.querySelector('.pc-ct').addEventListener('scroll', () => fit(box), { passive: true });
      if (observer) observer.observe(box);
      fit(box);
    }
    if (!observer) window.addEventListener('resize', () => strips.forEach(fit));
    grid.addEventListener('click', (event) => {
      const arrow = event.target.closest('.pc-cn');
      if (arrow) {
        arrow.closest('.pc-cols').querySelector('.pc-ct').scrollBy({ left: Number(arrow.dataset.dir) * 120, behavior: 'smooth' });
        return;
      }
      const swatch = event.target.closest('.pc-th');
      if (!swatch) return;
      const card = swatch.closest('.pc'), color = swatch.dataset.color;
      const data = offer(window.TWG_PRODUCTS[card.dataset.id], color);
      for (const button of card.querySelectorAll('.pc-th')) {
        button.classList.toggle('on', button === swatch);
        button.setAttribute('aria-pressed', String(button === swatch));
      }
      card.querySelector('.pc-media > a').innerHTML = data.photo;
      for (const link of card.querySelectorAll('.pc-media > a:first-child, h3 a, .quick-buy')) link.href = data.href;
      const badge = card.querySelector('.pc-badge');
      badge.textContent = data.badge || '';
      badge.hidden = !data.badge;
      badge.classList.toggle('out', data.stock <= 0);
      card.querySelector('.pc-sub').textContent = color;
      card.querySelector('.pc-price').innerHTML = data.prices;
      card.dataset.price = data.price;
      const sort = grid.closest('section').querySelector('.sort-select');
      if (sort.value.startsWith('price-')) { sort.dispatchEvent(new Event('change')); swatch.focus({ preventScroll: true }); }
    });
  }

  function wireShop() {
    const sec = document.getElementById('products'), grid = sec && sec.querySelector('.product-grid'); if (!grid) return;
    wireSwatches(grid);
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
      window.toggleWishlist(Number(p.id), p.name, p.price, button.closest('.pc-media').querySelector('img')?.src || '');
    });
    more.onclick = () => { open = !open; paint(); if (!open) top(); };
    stock.onclick = () => { const on = !stock.classList.contains('on'); stock.classList.toggle('on', on); stock.setAttribute('aria-pressed', on); paint(); };
    sec.querySelector('.sort-select').addEventListener('change', (e) => {
      const by = { 'price-low': (a, b) => a.dataset.price - b.dataset.price, 'price-high': (a, b) => b.dataset.price - a.dataset.price, newest: (a, b) => b.dataset.t.localeCompare(a.dataset.t) }[e.target.value] || ((a, b) => a.dataset.i - b.dataset.i);
      [...grid.children].sort(by).forEach((c) => grid.append(c)); paint();
    });
    // links like /#cat-bags (category pictures, header menu, footer) pick that category
    const fromHash = () => { const b = tabs.find((x) => x.id && '#' + x.id === location.hash); if (b) { pick(b.dataset.cat); top(); } };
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
      const [{ categories }, { products }] = await Promise.all([A.categories(), A.products()]);
      window.TWG_PRODUCTS = Object.fromEntries(products.map((p) => [p.id, p]));
      categories.forEach((c) => { CAT_NAME[c.id] = c.name; });
      window.TWG_CATEGORIES = categories;
      document.getElementById('catalogProducts').innerHTML = products.length ? shop(categories, products) : '';
      wireShop();
      document.dispatchEvent(new Event('catalogready'));
    } catch {
      document.getElementById('catalogProducts').innerHTML = '<p class="empty-note">The collection could not load. <a href="/">Reload the store</a> or <a href="/request-quote">request a quote</a>.</p>';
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
  wireContactForm();
  applyConfig();
  loadProducts().then(reveal);
  document.addEventListener('DOMContentLoaded', hideLoader, { once: true });
})();
