/* Small touches loaded after script.js: cart badge bump, links to the Checkout / Orders / Wishlist pages */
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

  document.querySelectorAll('.badge').forEach((b) => new MutationObserver(() => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }).observe(b, { childList: true, characterData: true, subtree: true }));

  /* deep links: /#cart opens the cart, /#account opens the account screen */
  const deepLink = () => {
    const open = { '#cart': window.TWG_CART_OPEN, '#account': window.TWG_ACCOUNT_OPEN }[location.hash];
    if (!open) return;
    history.replaceState(history.state, '', location.pathname + location.search);        // so the same link works again
    open();
  };
  setTimeout(deepLink, 500);
  window.addEventListener('hashchange', deepLink);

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
      const head = document.querySelector('body > header');                                // only its last row stays on screen while scrolling
      const top = el.getBoundingClientRect().top + window.scrollY - (head.offsetHeight + parseFloat(getComputedStyle(head).top)) - 8;
      if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    };
    [300, 800, 1600, 2800].forEach((t) => setTimeout(jump, t));
    window.addEventListener('load', jump);
  })();
})();