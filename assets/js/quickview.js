/* Compatibility for older storefront pages that called the quick view. */
window.TWG_QV = {
  open(id) { location.href = '/product/' + encodeURIComponent(id); },
  close() {}
};
