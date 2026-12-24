/* My Orders page */
(async function () {
  const A = window.TWG_API, E = A.esc, M = A.money, root = document.getElementById('orRoot');
  if (!A.token()) {
    root.innerHTML = `<div class="co-card co-center empty-state"><i class="fas fa-user-lock"></i><h3>Please sign in</h3><p>Sign in to see your orders.</p><a class="btn btn-primary" href="/#account">Sign in</a></div>`;
    return;
  }
  const PM = { cod: 'Cash on Delivery', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', bank: 'Bank Transfer' };
  const PS = { unpaid: 'Unpaid', verifying: 'Verifying payment', awaiting: 'Waiting for approval', paid: 'Paid', failed: 'Payment problem — contact us' };
  const STEPS = [['pending', 'Order placed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
  const img = (p) => (/^https?:/.test(p) ? p : '/' + encodeURI(p));
  let orders;
  try { orders = (await A.myOrders()).orders; } catch (e) { root.innerHTML = `<p class="empty-note">${E(e.message)}</p>`; return; }
  root.innerHTML = `<h1 class="pg-title">My Orders <small>${orders.length} order${orders.length === 1 ? '' : 's'}</small></h1>` + (orders.length ? orders.map((o) => {
    const at = STEPS.findIndex((s) => s[0] === o.status);
    return `<article class="mo">
      <header><div><b>${E(o.number)}</b><small>${new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div><span class="mo-pill ${o.status}">${o.status}</span></header>
      ${o.status === 'cancelled' ? '<div class="tl-cancel"><i class="fas fa-times-circle"></i> This order was cancelled</div>' : `<ol class="tl">${STEPS.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i></i><span>${s[1]}</span></li>`).join('')}</ol>`}
      ${o.items.map((i) => `<div class="mo-item"><img src="${E(img(i.image))}" alt=""><span>${E(i.name)}${i.color ? ` <em class="mo-col">(${E(i.color)})</em>` : ''} × ${i.qty}${i.gift ? `<small class="mo-gift"><i class="fas fa-gift"></i> Free ${E(i.gift)}</small>` : ''}</span><b>${M(i.price * i.qty)}</b></div>`).join('')}
      ${o.tracking && o.tracking.number ? `<div class="mo-track"><i class="fas fa-shipping-fast"></i><div><b>Tracking</b><span>${E(o.tracking.courier || 'Courier')}: <strong>${E(o.tracking.number)}</strong></span></div>${o.tracking.url ? `<a class="btn btn-outline" href="${E(o.tracking.url)}" target="_blank" rel="noopener">Track parcel</a>` : ''}</div>` : ''}
      <div class="mo-meta"><div><small>Deliver to</small>${E(o.customer.name)}<br>${E(o.customer.address)}, ${E(o.customer.city)}</div>
        <div><small>Payment</small>${PM[o.paymentMethod]}<br>${o.paymentMethod === 'cod' && o.paymentStatus === 'unpaid' ? 'Pay on delivery' : PS[o.paymentStatus]}</div></div>
      <footer class="mo-foot"><span>${o.discount ? 'Coupon ' + E(o.couponCode) + ' (− ' + M(o.discount) + ') · ' : ''}Delivery ${o.shipping ? M(o.shipping) : 'Free'}</span><b>Total ${M(o.total)}</b></footer>
      <div class="mo-actions"><button type="button" class="btn btn-outline" data-print="${E(o.id)}"><i class="fas fa-print"></i> Print order</button><a class="btn btn-outline" href="/track?order=${encodeURIComponent(o.number)}"><i class="fas fa-map-marker-alt"></i> Track</a></div></article>`;
  }).join('') : `<div class="co-card co-center empty-state"><i class="fas fa-shopping-bag"></i><h3>No orders yet</h3><p>When you place an order it will show up here.</p><a class="btn btn-primary" href="/">Start shopping</a></div>`);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-print]'); if (!b) return;
    const o = orders.find((x) => x.id === b.dataset.print); if (o) window.TWG_INVOICE.print(o);
  });
})();
