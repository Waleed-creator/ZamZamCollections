// Stock and coupon use of an order. Everything here runs inside db.transaction, so two customers can never buy the same last watch
// and stock can never be given back twice.
const db = require('./db');
const bad = (m) => Object.assign(new Error(m), { status: 400 });

async function readProducts(t, items) {
  const found = new Map();
  for (const id of new Set(items.map((i) => i.productId))) found.set(id, await t.get('products', id));
  return found;
}

// sign -1 = sell (stops when there is not enough stock), +1 = put back
function moveStock(t, found, items, sign) {
  const changed = new Map();
  for (const it of items) {
    const p = changed.get(it.productId) || found.get(it.productId); if (!p) continue;      // product was deleted meanwhile
    const c = p.colors?.length ? p.colors.find((x) => x.name === it.color) : null, left = (p.colors?.length ? c?.stock : p.stock) || 0;
    if (sign < 0 && left < it.qty) { const n = p.name + (it.color ? ` (${it.color})` : ''); throw bad(left > 0 ? `Only ${left} left of ${n}` : `${n} is sold out`); }
    if (!p.colors?.length) { changed.set(p.id, { ...p, stock: left + sign * it.qty }); continue; }
    if (!c) continue;                                                                       // colour was removed meanwhile
    const colors = p.colors.map((x) => (x === c ? { ...x, stock: left + sign * it.qty } : x));
    changed.set(p.id, { ...p, colors, stock: colors.reduce((s, x) => s + x.stock, 0) });
  }
  for (const p of changed.values()) t.update('products', p.id, p.colors?.length ? { colors: p.colors, stock: p.stock } : { stock: p.stock });
}

// Change an order. makePatch gets the order as it is right now and returns the changes (or null for none).
// Cancelling gives stock and coupon use back; bringing a cancelled order back takes them again.
function changeOrder(id, makePatch) {
  return db.transaction(async (t) => {
    const before = await t.get('orders', id); if (!before) return null;
    const patch = makePatch(before); if (!patch) return { before, after: before };
    const was = before.status === 'cancelled', is = (patch.status ?? before.status) === 'cancelled';
    if (was !== is && !before.manual) {                          // export orders typed in by Admin never took stock
      const found = await readProducts(t, before.items), c = before.couponId ? await t.get('coupons', before.couponId) : null;
      moveStock(t, found, before.items, is ? 1 : -1);
      if (c) t.update('coupons', c.id, { used: Math.max(0, (c.used || 0) + (is ? -1 : 1)) });
    }
    t.update('orders', id, patch);
    return { before, after: { ...before, ...patch } };
  });
}
module.exports = { readProducts, moveStock, changeOrder };
