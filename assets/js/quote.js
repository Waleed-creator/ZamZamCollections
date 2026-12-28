/* Request a Quote: customers outside Pakistan and bulk buyers. Texts come from Admin -> Quotes, product suggestions from the shop. */
(async function () {
  const A = window.TWG_API, E = A.esc, $ = (s) => document.querySelector(s), box = $('#rqItems');
  const line = (name = '', qty = '', details = '') => {
    const d = document.createElement('div'); d.className = 'rq-item';
    d.innerHTML = `<div class="ck-f"><label>Product<input class="rq-n" list="rqProducts" maxlength="100" placeholder="e.g. Leather jacket" value="${E(name)}"></label></div>
      <div class="ck-f"><label>Quantity<input class="rq-q" type="number" inputmode="numeric" min="1" max="1000000" value="${E(qty)}"></label></div>
      <div class="ck-f"><label>Size, colour, leather<input class="rq-d" maxlength="200" placeholder="Optional" value="${E(details)}"></label></div>
      <button type="button" class="rq-x" aria-label="Remove this product">&times;</button>`;
    box.append(d); one();
  };
  const one = () => box.classList.toggle('one', box.children.length === 1);          // the only line cannot be removed
  $('#rqAdd').onclick = () => { if (box.children.length < 50) { line(); box.lastElementChild.querySelector('input').focus(); } };
  box.addEventListener('click', (e) => { if (e.target.closest('.rq-x')) { e.target.closest('.rq-item').remove(); one(); } });

  // country names from the browser itself (ISO codes)
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    $('#rqCountries').innerHTML = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
      .split(' ').map((c) => names.of(c)).sort((a, b) => a.localeCompare(b)).map((n) => `<option value="${E(n)}">`).join('');
  } catch { /* the country can still be typed */ }
  try { const u = JSON.parse(localStorage.getItem('userData') || 'null') || {}; $('#rqName').value = u.name || ''; $('#rqEmail').value = u.email || ''; $('#rqPhone').value = u.phone || ''; $('#rqCity').value = u.city || ''; $('#rqCountry').value = u.country || ''; } catch { /* optional */ }

  // products picked before coming here: ?cart=1 (from checkout) or ?product=ID&qty=2&color=Black (from a product page)
  const qs = new URLSearchParams(location.search);
  if (qs.get('cart')) window.TWG_SHOP.cart().slice(0, 50).forEach((i) => line(i.name, i.quantity, i.color || ''));
  if (!box.children.length) line((qs.get('item') || '').slice(0, 100), '', '');
  Promise.all([A.categories().catch(() => ({ categories: [] })), A.products().catch(() => ({ products: [] }))]).then(([{ categories }, { products }]) => {
    if (!box.isConnected) return;
    $('#rqProducts').innerHTML = [...new Set([...categories, ...products].map((item) => item.name))].map((n) => `<option value="${E(n)}">`).join('');
    const p = products.find((x) => String(x.id) === qs.get('product')), first = box.querySelector('.rq-n');
    if (p && !first.value) { first.value = p.name; box.querySelector('.rq-q').value = qs.get('qty') || 1; box.querySelector('.rq-d').value = qs.get('color') || ''; }
  });
  let cfg = {};
  A.config().then((data) => {
    cfg = data;
    if (cfg.quote && $('#rqTitle')) { $('#rqTitle').textContent = cfg.quote.title; $('#rqIntro').textContent = cfg.quote.intro; }
  }).catch(() => {});

  $('#rqForm').onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#rqGo'), err = $('#rqErr'), label = go.textContent; err.textContent = '';
    const items = [...box.children].map((d) => ({ name: d.querySelector('.rq-n').value, qty: d.querySelector('.rq-q').value, details: d.querySelector('.rq-d').value })).filter((i) => i.name.trim());
    if (items.some((i) => !(Number(i.qty) >= 1))) { err.textContent = 'Please enter the quantity of each product'; return; }
    go.disabled = true; go.textContent = 'Sending…';
    try {
      const { number } = await A.request('/quotes', { method: 'POST', body: { items, message: $('#rqMsg').value, customer: { name: $('#rqName').value, company: $('#rqCompany').value, country: $('#rqCountry').value, city: $('#rqCity').value, phone: $('#rqPhone').value, email: $('#rqEmail').value } } });
      const text = encodeURIComponent('Hello, my quote request number is ' + number + '.');
      $('#rqRoot').innerHTML = `<div class="co-card co-center"><div class="ck-done"><div class="ck-tick"><i class="fas fa-check"></i></div><h3>Request sent</h3>
        <p>Your request number is <b class="allow-copy" style="white-space:nowrap">${E(number)}</b></p><p>${E(cfg.quote ? cfg.quote.note : '')}</p>
        ${cfg.whatsapp ? `<p class="ck-small">Do you have a photo or a design? Send it on WhatsApp.</p><a class="btn btn-primary" target="_blank" rel="noopener" href="https://wa.me/${E(cfg.whatsapp)}?text=${text}"><i class="fab fa-whatsapp"></i> Open WhatsApp</a>` : ''}</div></div>`;
      window.scrollTo({ top: 0 });
    } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = label; }
  };
})();
