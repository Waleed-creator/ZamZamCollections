/* Header on every page: shadow while scrolling and the Categories dropdown (groups and names come from Admin, Categories, which also fill the footer's Shop list) */
(function () {
  const nav = document.querySelector('.navbar'), box = nav.querySelector('.nav-cats'), btn = box.querySelector('button'), panel = box.querySelector('.cat-panel');

  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const show = (on) => { box.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); };
  const isOpen = () => box.classList.contains('open');
  // mouse: opens on hover, with a short wait before closing so a small slip does not shut it. Touch and keyboard: the button opens and closes it.
  let timer, pointer = '';
  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); show(true); } });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') timer = setTimeout(show, 350, false); });
  btn.addEventListener('pointerdown', (e) => { pointer = e.pointerType; });
  btn.addEventListener('click', () => { show(pointer === 'mouse' || !isOpen()); pointer = ''; });
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) show(false); });
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) show(false); });       // not click: iPads send none for a tap on empty space
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) show(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { if (box.contains(document.activeElement)) btn.focus(); show(false); } });

  const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
  const toggle = nav.querySelector('.menu-toggle');
  const drawer = el('div', '', 'mobile-menu-overlay');
  drawer.id = 'mobileMenu';
  drawer.inert = true;
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'Menu');
  drawer.innerHTML = `<div class="mobile-menu"><div class="menu-header"><h2>Menu</h2><button type="button" class="close-menu" aria-label="Close menu">&times;</button></div><nav class="menu-items" aria-label="Mobile navigation"></nav></div>`;
  document.body.append(drawer);
  const mobileLinks = drawer.querySelector('nav'), close = drawer.querySelector('button');
  function fillMenu(categories) {
    const link = (label, href) => { const a = el('a', label, 'menu-item'); a.href = href; return a; };
    mobileLinks.replaceChildren(link('Home', '/'), link('Our Collections', '/collections'), ...categories.map((c) => link(c.title || c.name, categoryHref(c))),
      link('About Us', '/#about'), link('Track Order', '/track'), link('Manufacturing', '/manufacturing'),
      link('Contact', '/#contact'), link('Request Quote', '/request-quote'));
  }
  const categoryHref = (c) => '/collections/' + encodeURIComponent(c.id);
  fillMenu([]);
  let previousOverflow = '';
  function setMenu(open) {
    if (drawer.inert === !open) return;
    if (open) previousOverflow = document.body.style.overflow;
    drawer.inert = !open;
    drawer.classList.toggle('active', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : previousOverflow;
    if (open) close.focus(); else toggle.focus({ preventScroll: true });
  }
  toggle.onclick = () => setMenu(true);
  drawer.onclick = (e) => { if (e.target === drawer || e.target.closest('a,button')) setMenu(false); };
  document.addEventListener('keydown', (e) => {
    if (drawer.inert) return;
    if (e.key === 'Escape') setMenu(false);
    const last = mobileLinks.lastElementChild;
    if (e.key === 'Tab' && e.shiftKey && document.activeElement === close) { e.preventDefault(); last.focus(); }
    if (e.key === 'Tab' && !e.shiftKey && document.activeElement === last) { e.preventDefault(); close.focus(); }
  });
  matchMedia('(min-width: 48em) and (min-height: 30em)').addEventListener('change', () => setMenu(false));
  fetch('/api/categories').then((r) => r.json()).then(({ categories }) => {
    fillMenu(categories);
    const groups = new Map();
    categories.forEach((c) => { const g = c.group || (c.asCheck ? 'Featured' : 'Shop by category'); groups.set(g, (groups.get(g) || []).concat(c)); });
    if (!groups.size) return;
    const link = (c) => { const a = el('a', ''); a.href = categoryHref(c); a.append(el('span', c.name)); return a; };
    document.getElementById('sfShop').replaceChildren(el('h4', 'Shop'), ...categories.map(link));
    panel.textContent = '';
    panel.style.setProperty('--cols', Math.min(groups.size, 3));
    groups.forEach((list, name) => {
      const col = el('div', ''), head = el('div', '', 'cat-head');
      head.append(el('span', name), el('small', list.length + (list.length === 1 ? ' cat' : ' cats')));
      col.append(head);
      list.forEach((c) => {
        const a = link(c); if (c.productCount) a.append(el('small', c.productCount));
        col.append(a);
      });
      panel.append(col);
    });
    const all = el('a', 'View all collections'); all.href = '/collections'; panel.append(all);
  }).catch(() => { /* the "View all products" link stays */ });
})();
