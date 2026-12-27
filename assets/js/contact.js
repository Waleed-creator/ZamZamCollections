/* Contact Us section (home page): texts, quick links, topics and FAQ come from Admin -> Contact & FAQ; contact details and social links come from Admin -> Settings. Read-only: it only reads /api/config. */
(function () {
  const sec = document.getElementById('contact');
  const A = window.TWG_API;
  if (!sec || !A) return;
  const E = A.esc;
  const ICON = { track: 'fa-search-location', ship: 'fa-shipping-fast', pay: 'fa-credit-card', help: 'fa-life-ring', return: 'fa-undo-alt', gift: 'fa-gift' };
  let free = 'Rs. 5,000';

  function wireAccordion(box) {
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.ct-aq'); if (!b) return;
      const item = b.parentElement, open = !item.classList.contains('on');
      box.querySelectorAll('.ct-ai').forEach((i) => { i.classList.remove('on'); i.firstElementChild.setAttribute('aria-expanded', 'false'); });
      if (open) { item.classList.add('on'); b.setAttribute('aria-expanded', 'true'); }
    });
  }
  const acc = document.getElementById('ctAcc');
  if (acc) wireAccordion(acc);

  function drawFaq(list) {
    if (!acc || !Array.isArray(list)) return;
    const box = sec.querySelector('.ct-faq'); if (!list.length) { if (box) box.hidden = true; return; } if (box) box.hidden = false;
    acc.innerHTML = list.map((x, i) => `<div class="ct-ai${i === 0 ? ' on' : ''}"><button type="button" class="ct-aq" aria-expanded="${i === 0}"><span class="ct-n">${String(i + 1).padStart(2, '0')}</span><span class="ct-qq">${E(x.q)}</span><span class="ct-pm"></span></button><div class="ct-aa"><p>${E(x.a).replace(/\{free\}/g, E(free))}</p></div></div>`).join('');
  }

  // reveal on scroll
  sec.classList.add('ct-js');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { sec.classList.add('ct-in'); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    io.observe(sec);
  } else sec.classList.add('ct-in');

  A.config().then((c) => {
    const k = c.contact || {};
    if (c.freeShippingOver > 0) free = A.money(c.freeShippingOver);
    // plain texts
    sec.querySelectorAll('[data-ct]').forEach((el) => { const v = k[el.dataset.ct]; if (v) el.textContent = v; });
    // contact details
    const put = (f, text, href) => { const el = sec.querySelector(`[data-f="${f}"]`); if (!el) return; el.closest('li').hidden = !text; if (!text) return; el.textContent = text; if (href && el.tagName === 'A') el.href = href; };
    put('email', c.email, 'mailto:' + c.email);
    put('phone', c.phone, 'tel:' + String(c.phone || '').replace(/[^\d+]/g, '').replace(/^0/, '+92'));
    put('address', c.address); put('hours', c.hours);
    sec.querySelector('.ct-help').hidden = !c.whatsapp;   // no WhatsApp number in Settings = no WhatsApp box
    sec.querySelectorAll('a[data-wa]').forEach((a) => { if (c.whatsapp) a.href = 'https://wa.me/' + String(c.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent('Hello ZamZam Collections, I have a question about your leather products.'); });
    // topics
    const sel = document.getElementById('topic');
    if (sel && k.topics && k.topics.length) sel.innerHTML = k.topics.map((t) => `<option>${E(t)}</option>`).join('');
    // quick help cards
    const q = document.getElementById('ctQuick');
    if (q && Array.isArray(k.quick)) {
      q.hidden = !k.quick.length;
      if (k.quick.length) {
      q.style.setProperty('--n', k.quick.length);
      q.innerHTML = k.quick.map((x) => `<a class="ct-q" href="${E(x.link)}"${/^https?:/i.test(x.link) ? ' target="_blank" rel="noopener"' : ''}><span class="ct-qi"><i class="fas ${ICON[x.icon] || ICON.help}"></i></span><span class="ct-qt"><b>${E(x.title)}</b>${x.sub ? `<small>${E(x.sub)}</small>` : ''}</span><i class="fas fa-arrow-right ct-go"></i></a>`).join('');
      }
    }
    drawFaq(k.faq);
  }).catch(() => {});
})();
