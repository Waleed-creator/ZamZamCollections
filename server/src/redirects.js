// Short links: /eid-sale -> /product/5  (managed in Admin -> Short links)
const db = require('./db');
const col = db.col('redirects');
const RESERVED = ['api', 'admin', 'assets', 'img', 'uploads', 'media', 'product', 'collections', 'checkout', 'orders', 'wishlist', 'policies', 'track', 'manufacturing', 'request-quote', 'reset-password', 'qr.svg', 'robots.txt', 'sitemap.xml', 'favicon.svg', 'theme.css', 'index.html'];
let cache = null, at = 0; const pending = new Map();

const normalise = (p) => { p = String(p || '').trim().toLowerCase(); if (!p.startsWith('/')) p = '/' + p; return p.replace(/\/+$/, '') || '/'; };
const isReserved = (p) => p === '/' || RESERVED.includes(p.split('/')[1]);
async function list() { if (cache && Date.now() - at < 30000) return cache; cache = await col.all(); at = Date.now(); return cache; }
const invalidate = () => { cache = null; };
async function match(path) {
  const p = normalise(path);
  const r = (await list()).find((x) => x.active !== false && x.from === p);
  if (r) pending.set(r.id, (pending.get(r.id) || 0) + 1);
  return r;
}
setInterval(async () => {                      // save visit counts once a minute (instead of one database write per visit)
  for (const [id, n] of [...pending]) { pending.delete(id); try { const r = await col.get(id); if (r) await col.update(id, { hits: (r.hits || 0) + n }); } catch { /* ignore */ } }
}, 60000).unref();
module.exports = { normalise, isReserved, invalidate, match, col };
