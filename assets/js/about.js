/* About Us section (home page): wording from Admin -> About Us, marquee strip from Admin -> Site & Footer, photos from Admin -> Appearance, live watch count, free-delivery amount and WhatsApp link. Read-only: it only reads /api/config and /api/products. */
(function () {
  const sec = document.getElementById('about');
  const A = window.TWG_API;
  if (!sec || !A) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let counts = [...sec.querySelectorAll('[data-count]')];
  let total = null, shown = false;

  const fmt = (n) => n + '+';
  function paint(animate) {
    if (total === null) return;
    counts.forEach((el) => {
      if (!animate || reduce || total < 2) { el.textContent = fmt(total); return; }
      const t0 = performance.now(), dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(Math.round(total * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  // reveal on scroll + count-up once visible
  sec.classList.add('ab-js');
  const targets = sec.querySelectorAll('.ab-head, .ab-col, .ab-txt, .ab-stat');
  const show = () => { shown = true; sec.classList.add('ab-in'); paint(true); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { show(); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    io.observe(sec);
  } else show();

  // live number of watches in the store
  A.request('/products').then((d) => {
    total = (d.products || []).length;
    if (!total) { total = null; return; }
    paint(false);                                   // exact number straight away; it counts up when the section scrolls into view
  }).catch(() => {});

  // wording edited in Admin -> About Us (textContent only, so nothing typed there can run as code)
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const free = (c) => (c.freeShippingOver > 0 ? A.money(c.freeShippingOver) : 'Rs. 5,000');
  function applyText(c) {
    const t = c.aboutText; if (!t) return;
    const tok = (v) => String(v || '').replace(/\{free\}/g, free(c));
    const set = (sel, v) => { const n = sec.querySelector(sel); if (n && v) n.textContent = tok(v); };
    set('.ab-title', t.title);
    const h3 = sec.querySelector('.ab-txt h3');
    if (h3 && (t.heading || t.headingEm)) { h3.textContent = ''; if (t.heading) h3.append(tok(t.heading) + ' '); if (t.headingEm) h3.append(el('em', '', tok(t.headingEm))); }
    const ps = sec.querySelectorAll('.ab-txt > p'); if (ps[0] && t.text1) ps[0].textContent = tok(t.text1); if (ps[1]) { if (t.text2) { ps[1].textContent = tok(t.text2); ps[1].hidden = false; } else ps[1].hidden = true; }
    if (Array.isArray(t.feats)) {
      const box = sec.querySelector('.ab-feats');
      if (box) { box.textContent = ''; t.feats.forEach((f) => { const d = el('div', 'ab-f'), ic = el('span', 'ab-fi'), tx = el('div'); ic.append(el('i', 'fas fa-' + f.icon)); tx.append(el('h4', '', tok(f.title)), el('p', '', tok(f.text))); d.append(ic, tx); box.append(d); }); box.hidden = !t.feats.length; }
    }
    const b1 = sec.querySelector('.ab-cta .btn-primary'); if (b1) { if (t.btn1) { b1.textContent = t.btn1; b1.hidden = false; } else b1.hidden = true; if (t.link1) b1.setAttribute('href', t.link1); }
    const b2 = sec.querySelector('.ab-cta .btn-ghost'); if (b2) { if (t.btn2) { b2.textContent = t.btn2; b2.hidden = false; } else b2.hidden = true; }
    const fd = sec.querySelector('.ab-founder');
    if (fd) { if (t.founderName) { fd.hidden = false; set('.ab-sig', t.founderName); const sm = fd.querySelector('small'); if (sm) sm.textContent = t.founderRole || ''; } else fd.hidden = true; }
    const chip = sec.querySelector('.ab-chip span');
    if (chip && t.chipLabel) { const w = t.chipLabel.split(' '); chip.textContent = ''; chip.append(w[0]); if (w.length > 1) chip.append(document.createElement('br'), w.slice(1).join(' ')); }
    if (Array.isArray(t.stats)) {
      const box = sec.querySelector('.ab-stats');
      if (box) {
        box.textContent = '';
        t.stats.forEach((x) => { const d = el('div', 'ab-stat'), ic = el('span', 'ab-si'), n = el('b', 'ab-sn'); ic.append(el('i', 'fas fa-' + x.icon)); if (x.num === '{count}') { n.setAttribute('data-count', ''); n.textContent = total === null ? '' : fmt(total); } else n.textContent = x.num; d.append(ic, n, el('span', 'ab-sl', x.label)); if (x.text) d.append(el('p', '', tok(x.text))); box.append(d); });
        box.hidden = !t.stats.length;
      }
    }
    counts = [...sec.querySelectorAll('[data-count]')]; paint(false);
  }
  // marquee strip under the slider (Admin -> Site & Footer)
  function applyMarquee(c) {
    const items = c.site && c.site.marquee; if (!Array.isArray(items)) return;
    const strip = document.querySelector('.marquee'), track = strip && strip.querySelector('.marquee-track'); if (!track) return;
    strip.hidden = !items.length; if (!items.length) return;
    track.textContent = '';
    [0, 1].forEach(() => items.forEach((x) => { const sp = document.createElement('span'), i = document.createElement('i'); i.className = 'fas fa-circle'; sp.append(i, String(x).replace(/\{free\}/g, free(c))); track.append(sp); }));
  }

  // photos, free delivery amount, WhatsApp number
  A.config().then((c) => {
    const src = (u) => (/^https?:/i.test(u) ? u : '/' + String(u).replace(/^\/+/, ''));
    const ab = c.about || {};
    sec.querySelectorAll('img[data-slot]').forEach((im) => {
      const v = ab[im.dataset.slot];
      if (!v) return;
      const next = new Image();
      next.onload = () => { im.src = next.src; im.removeAttribute('srcset'); };
      next.src = src(v);
    });
    try { applyText(c); } catch { /* the built-in wording stays */ }
    try { applyMarquee(c); } catch { /* the built-in strip stays */ }
    if (c.freeShippingOver > 0) sec.querySelectorAll('[data-free]').forEach((el) => { el.textContent = A.money(c.freeShippingOver); });
    sec.querySelectorAll('a[data-wa]').forEach((a) => { if (c.whatsapp) a.href = 'https://wa.me/' + String(c.whatsapp).replace(/\D/g, ''); else a.hidden = true; });
  }).catch(() => {});
})();
