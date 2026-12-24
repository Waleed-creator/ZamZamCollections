/* Same footer on every page (one source). Includes the subscribe form and the "Owned by" owner card. */
(function () {
  var HTML = "    <footer class=\"site-footer\">\n      <div class=\"sf-grid\">\n        <div>\n          <div class=\"sf-brand\"><img src=\"/img/brand/logo-dark.webp\" alt=\"ZamZam Collections\" width=\"800\" height=\"519\" loading=\"lazy\" /></div>\n          <p>\n            Premium watches for men, women and couples, delivered across Pakistan.\n          </p>\n          <p class=\"sf-follow\" hidden>Follow us for more info &amp; latest offers</p>\n          <div class=\"sf-social\">\n            <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"Facebook\"><i class=\"fab fa-facebook-f\"></i></a>\n            <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"Instagram\"><i class=\"fab fa-instagram\"></i></a>\n            <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"TikTok\"><i class=\"fab fa-tiktok\"></i></a>\n            <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"WhatsApp\"><i class=\"fab fa-whatsapp\"></i></a>\n          </div>\n        </div>\n        <div id=\"sfShop\"><h4>Shop</h4><a href=\"/#catalog\">View all products</a></div>\n        <div>\n          <h4>Help</h4>\n          <a href=\"/policies#shipping\">Shipping &amp; Returns</a\n          ><a href=\"/policies#payments\">Payment Methods</a\n          ><a href=\"/policies#privacy\">Privacy Policy</a\n          ><a href=\"/policies#terms\">Terms of Service</a\n          ><a href=\"/#contact\">Contact Us</a><a href=\"/track\">Track Order</a><a href=\"/manufacturing\">Manufacturing</a><a href=\"/request-quote\">Request Quote</a><a href=\"/#account\">My Account</a><a href=\"/wishlist\">Wishlist</a>\n        </div>\n        <div>\n          <h4>We accept</h4>\n          <div class=\"sf-pay\">\n            <span>Cash on Delivery</span><span>JazzCash</span\n            ><span>Easypaisa</span><span>Bank Transfer</span>\n          </div>\n        </div>\n      </div>\n      <form class=\"sf-sub\" id=\"sfSub\" novalidate>\n        <div class=\"sf-sub-text\"><h4>Stay in the loop</h4><p>Subscribe for new arrivals &amp; offers</p></div>\n        <div class=\"sf-sub-row\"><input type=\"email\" id=\"sfSubEmail\" placeholder=\"Your email address\" autocomplete=\"email\" aria-label=\"Email address\" required /><button type=\"submit\">Subscribe</button></div>\n        <div class=\"sf-sub-msg\" id=\"sfSubMsg\" role=\"status\"></div>\n      </form>\n      <div class=\"sf-bottom\"><p>&copy; 2026 ZamZam Collections.<span class=\"sf-owner\" hidden> Owned by <button type=\"button\" class=\"developer-name\"><em></em></button></span></p></div>\n    </footer>\n<div class=\"developer-modal\" role=\"dialog\" aria-modal=\"true\" aria-label=\"About the owner\">\n      <div class=\"developer-modal-content owner-card oc2\">\n        <button class=\"close-developer-modal\" aria-label=\"Close\">&times;</button>\n        <div class=\"oc-photo\">\n          <img src=\"/img/brand/favicon-512.png\" alt=\"ZamZam Collections\" class=\"developer-photo\" />\n          <div class=\"oc-cap\"><b></b><span>Founder</span></div>\n        </div>\n        <div class=\"oc-body\">\n          <span class=\"oc-eyebrow\">Owned by</span>\n          <h2 class=\"oc-name\"><span></span><i class=\"fas fa-check-circle oc-tick\" aria-label=\"Verified\"></i></h2>\n          <p class=\"owner-sub\">Founder &amp; Owner &middot; ZamZam Collections &middot; Pakistan</p>\n          <span class=\"oc-reply\">Usually replies within 24 hours</span>\n          <p class=\"owner-quote\">&ldquo;We started ZamZam Collections to bring stylish, reliable watches to every home in Pakistan &mdash; at honest prices, with service you can trust.&rdquo;</p>\n          <div class=\"oc-stats\"><div><b>24/7</b><span>Support</span></div><div><b>COD</b><span>Payment</span></div><div><b>All PK</b><span>Delivery</span></div></div>\n          <div class=\"oc-points\">\n            <div><i class=\"fas fa-gem\"></i><p><b>Quality first</b><span>Every watch is checked before it ships.</span></p></div>\n            <div><i class=\"fas fa-truck\"></i><p><b>All Pakistan</b><span>Delivery to your door, Cash on Delivery available.</span></p></div>\n            <div><i class=\"fas fa-headset\"></i><p><b>Real support</b><span>Talk to us directly on WhatsApp or phone, 24/7.</span></p></div>\n          </div>\n          <a class=\"btn btn-primary oc-wa\" hidden target=\"_blank\" rel=\"noopener\"><i class=\"fab fa-whatsapp\"></i> Chat on WhatsApp</a>\n          <div class=\"oc-two\">\n            <a class=\"btn btn-primary oc-call\" hidden><i class=\"fas fa-phone\"></i> Call us</a>\n            <a class=\"btn btn-primary oc-mail\" hidden><i class=\"fas fa-envelope\"></i> Send email</a>\n          </div>\n          <div class=\"oc-follow\" hidden>\n            <div><b>Follow us</b><small>For new arrivals &amp; latest offers</small></div>\n            <div class=\"owner-social\">\n              <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"Facebook\"><i class=\"fab fa-facebook-f\"></i></a>\n              <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"Instagram\"><i class=\"fab fa-instagram\"></i></a>\n              <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"TikTok\"><i class=\"fab fa-tiktok\"></i></a>\n              <a hidden target=\"_blank\" rel=\"noopener\" aria-label=\"WhatsApp\"><i class=\"fab fa-whatsapp\"></i></a>\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>";
  document.querySelectorAll('footer.site-footer, footer.developer-credit, .developer-modal').forEach(function (n) { n.remove(); });
  var wrap = document.createElement('div'); wrap.id = 'twgFooter'; wrap.innerHTML = HTML;
  document.body.appendChild(wrap);

  var modal = wrap.querySelector('.developer-modal');
  wrap.addEventListener('click', function (e) {
    if (e.target.closest('.developer-name')) modal.classList.add('active');
    else if (e.target.closest('.close-developer-modal') || e.target === modal) modal.classList.remove('active');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') modal.classList.remove('active'); });

  var f = document.getElementById('sfSub'); if (!f) return;
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var i = document.getElementById('sfSubEmail'), m = document.getElementById('sfSubMsg'), b = f.querySelector('button');
    var v = i.value.trim(); m.className = 'sf-sub-msg';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { m.textContent = 'Please enter a valid email address'; m.className += ' err'; return; }
    b.disabled = true;
    fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v }) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Try again'); return d; }); })
      .then(function (d) { i.value = ''; m.className += ' ok'; m.textContent = d.already ? 'You are already subscribed. Thank you!' : (d.coupon ? 'Subscribed! Your ' + d.percent + '% code: ' + d.coupon + ' (also sent to your email)' : 'Thank you! You are subscribed.'); })
      .catch(function (x) { m.textContent = x.message || 'Something went wrong'; m.className += ' err'; })
      .then(function () { b.disabled = false; });
  });
})();

/* Text cannot be selected, copied or cut (typing in forms still works). Parts marked class="allow-copy" (order / tracking numbers) can be copied. */
(function () {
  var OK = 'input, textarea, select, [contenteditable="true"], .allow-copy';
  var field = function (t) { return t && t.closest && t.closest(OK); };
  var selOk = function () {                                  // is the current selection inside an allowed area?
    var g = window.getSelection && window.getSelection(); if (!g || !g.anchorNode) return false;
    var n = g.anchorNode; n = n.nodeType === 3 ? n.parentElement : n; return !!field(n);
  };
  ['selectstart', 'dragstart'].forEach(function (ev) { document.addEventListener(ev, function (e) { var t = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target; if (!field(t)) e.preventDefault(); }); });
  ['copy', 'cut'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (!field(e.target) && !selOk()) e.preventDefault(); }); });
  document.addEventListener('contextmenu', function (e) { if (!field(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || !/^[acxs]$/i.test(e.key)) return;
    if (field(e.target) || ((e.key === 'c' || e.key === 'C') && selOk())) return;
    e.preventDefault();
  });
})();

/* Footer + "Owned by" card wording and contact links come from Admin (Site & Footer, Settings). Only text is written (textContent), so nothing typed in Admin can run as code. */
(function () {
  if (!window.fetch) return;
  var wrap = document.getElementById('twgFooter'); if (!wrap) return;
  fetch('/api/config').then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    if (!c) return;
    var q = function (sel) { return wrap.querySelector(sel); }, all = function (sel) { return wrap.querySelectorAll(sel); };
    var put = function (sel, v) { var n = q(sel); if (n && v) n.textContent = v; };
    var site = c.site || {};
    // WhatsApp Group / Channel buttons (links come from Admin -> Settings; a blank link hides its button)
    var okG = /^https:\/\/chat\.whatsapp\.com\//i.test(c.waGroup || ''), okC = /^https:\/\/(www\.)?whatsapp\.com\/channel\//i.test(c.waChannel || '');
    var subForm = q('.sf-sub');
    if (subForm && (okG || okC) && !q('.sf-community')) {
      var cm = document.createElement('div'); cm.className = 'sf-community';
      var tx = document.createElement('div'), h = document.createElement('h4'), pp = document.createElement('p');
      h.textContent = site.waTitle || 'Join our community'; pp.textContent = site.waText || 'Get new drops and offers first on WhatsApp';
      tx.appendChild(h); tx.appendChild(pp); cm.appendChild(tx);
      var bx = document.createElement('div'); bx.className = 'sf-community-btns';
      var mk = function (href, label, cls) { var a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.className = 'sf-wa-btn' + cls; var i = document.createElement('i'); i.className = 'fab fa-whatsapp'; a.appendChild(i); a.appendChild(document.createTextNode(' ' + label)); bx.appendChild(a); };
      if (okG) mk(c.waGroup, 'Join Group', '');
      if (okC) mk(c.waChannel, 'Follow Channel', ' sf-wa-outline');
      cm.appendChild(bx); subForm.parentNode.insertBefore(cm, subForm);
    }
    put('.sf-grid > div:first-child > p', site.footAbout);
    put('.sf-follow', site.footFollow);
    put('.sf-sub-text h4', site.subTitle);
    put('.sf-sub-text p', site.subText);
    var by = q('.developer-name em'); if (by && site.ownedBy) { by.textContent = site.ownedBy; q('.sf-owner').hidden = false; }
    var yr = q('.sf-bottom p'); if (yr && yr.firstChild && yr.firstChild.nodeType === 3) yr.firstChild.textContent = yr.firstChild.textContent.replace(/©\s*\d{4}/, '© ' + new Date().getFullYear());
    var nm = site.ownerName || site.ownedBy || '';
    put('.oc-name span', nm); put('.oc-cap b', nm); put('.oc-cap span', site.ownerCap); put('.oc-reply', site.ownerReply); put('.owner-quote', site.ownerQuote); put('.oc-follow small', site.ownerFollow);
    var sub = q('.owner-sub'); if (sub && (site.ownerTag || site.ownerSub)) sub.textContent = [site.ownerTag, site.ownerSub].filter(Boolean).join(' \u00b7 ');
    var rp = q('.oc-reply'); if (rp) rp.hidden = site.ownerReply === '';
    var tk = q('.oc-tick'); if (tk) tk.hidden = site.ownerVerified === false;
    var bn = q('.oc-photo'); if (bn && site.ownerBanner && /^[\w.\-\/%:@~+?=&]+$/.test(site.ownerBanner)) bn.style.setProperty('--oc-banner', 'url("' + (/^https?:/i.test(site.ownerBanner) ? site.ownerBanner : '/' + site.ownerBanner.replace(/^\/+/, '')) + '")');
    var ph = q('.developer-photo'); if (ph) { ph.alt = nm + ', owner of ZamZam Collections'; if (site.ownerPhoto) ph.src = /^https?:/i.test(site.ownerPhoto) ? site.ownerPhoto : '/' + String(site.ownerPhoto).replace(/^\/+/, ''); }
    if (Array.isArray(site.ownerStats)) {
      var sb = q('.oc-stats');
      if (sb) { sb.textContent = ''; site.ownerStats.forEach(function (o) { var d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = o.v; s.textContent = o.l; d.append(b, s); sb.appendChild(d); }); sb.hidden = !site.ownerStats.length; }
    }
    if (Array.isArray(site.points)) {
      var box = q('.oc-points');
      if (box) {
        box.textContent = '';
        site.points.forEach(function (p) { var d = document.createElement('div'), i = document.createElement('i'), w = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'); i.className = 'fas fa-' + String(p.icon || 'gem').replace(/[^a-z-]/g, ''); b.textContent = p.title; s.textContent = p.text; w.append(b, s); d.append(i, w); box.appendChild(d); });
        box.hidden = !site.points.length;
      }
    }
    // contact details and social links follow Settings on every page; anything left blank in Settings stays hidden
    var wa = String(c.whatsapp || '').replace(/\D/g, '');
    var fb = c.facebook && (/^https?:\/\//i.test(c.facebook) ? c.facebook : /^\d{6,}$/.test(c.facebook) ? 'https://www.facebook.com/profile.php?id=' + c.facebook : 'https://www.facebook.com/' + c.facebook);
    var links = { facebook: fb, instagram: c.instagram && 'https://www.instagram.com/' + c.instagram, tiktok: c.tiktok && 'https://www.tiktok.com/@' + c.tiktok, whatsapp: wa && 'https://wa.me/' + wa };
    all('.sf-social a, .owner-social a').forEach(function (a) { var u = links[String(a.getAttribute('aria-label') || '').toLowerCase()]; if (u) a.href = u; a.hidden = !u; });
    var any = Object.keys(links).some(function (k) { return links[k]; });
    all('.sf-follow, .oc-follow').forEach(function (n) { n.hidden = !any; });
    var ow = q('.oc-wa'), oc = q('.oc-call'), om = q('.oc-mail');
    if (ow && wa) { ow.href = 'https://wa.me/' + wa; ow.hidden = false; }
    if (oc && (wa || c.phone)) { oc.href = 'tel:+' + (wa || String(c.phone).replace(/\D/g, '')); oc.hidden = false; }
    if (om && c.email) { om.href = 'mailto:' + c.email; om.hidden = false; }
    // top bar above the header
    var tw = document.querySelector('.tb-wa'), tm = document.querySelector('.tb-mail');
    if (tw && wa) { tw.href = 'https://wa.me/' + wa; tw.textContent = 'WhatsApp ' + (String(c.phone || '').replace(/\D/g, '').replace(/^0/, '92') === wa ? c.phone : '+' + wa); tw.hidden = false; }
    if (tm && c.email) { tm.href = 'mailto:' + c.email; tm.textContent = c.email; tm.hidden = false; }
  }).catch(function () { /* the built-in footer stays */ });
})();