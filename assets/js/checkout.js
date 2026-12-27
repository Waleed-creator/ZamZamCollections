/* Checkout page: delivery details, coupon, Pakistan payment methods (COD, JazzCash direct/manual, Easypaisa, Bank) */
(function () {
  const A = window.TWG_API, S = window.TWG_SHOP, E = A.esc, M = A.money, root = document.getElementById('coRoot');
  const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Sargodha', 'Bahawalpur', 'Sukkur', 'Abbottabad', 'Gujrat', 'Jhelum', 'Sahiwal', 'Mardan', 'Mirpur'];
  const qs = new URLSearchParams(location.search), buyId = qs.get('buy'), buyQty = Math.max(1, parseInt(qs.get('qty'), 10) || 1), buyColor = qs.get('color') || '', fromCart = !buyId;
  const src = (p) => (/^(https?:|\/)/.test(p) ? encodeURI(p) : '/' + encodeURI(p));
  let cfg, byId = {}, lines = [], coupon = null, user = {};

  const panel = (html) => { root.innerHTML = `<div class="co-card co-center">${html}</div>`; window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const unit = (l) => A.priceOf(l.p, l.color), room = (l) => A.stockOf(l.p, l.color);
  const subtotal = () => lines.reduce((t, l) => t + unit(l) * l.qty, 0);
  const calc = () => { const sub = subtotal(), disc = coupon ? Math.min(coupon.discount, sub) : 0, after = sub - disc, ship = cfg.freeShippingOver > 0 && after >= cfg.freeShippingOver ? 0 : cfg.shippingFee; return { sub, disc, after, ship, total: after + ship }; };

  function buildLines() {
    const ok = (l) => l.p && room(l) > 0 && (!A.hasColors(l.p) || A.variant(l.p, l.color));
    const fit = (l) => ({ ...l, qty: Math.max(1, Math.min(l.qty || 1, room(l))) });
    if (!fromCart) {
      const p = byId[buyId];
      if (p && A.hasColors(p) && !A.variant(p, buyColor)) { location.replace('/product/' + encodeURIComponent(buyId)); return []; }     // colour not chosen yet
      const l = { p, color: p && A.hasColors(p) ? buyColor : '', qty: buyQty };
      return ok(l) ? [fit(l)] : [];
    }
    return S.cart().map((it) => ({ p: byId[String(it.id)], color: it.color || '', qty: it.quantity })).filter(ok).map(fit);
  }
  const syncCart = () => {
    if (!fromCart) return;
    S.saveCart(lines.map((l) => ({ id: String(l.p.id), color: l.color, name: l.p.name, price: M(unit(l)), image: new URL(src(A.imageOf(l.p, l.color)), location.origin).href, quantity: l.qty }))); S.refreshCounts();
  };

  async function init() {
    root.innerHTML = '<p class="empty-note">Loading…</p>';
    try {
      const [c, pr] = await Promise.all([A.config(), A.request('/products')]);
      cfg = c; byId = Object.fromEntries(pr.products.map((p) => [String(p.id), p]));
    } catch (e) { return panel(`<p class="empty-note">${E(e.message)}</p>`); }
    user = JSON.parse(localStorage.getItem('userData') || 'null') || {};
    if (A.token() && !user.email) { try { user = (await A.me()).user; } catch { /* not signed in */ } }
    lines = buildLines(); coupon = null; syncCart();
    if (!lines.length) return panel(`<div class="empty-state"><i class="fas fa-shopping-cart"></i><h3>Nothing to check out</h3><p>${fromCart ? 'Your cart is empty.' : 'This item is not available right now.'}</p><a class="btn btn-primary" href="/">Browse the collection</a></div>`);
    if (!cfg.payments.length) return panel('<p class="empty-note">Checkout is not available right now. Please contact us.</p>');
    draw();
  }

  function draw() {
    root.innerHTML = `<h1 class="pg-title">Checkout</h1><div class="co-grid">
      <form id="ckForm" class="co-card" novalidate>
        <p class="rq-link" style="margin-top:0">We deliver online orders inside Pakistan. Ordering from another country? <a id="ckQuote" href="/request-quote">Request a quote</a></p>
        <h4>Delivery details</h4>
        <div class="ck-row"><div class="ck-f"><label for="ck-name">Full name</label><input id="ck-name" autocomplete="name" required value="${E(user.name || '')}"></div>
          <div class="ck-f"><label for="ck-phone">Mobile number</label><input id="ck-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="03XX XXXXXXX" required value="${E(user.phone || '')}"></div></div>
        <div class="ck-f"><label for="ck-email">Email</label><input id="ck-email" type="email" autocomplete="email" required value="${E(user.email || '')}"></div>
        <div class="ck-row"><div class="ck-f"><label for="ck-city">City</label><input id="ck-city" list="ckCities" autocomplete="address-level2" required value="${E(user.city || '')}"><datalist id="ckCities">${CITIES.map((c) => `<option value="${c}">`).join('')}</datalist></div>
          <div class="ck-f" style="flex:2"><label for="ck-address">Full address</label><input id="ck-address" autocomplete="street-address" placeholder="House no, street, area" required value="${E(user.street || '')}"></div></div>
        <h4>Payment method</h4>
        <div class="ck-pay">${cfg.payments.map((p, i) => `<label class="ck-pm"><input type="radio" name="pm" value="${p.id}" ${i === 0 ? 'checked' : ''}><span><i class="fas ${p.icon}"></i>${E(p.label)}</span></label>`).join('')}</div>
        <div class="ck-payinfo" id="ckPayInfo"></div>
        <div class="ck-err" id="ckErr" role="alert"></div>
        <button class="ck-submit" id="ckGo">Place order</button>
        <p class="ck-safe"><i class="fas fa-lock"></i> We never ask for card numbers or PINs.</p>
      </form>
      <aside class="co-card co-sum"><h3>Order summary</h3><div id="coLines"></div>
        <div class="ck-coupon"><input id="ckCoupon" placeholder="Coupon code" autocomplete="off" aria-label="Coupon code"><button type="button" id="ckApply">Apply</button></div>
        <div class="ck-cmsg" id="ckCmsg"></div><div id="ckTotals"></div></aside></div>`;
    const $ = (s) => root.querySelector(s);

    const drawLines = () => {
      $('#coLines').innerHTML = lines.map((l, i) => `<div class="co-line"><img src="${E(src(A.imageOf(l.p, l.color)))}" alt=""><div class="co-info"><b>${E(l.p.name)}</b>${l.color ? `<span class="co-color">Colour: ${E(l.color)}</span>` : ''}<span>${M(unit(l))}</span>${l.p.gift ? `<span class="co-gift"><i class="fas fa-gift"></i> Free ${E(l.p.gift)}</span>` : ''}
        <div class="co-qty"><button type="button" data-q="${i}:-1" aria-label="Less">−</button><span>${l.qty}</span><button type="button" data-q="${i}:1" aria-label="More" ${l.qty >= room(l) ? 'disabled' : ''}>+</button>${fromCart ? `<button type="button" class="co-rm" data-rm="${i}">Remove</button>` : ''}</div></div><b>${M(unit(l) * l.qty)}</b></div>`).join('');
    };
    const drawTotals = () => {
      const selected = lines[0];
      const params = new URLSearchParams(fromCart ? { cart: '1' } : {
        product: selected.p.id, qty: selected.qty, color: selected.color
      });
      $('#ckQuote').href = '/request-quote?' + params;
      const t = calc();
      $('#ckTotals').innerHTML = `<div class="ck-line"><span>Subtotal</span><span>${M(t.sub)}</span></div>
        ${t.disc ? `<div class="ck-line ck-disc"><span>Coupon ${E(coupon.code)}</span><span>− ${M(t.disc)}</span></div>` : ''}
        <div class="ck-line"><span>Delivery</span><span>${t.ship ? M(t.ship) : '<b class="ck-free">Free</b>'}</span></div>
        ${t.ship && cfg.freeShippingOver ? `<div class="ck-hint">Add ${M(cfg.freeShippingOver - t.after)} more for free delivery</div>` : ''}
        <div class="ck-line ck-total"><b>Total</b><b>${M(t.total)}</b></div>`;
      $('#ckGo').textContent = `Place order · ${M(t.total)}`;
      drawPay();
    };
    const method = () => cfg.payments.find((p) => p.id === root.querySelector('input[name="pm"]:checked').value);
    function drawPay() {
      const p = method(), t = calc(), box = $('#ckPayInfo');
      if (p.mode === 'direct') {
        const keepW = $('#ckWallet') ? $('#ckWallet').value : '', keepC = $('#ckCnic') ? $('#ckCnic').value : '';
        box.innerHTML = `${p.test ? '<div class="ck-test">TEST MODE — no real money is charged</div>' : ''}<p>${E(p.note)}</p>
          <div class="ck-row"><div class="ck-f"><label for="ckWallet">${E(p.label)} mobile number</label><input id="ckWallet" type="tel" inputmode="tel" autocomplete="off" placeholder="03XX XXXXXXX" value="${E(keepW)}"></div>
          <div class="ck-f"><label for="ckCnic">CNIC — last 6 digits</label><input id="ckCnic" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="123456" value="${E(keepC)}"></div></div>
          <p class="ck-amt">Amount to be charged: <b>${M(t.total)}</b></p>`;
        return;
      }
      if (!p.needsRef) { box.innerHTML = `<p>${E(p.note)}</p>`; return; }
      const keep = $('#ckRef') ? $('#ckRef').value : '';
      box.innerHTML = `<p>${E(p.note)}</p>
        <div class="ck-acc"><div><small>${p.id === 'bank' ? 'Bank details' : 'Account number'}</small><b>${E(p.account)}</b>${p.title ? `<small>Account title: ${E(p.title)}</small>` : ''}</div><button type="button" class="ck-copy" data-copy="${E(p.account)}">Copy</button></div>
        <p class="ck-amt">Amount to send: <b>${M(t.total)}</b></p>
        <div class="ck-f"><label for="ckRef">Transaction ID / reference no.</label><input id="ckRef" autocomplete="off" placeholder="e.g. 12345678901" value="${E(keep)}"></div>`;
    }
    const refresh = () => { if (!lines.length) return init(); drawLines(); drawTotals(); };

    root.addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]'), cp = e.target.closest('.ck-copy');
      if (q) { const [i, d] = q.dataset.q.split(':').map(Number), l = lines[i]; l.qty = Math.max(1, Math.min(l.qty + d, room(l))); syncCart(); coupon = null; $('#ckCmsg').textContent = ''; refresh(); }
      if (rm) { lines.splice(Number(rm.dataset.rm), 1); syncCart(); coupon = null; refresh(); }
      if (cp) navigator.clipboard?.writeText(cp.dataset.copy).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => (cp.textContent = 'Copy'), 1500); });
    });
    root.querySelectorAll('input[name="pm"]').forEach((r) => r.addEventListener('change', drawPay));
    root.addEventListener('input', () => { const er = $('#ckErr'); if (er) er.textContent = ''; });
    $('#ckApply').onclick = async () => {
      const code = $('#ckCoupon').value.trim(), msg = $('#ckCmsg');
      if (!code) { coupon = null; msg.textContent = ''; return drawTotals(); }
      try { coupon = await A.request('/coupons/validate', { method: 'POST', body: { code, subtotal: subtotal() } }); msg.className = 'ck-cmsg ok'; msg.textContent = `Coupon applied: ${coupon.label}`; }
      catch (e) { coupon = null; msg.className = 'ck-cmsg bad'; msg.textContent = e.message; }
      drawTotals();
    };
    $('#ckForm').onsubmit = async (e) => {
      e.preventDefault();
      const go = $('#ckGo'), err = $('#ckErr'), p = method(), label = go.textContent; err.textContent = '';
      go.disabled = true; go.textContent = 'Placing order…';
      try {
        const direct = p.mode === 'direct';
        const { order, payment } = await A.placeOrder({
          customer: { name: $('#ck-name').value, email: $('#ck-email').value, phone: $('#ck-phone').value, city: $('#ck-city').value, address: $('#ck-address').value },
          items: lines.map((l) => ({ productId: l.p.id, qty: l.qty, color: l.color })),
          paymentMethod: p.id, paymentRef: $('#ckRef') ? $('#ckRef').value : '', couponCode: coupon ? coupon.code : '',
          payer: direct ? { mobile: $('#ckWallet').value || $('#ck-phone').value, cnic: $('#ckCnic').value } : undefined,
        });
        if (direct && payment && payment.state === 'pending') return waitView(order, payment.token, p, $('#ckWallet').value || $('#ck-phone').value);
        finish(order, p);
      } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = label; err.scrollIntoView({ block: 'nearest' }); }
    };
    refresh();
  }

  function finish(order, p) {
    if (fromCart) { S.saveCart([]); S.refreshCounts(); }
    panel(`<div class="ck-done"><div class="ck-tick"><i class="fas fa-check"></i></div><h3>Order placed!</h3>
      <p>Your order number is <b>${E(order.number)}</b></p>
      <p>${p.mode === 'direct' ? `Your ${E(p.label)} payment of ${M(order.total)} was received. Your order is confirmed.` : p.needsRef ? `We will verify your ${E(p.label)} payment and confirm your order shortly.` : 'Please keep ' + M(order.total) + ' ready — you pay the courier when the parcel arrives.'}</p>
      <p class="ck-small">A confirmation has been sent to ${E(order.customer.email)}.</p>
      <div class="ck-actions"><a class="ck-submit" href="/" style="display:block;text-align:center">Continue shopping</a>${A.token() ? '<a class="ck-ghost" href="/orders" style="display:block;text-align:center">View my orders</a>' : ''}</div></div>`);
  }
  function waitView(order, token, p, wallet) {
    const w = String(wallet).replace(/\D/g, ''), shown = w.length >= 4 ? '••••••• ' + w.slice(-4) : '';
    panel(`<div class="ck-wait"><div class="ck-spin"></div><h3>Waiting for JazzCash confirmation</h3>
      <p>Order <b>${E(order.number)}</b> · Payment of <b>${M(order.total)}</b> from your ${E(p.label)} account <b>${E(shown)}</b>.</p>
      <p>If a prompt appears on your phone, approve it there. You can <a href="/track">track this order</a> with your order number.</p><p class="ck-small" id="ckWaitMsg">Waiting for your approval…</p></div>`);
    let secs = 0;
    const tick = async () => {
      secs += 3;
      try {
        const r = await A.request(`/orders/${order.id}/pay-status?token=${token}`);
        if (r.state === 'paid') return finish(order, p);
        if (r.state === 'failed') return failView(r.message);
      } catch { /* keep trying */ }
      if (secs >= 180) { const mm = document.getElementById('ckWaitMsg'); if (mm) mm.textContent = 'Still waiting. If you approved the payment, your order will be confirmed automatically and we will email you.'; return; }
      setTimeout(tick, 3000);
    };
    setTimeout(tick, 3000);
  }
  function failView(msg) {
    panel(`<div class="ck-done"><div class="ck-tick ck-bad"><i class="fas fa-times"></i></div><h3>Payment not completed</h3><p>${E(msg || 'The payment was not approved.')}</p><p class="ck-small">You have not been charged for this order. Please try again.</p>
      <div class="ck-actions"><button class="ck-submit" id="ckRetry">Try again</button></div></div>`);
    document.getElementById('ckRetry').onclick = init;
  }
  init();
})();
