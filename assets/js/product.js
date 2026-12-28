/* Product detail page */
(function () {
  const A = window.TWG_API, E = A.esc, M = A.money, $ = (s) => document.querySelector(s);
  const id = window.PRODUCT_ID || location.pathname.split('/').pop();
  const CAT = {};
  const CART = 'twg_cart';
  const src = (p) => p ? (/^(https?:|\/)/.test(p) ? encodeURI(p) : '/' + encodeURI(p)) : '/img/brand/logo-mark.webp';
  let product = null;

  const cart = () => { try { return JSON.parse(localStorage.getItem(CART) || '[]'); } catch { return []; } };
  const count = () => { $('#cartCount').textContent = cart().reduce((n, i) => n + i.quantity, 0); };
  const toast = (m) => { const t = $('#toastPP'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); };
  let color = '';                                                  // selected colour name ('' = watch has no colours)
  const lim = () => A.stockOf(product, color);
  function addToCart(qty) {
    if (A.hasColors(product) && !color) { toast('Please choose a colour'); return false; }
    const items = cart(), key = A.cartKey({ id: product.id, color }), ex = items.find((i) => A.cartKey(i) === key);
    const total = (ex ? ex.quantity : 0) + qty, have = ex ? ex.quantity : 0;
    if (total > lim()) { toast(have ? `Only ${lim()} in stock — you already have ${have} in your cart` : `Only ${lim()} in stock`); return false; }
    if (ex) ex.quantity = total;
    else items.push({ id: String(product.id), color, name: product.name, price: M(A.priceOf(product, color)), image: new URL(src(A.imageOf(product, color)), location.origin).href, quantity: qty });
    localStorage.setItem(CART, JSON.stringify(items)); count(); return true;
  }


  /* slide-in cart (same look as the home page cart) */
  const drawer = document.createElement('div'); drawer.className = 'cart-overlay';
  drawer.innerHTML = '<div class="cart-container"><h3>Shopping Cart</h3><div class="cart-items"></div><div class="cart-total"><span>Total:</span><span>Rs. 0</span></div><button class="checkout-button">Checkout</button><button class="close-cart" aria-label="Close">&times;</button></div>';
  document.body.appendChild(drawer);
  const saveCart = (a) => localStorage.setItem(CART, JSON.stringify(a));
  function drawCart() {
    const items = cart(), box = drawer.querySelector('.cart-items');
    box.innerHTML = items.length ? items.map((i) => `<div class="cart-item"><img src="${E(i.image)}" alt="${E(i.name)}" draggable="false"><div class="cart-item-details"><h4>${E(i.name)}</h4>${i.color ? `<small class="cart-color">Colour: ${E(i.color)}</small>` : ''}<p class="price">${E(i.price)}</p></div><div class="cart-item-actions"><button class="quantity-btn" data-a="dec" data-k="${E(A.cartKey(i))}">-</button><span>${i.quantity}</span><button class="quantity-btn" data-a="inc" data-k="${E(A.cartKey(i))}">+</button><button class="remove-item" data-a="rm" data-k="${E(A.cartKey(i))}">&times;</button></div></div>`).join('') : '<p class="empty-note">Your cart is empty.</p>';
    drawer.querySelector('.cart-total span:last-child').textContent = M(items.reduce((t, i) => t + A.num(i.price) * i.quantity, 0));
    count();
  }
  const cartLink = document.querySelector('.nav-button[href="/#cart"]');
  const showCart = A.cartDrawer(drawer, cartLink);
  const openCart = () => { drawCart(); showCart(); };
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('.checkout-button')) { location.href = '/checkout'; return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    let items = cart(); const it = items.find((i) => A.cartKey(i) === b.dataset.k); if (!it) return;
    if (b.dataset.a === 'rm') items = items.filter((i) => i !== it);
    else if (b.dataset.a === 'dec') { it.quantity--; if (it.quantity <= 0) items = items.filter((i) => i !== it); }
    else { const p = product && String(product.id) === String(it.id) ? product : null; if (p && it.quantity + 1 > A.stockOf(p, it.color)) return toast(`Only ${A.stockOf(p, it.color)} in stock`); it.quantity++; }
    saveCart(items); drawCart();
  });
  cartLink.addEventListener('click', (e) => { e.preventDefault(); openCart(); });

  function renderProduct() {
    const colored = A.hasColors(product);
    if (colored && !color) { const w = new URLSearchParams(location.search).get('color'); color = (product.colors.find((c) => c.name === w) || product.colors.find((c) => c.stock > 0) || product.colors[0]).name; }
    const crumb = $('#crumbCat');
    crumb.textContent = CAT[product.category] || 'Collections';
    crumb.href = CAT[product.category] ? '/collections/' + encodeURIComponent(product.category) : '/collections';
    $('#crumbName').textContent = product.name;
    $('#pp-root').innerHTML = `<div class="pp-grid">
      <div class="pp-img"><img id="ppImg" src="${E(src(A.imageOf(product, color)))}" alt="${E(product.name)}" draggable="false"><span class="product-badge" hidden></span></div>
      <div class="pp-info">
        <div class="pp-titlerow"><h1>${E(product.name)}</h1>
        <a class="rating" href="#reviews">${product.reviewCount ? `<span>${A.stars(product.rating)}</span> ${product.rating} (${product.reviewCount})` : 'No reviews yet'}</a></div>
        <div class="pp-price-row"><div class="pp-price" id="ppPrice"></div><s class="pp-was" id="ppWas"></s><span class="pp-save" id="ppSave"></span></div>
        ${colored ? `<div class="pp-colors"><p>Colour: <b id="colName"></b></p><div class="pp-swatches">${product.colors.map((c) => `<button type="button" class="pp-sw qv-th${c.stock <= 0 ? ' soldout' : ''}" data-color="${E(c.name)}" title="${E(c.name)}${c.stock <= 0 ? ' — sold out' : ''}" aria-label="${E(c.name)}"><img src="${E(src(c.image || product.image))}" alt=""><span>${E(c.name)}</span></button>`).join('')}</div></div>` : ''}
        <p class="pp-stock" id="ppStock"></p>
        ${product.gift ? `<div class="pp-gift">${product.giftImage ? `<img src="${E(src(product.giftImage))}" alt="${E(product.gift)}" data-zoom="Free ${E(product.gift)}" title="Click to enlarge">` : '<i class="fas fa-gift"></i>'}<div><b>Free gift: ${E(product.gift)}</b><span>Included with this item at no extra cost</span></div></div>` : ''}
        <p class="pp-desc">${E(product.description || 'From the ZamZam Collections range.')}</p>
        <div class="pp-buy">
          <div class="pp-qty"><button type="button" id="qm" aria-label="Less">−</button><span id="qv">1</span><button type="button" id="qp" aria-label="More">+</button></div>
          <button class="btn btn-primary" id="addBtn"><i class="fas fa-shopping-cart"></i> Add to cart</button>
          <button class="btn btn-outline" id="buyBtn">Buy now</button>
        </div>
        <p class="rq-link">Outside Pakistan or buying in bulk? <a id="ppQuote">Request a quote</a></p>
        <ul class="pp-trust"><li><i class="fas fa-truck"></i> Delivery across Pakistan<span id="ppFree"></span></li><li><i class="fas fa-money-bill-wave"></i> Cash on Delivery, JazzCash, Easypaisa &amp; bank transfer</li><li><i class="fas fa-undo"></i> 7-day replacement for damaged items — <a href="/policies#shipping">see policy</a></li></ul>
        <p class="pp-sku">SKU: ${E(A.sku(product))}</p>
      </div></div>`;
    A.config().then((c) => { if (c.freeShippingOver > 0) $('#ppFree').textContent = ` — free over ${M(c.freeShippingOver)}`; }).catch(() => {});
    let q = 1; const qv = $('#qv');
    const paint = () => {                                          // everything that depends on the chosen colour / quantity
      const left = lim(), price = A.priceOf(product, color);
      if (left > 0) q = Math.min(Math.max(1, q), left); else q = 1;
      qv.textContent = q;
      $('#ppQuote').href = `/request-quote?product=${encodeURIComponent(product.id)}&qty=${q}${color ? '&color=' + encodeURIComponent(color) : ''}`;
      $('#ppPrice').textContent = M(price);
      const showWas = product.comparePrice > price ? product.comparePrice : 0;
      const badge = $('.pp-img .product-badge');
      const off = A.offPct(product, price);
      badge.textContent = left <= 0 ? 'Sold out' : off ? off + '% OFF' : product.badge || '';
      badge.hidden = !badge.textContent;
      badge.classList.toggle('out', left <= 0);
      $('#ppWas').textContent = showWas ? M(showWas) : ''; $('#ppWas').hidden = !showWas;
      $('#ppSave').textContent = showWas ? `Save ${M(showWas - price)}` : ''; $('#ppSave').hidden = !showWas;
      const st = $('#ppStock'); st.className = 'pp-stock ' + (left <= 0 ? 'out' : left <= 5 ? 'low' : '');
      st.textContent = left <= 0 ? (colored ? 'This colour is sold out' : 'Sold out') : left <= 5 ? `Only ${left} left` : 'In stock';
      $('#qp').disabled = left <= 0 || q >= left; $('#qm').disabled = q <= 1;
      $('#addBtn').disabled = left <= 0; $('#buyBtn').disabled = left <= 0;
      if (colored) { $('#colName').textContent = color; document.querySelectorAll('.pp-sw').forEach((b) => { const selected = b.dataset.color === color; b.classList.toggle('on', selected); b.setAttribute('aria-pressed', String(selected)); }); }
      if (colored) { const nm = product.name, k = nm.indexOf(' | '), t = color.includes(' | ') ? color : (k > 0 ? nm.slice(0, k) : nm) + ' | ' + color; $('.pp-titlerow h1').textContent = t; $('#crumbName').textContent = t; }   // title follows the chosen colour
      const im = $('#ppImg'), want = src(A.imageOf(product, color)); if (im.getAttribute('src') !== want) im.setAttribute('src', want);
    };
    $('#qm').onclick = () => { q = Math.max(1, q - 1); paint(); };
    $('#qp').onclick = () => { if (q >= lim()) return toast(`Only ${lim()} in stock`); q++; paint(); };          // limited by stock, not by a fixed number
    document.querySelectorAll('.pp-sw').forEach((b) => (b.onclick = () => { color = b.dataset.color; paint(); }));
    $('#addBtn').addEventListener('click', () => { if (addToCart(q)) openCart(); });
    $('#buyBtn').addEventListener('click', () => {
      if (q > lim()) return toast(`Only ${lim()} in stock`);
      location.href = `/checkout?buy=${encodeURIComponent(product.id)}&qty=${q}${color ? '&color=' + encodeURIComponent(color) : ''}`;
    });
    paint();
  }

  async function renderReviews() {
    $('#reviews').hidden = false;
    const { reviews, average, count: n } = await A.request(`/products/${id}/reviews`);
    const bars = [5, 4, 3, 2, 1].map((s) => { const c = reviews.filter((r) => r.rating === s).length; return `<div class="rv-bar"><span>${s}★</span><i><b style="width:${n ? c / n * 100 : 0}%"></b></i><span>${c}</span></div>`; }).join('');
    $('#rvSummary').innerHTML = `<div class="rv-big">${n ? average : '–'}</div><div class="rating"><span>${A.stars(average)}</span></div><p>${n} review${n === 1 ? '' : 's'}</p>${bars}${window.TWG_RM ? TWG_RM.summary(reviews) : ''}`;
    $('#rvList').innerHTML = n ? reviews.map((r) => `<article class="rv"><header><b>${E(r.name)}</b>${r.verified ? '<em>Verified buyer</em>' : ''}<small>${new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></header><div class="rating"><span>${A.stars(r.rating)}</span></div><p>${E(r.comment)}</p>${window.TWG_RM ? TWG_RM.media(r) : ''}</article>`).join('') : '<p class="empty-note">No reviews yet.</p>';
    if (!A.token()) { $('#rvForm').innerHTML = '<p class="rv-login">Want to share your experience? <a href="/#account">Sign in to write a review</a>.</p>'; return; }
    $('#rvForm').innerHTML = `<form class="rv-form"><h4>Write a review</h4>
      <div class="rv-stars" id="rvStars">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-v="${i}" aria-label="${i} stars">★</button>`).join('')}</div>
      <textarea id="rvText" rows="3" maxlength="1000" placeholder="How was the material, fit or delivery?" required></textarea>
      ${window.TWG_RM ? TWG_RM.form() : ''}
      <div class="ck-err" id="rvErr"></div><button class="btn btn-primary">Submit review</button></form>`;
    if (window.TWG_RM) TWG_RM.bind($('.rv-form'));
    let rate = 0; const paint = (v) => document.querySelectorAll('#rvStars button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) <= v));
    $('#rvStars').onclick = (e) => { const b = e.target.closest('button'); if (b) { rate = Number(b.dataset.v); paint(rate); } };
    $('.rv-form').onsubmit = async (e) => {
      e.preventDefault();
      if (window.TWG_RM && TWG_RM.busy()) { $('#rvErr').textContent = 'Please wait, your photo/video is still being prepared…'; return; }
      try { const out = await A.request(`/products/${id}/reviews`, { method: 'POST', body: { rating: rate, comment: $('#rvText').value, ...(window.TWG_RM ? { media: TWG_RM.files() } : {}) } }); toast(out.pending ? 'Thank you! Your review will appear after approval.' : 'Thank you for your review!'); load(); }
      catch (x) { $('#rvErr').textContent = x.message; }
    };
  }

  async function renderRelated() {
    const { products } = await A.request('/products');
    const list = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);
    if (!list.length) return;
    $('#related').hidden = false;
    $('#relatedGrid').innerHTML = list.map((p) => { const off = A.offPct(p), out = p.stock <= 0, badge = out ? 'Sold out' : off ? off + '% OFF' : p.badge, sub = p.subtitle || (CAT[p.category] || '');
      return `<article class="product-card pc"><div class="pc-media"><a href="/product/${p.id}"><img src="${E(src(p.image))}" alt="${E(p.name)}" loading="lazy" draggable="false"></a>${badge ? `<span class="pc-badge${out ? ' out' : ''}">${E(badge)}</span>` : ''}${p.reviewCount ? `<span class="pc-rate"><i class="fas fa-star"></i> ${p.rating}</span>` : ''}</div><div class="pc-body"><h3><a href="/product/${p.id}">${E(p.name)}</a></h3><p class="pc-sub">${E(sub)}</p><div class="pc-price"><s class="was">${p.comparePrice > p.price ? M(p.comparePrice) : ''}</s><span class="price">${M(A.minPrice(p))}</span></div><a class="quick-buy" href="/product/${p.id}">${out ? 'View Details' : 'Quick Buy'}</a></div></article>`; }).join('');
  }

  async function load() {
    try { product = (await A.request('/products/' + id)).product; }
    catch { $('#pp-root').innerHTML = '<div class="pp-missing"><h1>Product not found</h1><p>This item may have been removed.</p><a class="btn btn-primary" href="/">Back to store</a></div>'; return; }
    try { (await A.categories()).categories.forEach((c) => { CAT[c.id] = c.name; }); } catch { /* optional */ }
    renderProduct(); renderReviews().catch(() => {}); renderRelated().catch(() => {});
  }

  $('#themeBtn').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next); localStorage.setItem('theme', next);
    $('#themeBtn i').className = next === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  };
  $('#themeBtn i').className = document.documentElement.getAttribute('data-theme') === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  count(); load();
})();
