/* Shared header, footer and cart/wishlist helpers for the Checkout, Orders and Wishlist pages */
(function () {
  const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || "[]");
    } catch {
      return [];
    }
  };
  const M = (n) => window.TWG_API.money(n);
  const S = (window.TWG_SHOP = {
    cart: () => read("twg_cart"),
    saveCart: (a) => localStorage.setItem("twg_cart", JSON.stringify(a)),
    wishlist: () => read("wishlist"),
    saveWishlist: (a) => localStorage.setItem("wishlist", JSON.stringify(a)),
    refreshCounts() {
      const c = document.getElementById("cartCount"),
        w = document.getElementById("wlCount");
      if (c)
        c.textContent = S.cart().reduce((n, i) => n + (i.quantity || 0), 0);
      if (w) w.textContent = S.wishlist().length;
    },
    toast(msg) {
      const t = document.getElementById("toastPP");
      t.textContent = msg;
      t.classList.add("show");
      clearTimeout(S._t);
      S._t = setTimeout(() => t.classList.remove("show"), 2200);
    },
    addToCart(p, qty = 1) {
      // p = product object from the API. Watches with colours need the colour chosen on the product page first.
      if (window.TWG_API.hasColors(p)) {
        location.href = "/product/" + encodeURIComponent(p.id);
        return false;
      }
      const items = S.cart(),
        sid = String(p.id),
        ex = items.find((i) => String(i.id) === sid && !i.color),
        total = (ex ? ex.quantity : 0) + qty;
      if (total > p.stock) {
        S.toast(`Only ${p.stock} in stock`);
        return false;
      }
      if (ex) ex.quantity = total;
      else
        items.push({
          id: sid,
          name: p.name,
          price: M(p.price),
          image: new URL(
            /^(https?:|\/)/.test(p.image)
              ? encodeURI(p.image)
              : "/" + encodeURI(p.image),
            location.origin,
          ).href,
          quantity: qty,
        });
      S.saveCart(items);
      S.refreshCounts();
      return true;
    },
  });

  const icon = () => {
    document.querySelector("#themeBtn i").className =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "fas fa-sun"
        : "fas fa-moon";
  };
  document.getElementById("themeBtn").onclick = () => {
    const next =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "light"
        : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    icon();
  };
  icon();
  S.refreshCounts();
})();
