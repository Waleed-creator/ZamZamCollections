/* Public order tracking: order number + phone number */
(function () {
  const A = window.TWG_API, E = A.esc, M = A.money, $ = (s) => document.querySelector(s);
  const STEPS = [['pending', 'Order placed', 'fa-receipt'], ['processing', 'Processing', 'fa-box-open'], ['shipped', 'Shipped', 'fa-shipping-fast'], ['delivered', 'Delivered', 'fa-check-circle']];
  const img = (p) => (/^https?:/.test(p) ? p : '/' + encodeURI(p));
  const fmt = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const qs = new URLSearchParams(location.search);
  if (qs.get('order')) $('#trNum').value = qs.get('order');
  try { const u = JSON.parse(localStorage.getItem('userData') || 'null'); if (u && u.phone) $('#trPhone').value = u.phone; } catch { /* optional */ }

  function show(o) {
    const at = STEPS.findIndex((s) => s[0] === o.status), when = Object.fromEntries((o.history || []).map((h) => [h.status, h.at]));
    $('#trResult').innerHTML = `<article class="mo tr-res">
      <header><div><b>${E(o.number)}</b><small>Placed ${new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${E(o.city)}</small></div><span class="mo-pill ${o.status}">${o.status}</span></header>
      ${o.status === 'cancelled' ? '<div class="tl-cancel"><i class="fas fa-times-circle"></i> This order was cancelled</div>'
        : `<ol class="tl">${STEPS.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i></i><span>${s[1]}${when[s[0]] ? `<small>${fmt(when[s[0]])}</small>` : ''}</span></li>`).join('')}</ol>`}
      ${o.tracking && o.tracking.number ? `<div class="mo-track"><i class="fas fa-shipping-fast"></i><div><b>Parcel tracking</b><span>${E(o.tracking.courier || 'Courier')}: <strong>${E(o.tracking.number)}</strong></span></div>${o.tracking.url ? `<a class="btn btn-outline" href="${E(o.tracking.url)}" target="_blank" rel="noopener">Track parcel</a>` : ''}</div>`
        : o.status === 'shipped' || o.status === 'processing' ? '<p class="tr-note">Tracking number will appear here as soon as your parcel is handed to the courier.</p>' : ''}
      ${o.items.map((i) => `<div class="mo-item"><img src="${E(img(i.image))}" alt=""><span>${E(i.name)}${i.color ? ` <em class="mo-col">(${E(i.color)})</em>` : ''} × ${i.qty}${i.gift ? `<small class="mo-gift"><i class="fas fa-gift"></i> Free ${E(i.gift)}</small>` : ''}</span></div>`).join('')}
      <footer class="mo-foot"><span>${o.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid online'}</span><b>Total ${M(o.total)}</b></footer></article>`;
  }
  $('#trForm').onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#trGo'), err = $('#trErr'), label = go.textContent; err.textContent = ''; $('#trResult').innerHTML = '';
    go.disabled = true; go.textContent = 'Searching…';
    try { show((await A.request(`/track?number=${encodeURIComponent($('#trNum').value.trim())}&phone=${encodeURIComponent($('#trPhone').value.trim())}`)).order); }
    catch (x) { err.textContent = x.message; }
    go.disabled = false; go.textContent = label;
  };
})();
