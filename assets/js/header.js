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
  fetch('/api/categories').then((r) => r.json()).then(({ categories }) => {
    const groups = new Map();
    categories.forEach((c) => { const g = c.group || (c.asCheck ? 'Featured' : 'Shop by category'); groups.set(g, (groups.get(g) || []).concat(c)); });
    if (!groups.size) return;
    const link = (c) => { const a = el('a', ''); a.href = c.productCount ? '/#cat-' + encodeURIComponent(c.id) : '/#catalog'; a.append(el('span', c.name)); return a; };       // a category without products has no section yet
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
  }).catch(() => { /* the "View all products" link stays */ });
})();
