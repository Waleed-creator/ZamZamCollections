/* Wishlist page */
(async function () {
  const A = window.TWG_API, S = window.TWG_SHOP, E = A.esc, M = A.money, root = document.getElementById('wlRoot');
  const src = (p) => (/^(https?:|\/)/.test(p) ? encodeURI(p) : '/' + encodeURI(p));
  let products = [];
  try { products = (await A.request('/products')).products; } catch (e) { root.innerHTML = `<p class="empty-note">${E(e.message)}</p>`; return; }
  const byId = Object.fromEntries(products.map((p) => [String(p.id), p]));

  function render() {
    const saved = S.wishlist();
    const list = saved.map((w) => byId[String(w.id)]).filter(Boolean);           // products that were removed from the store disappear
    if (list.length !== saved.length) { S.saveWishlist(list.map((p) => ({ id: Number(p.id), name: p.name, price: p.price, image: new URL(src(p.image), location.origin).href }))); S.refreshCounts(); }
    root.innerHTML = `<h1 class="pg-title">My Wishlist <small>${list.length} item${list.length === 1 ? '' : 's'}</small></h1>` + (list.length ? `<div class="product-grid">${list.map((p) => {
      const out = p.stock <= 0;
            const off = A.offPct(p), badge = out ? 'Sold out' : off ? off + '% OFF' : p.badge, sub = p.subtitle || '';
      return `<article class="product-card pc${out ? ' is-out' : ''}" data-id="${p.id}">
        <div class="pc-media"><a href="/product/${p.id}" aria-label="${E(p.name)}"><img src="${E(src(p.image))}" alt="${E(p.name)}" loading="lazy" draggable="false"></a>
          ${badge ? `<span class="pc-badge${out ? ' out' : ''}">${E(badge)}</span>` : ''}
          <button class="wishlist-btn active" data-rm="${p.id}" aria-label="Remove from wishlist"><i class="fas fa-heart"></i></button></div>
        <div class="pc-body"><h3><a href="/product/${p.id}">${E(p.name)}</a></h3>${sub ? `<p class="pc-sub">${E(sub)}</p>` : ''}
          <div class="pc-price"><s class="was">${p.comparePrice > p.price ? M(p.comparePrice) : ''}</s><span class="price">${M(A.minPrice(p))}</span></div>
          <div class="pc-actions"><button class="add-to-cart" data-add="${p.id}" type="button" ${out ? 'disabled' : ''}>Add to cart</button><button class="buy-now-btn" data-buy="${p.id}" type="button" ${out ? 'disabled' : ''}>Buy now</button></div>
          <button class="pc-remove" data-rm="${p.id}" type="button">Remove</button></div></article>`;
    }).join('')}</div>` : `<div class="co-card co-center empty-state"><i class="fas fa-heart"></i><h3>Your wishlist is empty</h3><p>Tap the heart on any item to save it here.</p><a class="btn btn-primary" href="/">Browse the collection</a></div>`);
  }
  root.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]'), add = e.target.closest('[data-add]'), buy = e.target.closest('[data-buy]');
    if (rm) { S.saveWishlist(S.wishlist().filter((w) => String(w.id) !== rm.dataset.rm)); S.refreshCounts(); render(); S.toast('Removed from wishlist'); }
    if (add && S.addToCart(byId[add.dataset.add], 1)) { add.textContent = 'Added ✓'; S.toast('Added to cart'); setTimeout(() => (add.textContent = 'Add to Cart'), 1600); }
    if (buy) location.href = '/checkout?buy=' + encodeURIComponent(buy.dataset.buy);
  });
  render();
})();
