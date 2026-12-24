/* Quick view: click any watch card -> it opens bigger, with a small thumbnail card for every colour (and the free gift with its photo). */
(function () {
  const A = window.TWG_API; if (!A) return;
  const E = A.esc, M = A.money;
  const src = (p) => (/^(https?:|\/)/.test(p) ? encodeURI(p) : '/' + encodeURI(p));
  let P = null, color = '', qty = 1, lastFocus = null, wrap;

  function build() {
    wrap = document.createElement('div');
    wrap.className = 'qv'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Watch details'); wrap.hidden = true;
    wrap.innerHTML = '<div class="qv-box"><button class="qv-x" type="button" aria-label="Close">&times;</button><div class="qv-body"></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('.qv-x')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wrap.hidden) close(); });
  }
  function close() { if (!wrap || wrap.hidden) return; wrap.classList.remove('on'); setTimeout(() => { wrap.hidden = true; }, 180); document.body.classList.remove('qv-open'); if (lastFocus) try { lastFocus.focus(); } catch (x) { /* gone */ } }

  function open(id, wantBuy) {
    location.href = '/product/' + encodeURIComponent(id); return;      // no pop-up any more: every watch opens its own page
    P = (window.TWG_PRODUCTS || {})[id]; if (!P) { location.href = '/product/' + id; return; }
    if (!wrap) build();
    lastFocus = document.activeElement; qty = 1;
    color = A.hasColors(P) ? (P.colors.find((c) => c.stock > 0) || P.colors[0]).name : '';
    draw(); wrap.hidden = false; document.body.classList.add('qv-open');
    requestAnimationFrame(() => wrap.classList.add('on'));
    wrap.querySelector('.qv-x').focus();
    if (wantBuy) wrap.dataset.intent = 'buy'; else delete wrap.dataset.intent;
  }

  function draw() {
    const colored = A.hasColors(P), out = P.stock <= 0, off = A.offPct(P);
    wrap.querySelector('.qv-body').innerHTML = `
      <div class="qv-img"><img id="qvImg" src="${E(src(A.imageOf(P, color)))}" alt="${E(P.name)}">${out ? '<span class="product-badge out">Sold out</span>' : off ? `<span class="product-badge">${off}% OFF</span>` : P.badge ? `<span class="product-badge">${E(P.badge)}</span>` : ''}</div>
      <div class="qv-info">
        <h3>${E(P.name)}</h3>
        ${P.reviewCount ? `<p class="qv-rate"><span>${A.stars(P.rating)}</span> ${P.rating} (${P.reviewCount})</p>` : ''}
        <div class="qv-price"><b id="qvPrice"></b><s id="qvWas"></s></div>
        ${colored ? `<div class="qv-cols"><p>Colour: <b id="qvColName"></b></p><div class="qv-thumbs" role="radiogroup" aria-label="Colour">${P.colors.map((c) => `<button type="button" role="radio" class="qv-th${c.stock <= 0 ? ' soldout' : ''}" data-color="${E(c.name)}" aria-label="${E(c.name)}${c.stock <= 0 ? ' — sold out' : ''}"><img src="${E(src(c.image || P.image))}" alt="" loading="lazy"><span>${E(c.name)}</span></button>`).join('')}</div></div>` : ''}
        <p class="pp-stock" id="qvStock"></p>
        ${P.gift ? `<div class="qv-gift">${P.giftImage ? `<img src="${E(src(P.giftImage))}" alt="${E(P.gift)}" data-zoom="Free ${E(P.gift)}" title="Tap to enlarge">` : '<i class="fas fa-gift"></i>'}<div><b>Free ${E(P.gift)}</b><span>Included with this watch</span></div></div>` : ''}
        <div class="qv-buy"><div class="pp-qty"><button type="button" id="qvM" aria-label="Less">−</button><span id="qvQ">1</span><button type="button" id="qvP" aria-label="More">+</button></div>
          <button class="btn btn-primary" id="qvAdd" type="button"><i class="fas fa-shopping-cart"></i> Add to cart</button></div>
        <button class="btn btn-outline qv-buyb" id="qvBuy" type="button">Buy now</button>
        <a class="qv-more" href="/product/${Number(P.id)}">View full details <i class="fas fa-arrow-right"></i></a>
      </div>`;
    const $ = (s) => wrap.querySelector(s);
    const paint = () => {
      const left = A.stockOf(P, color), price = A.priceOf(P, color), was = P.comparePrice > price ? P.comparePrice : 0;
      qty = left > 0 ? Math.min(Math.max(1, qty), left) : 1;
      $('#qvQ').textContent = qty; $('#qvPrice').textContent = M(price); $('#qvWas').textContent = was ? M(was) : ''; $('#qvWas').hidden = !was;
      const st = $('#qvStock'); st.className = 'pp-stock ' + (left <= 0 ? 'out' : left <= 5 ? 'low' : '');
      st.textContent = left <= 0 ? (colored ? 'This colour is sold out' : 'Sold out') : left <= 5 ? `Only ${left} left` : 'In stock';
      $('#qvP').disabled = left <= 0 || qty >= left; $('#qvM').disabled = qty <= 1; $('#qvAdd').disabled = left <= 0; $('#qvBuy').disabled = left <= 0;
      if (colored) { $('#qvColName').textContent = color; wrap.querySelectorAll('.qv-th').forEach((b) => { const on = b.dataset.color === color; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); }
      const im = $('#qvImg'), want = src(A.imageOf(P, color)); if (im.getAttribute('src') !== want) im.setAttribute('src', want);
    };
    wrap.querySelectorAll('.qv-th').forEach((b) => (b.onclick = () => { color = b.dataset.color; paint(); }));
    $('#qvM').onclick = () => { qty = Math.max(1, qty - 1); paint(); };
    $('#qvP').onclick = () => { qty++; paint(); };
    $('#qvAdd').onclick = () => {
      const r = window.TWG_CART_ADD && window.TWG_CART_ADD({ id: String(P.id), color, name: P.name, price: M(A.priceOf(P, color)), image: new URL(src(A.imageOf(P, color)), location.origin).href, quantity: qty });
      if (!r) return;
      if (!r.ok) { const n = $('#qvStock'); n.className = 'pp-stock low'; n.textContent = r.have ? `Only ${r.lim} in stock — you already have ${r.have} in your cart` : `Only ${r.lim} in stock`; return; }
      close(); if (window.TWG_CART_OPEN) setTimeout(window.TWG_CART_OPEN, 200);
    };
    $('#qvBuy').onclick = () => { location.href = `/checkout?buy=${encodeURIComponent(P.id)}&qty=${qty}${color ? '&color=' + encodeURIComponent(color) : ''}`; };
    paint();
  }

  window.TWG_QV = { open, close };

})();
