/* Small touches loaded after script.js: navbar shadow, cart badge bump, links to the Checkout / Orders / Wishlist pages */
(function () {
  const go = (u) => { location.href = u; };
  window.openCheckout = () => go('/checkout');                 // the cart button and old code paths
  window.buyNow = (productId) => {
    const p = window.TWG_PRODUCTS && window.TWG_PRODUCTS[productId];
    if (p && window.TWG_API.hasColors(p)) return window.TWG_QV ? window.TWG_QV.open(productId, true) : go('/product/' + productId);          // colour must be chosen first
    go('/checkout?buy=' + encodeURIComponent(productId));
  };
  window.showMyOrders = () => go('/orders');

  document.addEventListener('click', (e) => {                  // buttons inside the profile page
    if (e.target.closest('.quick-orders')) go('/orders');
    else if (e.target.closest('.quick-wish')) go('/wishlist');
  });

  const nav = document.querySelector('.navbar');
  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  document.querySelectorAll('.badge').forEach((b) => new MutationObserver(() => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }).observe(b, { childList: true, characterData: true, subtree: true }));

  /* deep links: /#cart opens the cart, /#account opens the account screen */
  setTimeout(() => {
    const click = (sel) => document.querySelector(sel)?.closest('button')?.click();
    if (location.hash === '#cart') click('.fa-shopping-cart');
    if (location.hash === '#account') click('.fa-user');
  }, 500);

  /* /#contact, /#about etc. from another page: the page grows while products/images load, so the browser lands in the wrong place on mobile. Re-scroll to the section until the visitor scrolls themselves. */
  (function () {
    const id = location.hash.slice(1);
    if (!id || id === 'cart' || id === 'account') return;
    let touched = false;
    ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach((ev) => window.addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
    const jump = () => {
      if (touched) return;
      const el = document.getElementById(id);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - ((document.querySelector('.navbar') || {}).offsetHeight || 0) - 8;
      if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    };
    [300, 800, 1600, 2800].forEach((t) => setTimeout(jump, t));
    window.addEventListener('load', jump);
  })();
})();