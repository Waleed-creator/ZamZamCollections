/* Order slip / invoice printing — used by the admin "Orders" page and the customer's "My Orders" page.
   One click prints the order details with the store logo and a QR code that opens the website.
   The layout has no fixed paper size: it fills whatever paper is in the printer (A4, A5, 80 mm receipt roll…). */
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK');
  const PM = { cod: 'Cash on Delivery', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', bank: 'Bank Transfer' };
  const PS = { unpaid: 'Unpaid', verifying: 'Verifying', awaiting: 'Awaiting approval', paid: 'PAID', failed: 'Failed' };
  let cfgP;
  const config = () => (cfgP = cfgP || fetch('/api/config').then((r) => r.json()).catch(() => ({})));

  const css = `
    @page{size:auto;margin:14mm 8mm 8mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff;color:#111}
    body{font-family:"Helvetica Neue",Arial,Helvetica,sans-serif;font-size:10.5pt;line-height:1.4;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .slip{width:100%;max-width:190mm;margin:0 auto;padding-top:3mm}
    .head{display:flex;align-items:center;justify-content:space-between;gap:4mm;padding-bottom:3.5mm;border-bottom:.8mm solid #000}
    .id{display:flex;align-items:center;gap:3.5mm;min-width:0}
    .logo{width:25mm;flex:none}
    .logo img{display:block;width:100%;height:auto}
    .brand b{display:block;font-size:15pt;font-weight:800;letter-spacing:.14em;text-transform:uppercase;line-height:1.1}
    .brand span{display:block;font-size:8pt;color:#444;margin-top:.6mm}
    .tag{text-align:right;flex:none}
    .tag small{display:block;font-size:7.5pt;letter-spacing:.2em;text-transform:uppercase;color:#555}
    .tag b{display:block;font-size:14pt;font-weight:800;letter-spacing:.04em;margin-top:.5mm}
    .tag span{display:block;font-size:8pt;color:#444;margin-top:.5mm}
    .cols{display:flex;gap:3mm;margin:3.5mm 0 2mm}
    .box{flex:1;border:.3mm solid #000;border-radius:1.8mm;padding:2.4mm 3.2mm;min-width:0}
    .box h2{font-size:7.5pt;margin:0 0 1.2mm;letter-spacing:.16em;text-transform:uppercase;color:#444;font-weight:700}
    .box p{margin:0;font-size:10pt;overflow-wrap:anywhere}
    .box p b{font-size:11pt}
    table{width:100%;border-collapse:collapse;margin:2mm 0;font-size:10pt}
    th{text-align:left;font-size:7.5pt;text-transform:uppercase;letter-spacing:.12em;background:#111;color:#fff;padding:1.4mm 2mm;font-weight:700}
    th.r{text-align:right}
    td{padding:1.8mm 2mm;border-bottom:.2mm solid #bbb;vertical-align:top}
    td b{font-weight:700}
    .r{text-align:right;white-space:nowrap}
    .sub{display:block;font-size:8pt;color:#444;margin-top:.4mm}
    .gift{display:inline-block;margin-top:.8mm;border:.3mm solid #000;border-radius:1mm;padding:.3mm 1.6mm;font-size:8pt;font-weight:700}
    .tot{width:62%;margin-left:auto}
    .tot td{border:0;padding:.7mm 2mm}
    .grand td{border-top:.5mm solid #000;padding-top:1.8mm;font-size:13pt;font-weight:800}
    .pay{border:.6mm solid #000;border-radius:2mm;padding:2.6mm 3mm;margin:3mm 0;text-align:center}
    .pay b{display:block;font-size:16pt;font-weight:800;letter-spacing:.02em}
    .pay span{font-size:8.5pt;color:#333}
    .pay.paid{border-style:dashed}
    .foot{display:flex;align-items:center;gap:4mm;margin-top:4mm;padding-top:3.5mm;border-top:.8mm solid #000;page-break-inside:avoid}
    .qr{width:27mm;height:27mm;flex:none;border:.3mm solid #000;padding:1mm;border-radius:1.5mm}
    .qr img{width:100%;height:100%;display:block}
    .foot p{margin:0 0 1mm;font-size:9pt}
    .foot .url{font-weight:800;font-size:11pt;letter-spacing:.02em;overflow-wrap:anywhere}
    .thanks{text-align:center;font-size:9.5pt;font-weight:700;margin-top:3.5mm;letter-spacing:.04em}
    .thanks small{display:block;font-weight:400;font-size:8pt;color:#444;margin-top:.6mm;letter-spacing:0}
    @media (orientation:landscape){.slip{padding-top:3mm}.head{padding-bottom:2.2mm}.logo{width:20mm}.cols{margin:2.2mm 0 1mm}.box{padding:1.8mm 3mm}td{padding:1.1mm 2mm}.tot td{padding:.3mm 2mm}.grand td{padding-top:1mm}.pay{margin:2mm 0;padding:1.6mm 3mm}.foot{margin-top:2mm;padding-top:2mm}.qr{width:21mm;height:21mm}.thanks{margin-top:2mm}}
    @media (max-width:110mm){body{font-size:9.5pt}.logo{width:19mm}.brand b{font-size:11pt}.head{flex-wrap:wrap}.tag{text-align:left}.cols{flex-direction:column;gap:2mm}.qr{width:24mm;height:24mm}.tot{width:100%}}`;

  function html(o, c, origin) {
    const site = (origin || location.origin).replace(/\/$/, ''), host = site.replace(/^https?:\/\//, '');
    const date = new Date(o.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const cod = o.paymentMethod === 'cod' && o.paymentStatus !== 'paid';
    const t = o.tracking && o.tracking.number ? o.tracking : null;
    const name = 'ZamZam Collections';
    return `<!doctype html><html><head><meta charset="utf-8"><title>Order ${esc(o.number)}</title><style>${css}</style></head><body><div class="slip">
      <div class="head"><div class="id"><div class="logo"><img src="${esc(site)}/img/brand/logo-print.png" alt=""></div><div class="brand"><b>${esc(name)}</b><span>${esc(host)}</span><span>${esc([c.phone, c.email].filter(Boolean).join('  ·  '))}</span></div></div>
        <div class="tag"><small>Order slip</small><b>${esc(o.number)}</b><span>${esc(date)}</span></div></div>
      <div class="cols"><div class="box"><h2>Deliver to</h2><p><b>${esc(o.customer.name)}</b><br>${esc(o.customer.phone)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}</p></div>
        <div class="box"><h2>Order info</h2><p>Payment: <b>${esc(PM[o.paymentMethod] || o.paymentMethod)}</b><br>Status: <b>${esc(PS[o.paymentStatus] || o.paymentStatus)}</b>${t ? `<br>${esc(t.courier || 'Courier')}: <b>${esc(t.number)}</b>` : ''}</p></div></div>
      <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Amount</th></tr></thead><tbody>
      ${o.items.map((i) => `<tr><td><b>${esc(i.name)}</b>${i.color ? `<span class="sub">Colour: ${esc(i.color)}</span>` : ''}<span class="sub">${rs(i.price)} each</span>${i.gift ? `<span class="gift">+ FREE GIFT: ${esc(i.gift)}</span>` : ''}</td><td class="r">${i.qty}</td><td class="r"><b>${rs(i.price * i.qty)}</b></td></tr>`).join('')}
      </tbody></table>
      <table class="tot"><tr><td>Subtotal</td><td class="r">${rs(o.subtotal)}</td></tr>
      ${o.discount ? `<tr><td>Discount${o.couponCode ? ' (' + esc(o.couponCode) + ')' : ''}</td><td class="r">- ${rs(o.discount)}</td></tr>` : ''}
      <tr><td>Delivery</td><td class="r">${o.shipping ? rs(o.shipping) : 'Free'}</td></tr>
      <tr class="grand"><td>TOTAL</td><td class="r">${rs(o.total)}</td></tr></table>
      <div class="pay${cod ? '' : ' paid'}">${cod ? `<b>COLLECT ${rs(o.total)}</b><span>Cash on Delivery — please collect this amount from the customer</span>` : `<b>${esc(PS[o.paymentStatus] || o.paymentStatus)}</b><span>${esc(PM[o.paymentMethod] || o.paymentMethod)}${o.paymentRef ? ' · Ref ' + esc(o.paymentRef) : ''}</span>`}</div>
      <div class="foot"><div class="qr"><img id="qrImg" src="${esc(site)}/qr.svg" alt="QR code"></div>
        <div><p class="url">${esc(host)}</p><p>Scan the QR code with your phone camera to visit our website.</p><p>${esc(c.hours || 'Open 24/7')}${c.whatsapp ? ' · WhatsApp ' + esc(c.phone || c.whatsapp) : ''}</p></div></div>
      <p class="thanks">Thank you for shopping with ${esc(name)}!${c.whatsapp ? '<small>Questions about your order? Message us on WhatsApp any time.</small>' : ''}</p></div></body></html>`;
  }

  async function print(order) {
    const c = await config();
    const f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    const d = f.contentWindow.document;
    d.open(); d.write(html(order, c)); d.close();
    let done = false;
    const go = () => { if (done) return; done = true; try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 60000); } };
    const wait = [...d.images].filter((i) => !i.complete); let left = wait.length;   // wait for the logo and the QR code so they are on the paper
    wait.forEach((i) => { i.onload = i.onerror = () => { if (!--left) setTimeout(go, 50); }; });
    setTimeout(go, left ? 3000 : 50);
  }
  window.TWG_INVOICE = { print, html };
})();
