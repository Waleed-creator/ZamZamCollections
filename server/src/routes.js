const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const db = require('./db');
const mail = require('./mailer');
const { publicConfig, paymentMethods, getSettings, saveSettings, masked, collectionLayout, saveCollectionLayout } = require('./settings');
const pay = require('./payments');
const { readProducts, moveStock, changeOrder } = require('./inventory');
const redirects = require('./redirects');
const { sign, signReset, readReset, optionalAuth, requireAuth, requireAdmin, publicUser } = require('./auth');
const visits = require('./visits');

const r = express.Router();
const bad = (m, status = 400) => Object.assign(new Error(m), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { if (e.status) return res.status(e.status).json({ error: e.message }); console.error(e); res.status(500).json({ error: 'Server error' }); });
const now = () => new Date().toISOString();
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const siteBase = (req) => (process.env.SITE_URL || '').trim().replace(/\/$/, '') || `${req.protocol}://${req.get('host')}`;
const users = db.col('users'), products = db.col('products'), orders = db.col('orders'), messages = db.col('messages'), quotes = db.col('quotes'), coupons = db.col('coupons'), reviews = db.col('reviews'), categories = db.col('categories'), subscribers = db.col('subscribers');

r.get('/config', wrap(async (_q, res) => res.json(await publicConfig())));

/* ---------- Auth ---------- */
const deviceName = (ua = '') => {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
  const o = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown device';
  return `${b} on ${o}`;
};
r.post('/auth/register', wrap(async (req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  if (!name || !emailOk(email)) return res.status(400).json({ error: 'Enter a valid name and email' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (await users.find('email', email)) return res.status(409).json({ error: 'This email is already registered' });
  const user = await users.add({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'customer', phone: '', street: '', city: '', postalCode: '', country: '', language: 'en', notifications: true, createdAt: now() });
  res.status(201).json({ user: publicUser(user) });      // no token: the customer signs in themselves after creating the account
}));

r.post('/auth/login', wrap(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  const user = await users.find('email', email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Invalid email or password' });
  if (user.notifications !== false) {
    const c = await publicConfig();
    mail.loginAlert(user, { time: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }) + ' (PKT)', device: deviceName(req.headers['user-agent']), ip: req.ip }, [c.phone, c.email].filter(Boolean).join(' · '));
  }
  res.json({ token: sign(user), user: publicUser(user) });
}));

r.post('/auth/forgot', wrap(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (!emailOk(email)) throw bad('Enter the email you registered with');
  const user = await users.find('email', email);
  if (user) mail.passwordReset(user, `${siteBase(req)}/reset-password?token=${encodeURIComponent(signReset(user))}`);
  res.json({ ok: true, message: 'If this email is registered, a reset link has been sent. Please check your inbox (and spam folder).' });   // same answer either way: never reveals who has an account
}));
r.post('/auth/reset', wrap(async (req, res) => {
  const password = String(req.body.password || '');
  if (password.length < 6) throw bad('Password must be at least 6 characters');
  const user = await readReset(String(req.body.token || ''), (id) => users.get(id));
  if (!user) throw bad('This reset link is invalid or has expired. Please request a new one.');
  await users.update(user.id, { passwordHash: await bcrypt.hash(password, 10), passwordChangedAt: now() });   // also makes the old link useless
  mail.passwordChanged(user);
  res.json({ ok: true });
}));
r.get('/auth/me', requireAuth, wrap(async (req, res) => {
  const user = await users.get(req.auth.uid);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  res.json({ user: publicUser(user) });
}));

r.put('/auth/me', requireAuth, wrap(async (req, res) => {
  const b = req.body, patch = {};
  ['name', 'phone', 'street', 'city', 'postalCode', 'country'].forEach((k) => { if (b[k] !== undefined) patch[k] = str(b[k], 120); });
  if (patch.name === '') return res.status(400).json({ error: 'Name cannot be empty' });
  if (b.language !== undefined) patch.language = ['en', 'es', 'fr'].includes(b.language) ? b.language : 'en';
  if (b.notifications !== undefined) patch.notifications = b.notifications === true;
  if (b.avatar !== undefined) {
    if (!b.avatar) patch.avatar = '';
    else if (typeof b.avatar === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(b.avatar) && b.avatar.length <= 250000) patch.avatar = b.avatar;
    else return res.status(400).json({ error: 'Profile photo is invalid or too large' });
  }
  // NOTE: email is never updated here — it stays the email the user registered with
  res.json({ user: publicUser(await users.update(req.auth.uid, patch)) });
}));

/* ---------- Products ---------- */
const HEX = /^#[0-9a-fA-F]{6}$/;
const cleanColors = (list) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set(), out = [];
  for (const c of list.slice(0, 12)) {
    const name = str(c?.name, 30); if (!name) continue;
    if (seen.has(name.toLowerCase())) throw bad(`Colour "${name}" is added twice`);
    seen.add(name.toLowerCase());
    out.push({ name, hex: HEX.test(c.hex || '') ? c.hex.toLowerCase() : '#9a9a9a', image: str(c.image, 500), price: Math.max(0, Number(c.price) || 0), stock: Math.max(0, parseInt(c.stock, 10) || 0) });
  }
  return out;
};
const cleanProduct = (b, partial = false) => {
  const p = {};
  if (!partial || b.name !== undefined) p.name = str(b.name, 100);
  if (!partial || b.price !== undefined) p.price = Math.max(0, Number(b.price) || 0);
  if (!partial || b.stock !== undefined) p.stock = Math.max(0, parseInt(b.stock, 10) || 0);
  if (!partial || b.image !== undefined) p.image = str(b.image, 500);
  if (!partial || b.description !== undefined) p.description = str(b.description, 1500);
  if (!partial || b.category !== undefined) p.category = str(b.category, 60);
  if (b.badge !== undefined) p.badge = str(b.badge, 20);
  if (b.sku !== undefined) p.sku = str(b.sku, 40);
  if (b.subtitle !== undefined) p.subtitle = str(b.subtitle, 80);                      // grey line under the name on cards
  if (b.active !== undefined) p.active = b.active === true || b.active === 'true';
  if (b.gift !== undefined) p.gift = str(b.gift, 60);                                  // e.g. "Free bracelet"
  if (b.giftImage !== undefined) p.giftImage = str(b.giftImage, 500);                  // photo of the free gift
  if (b.collections !== undefined) p.collections = [...new Set((Array.isArray(b.collections) ? b.collections : []).map((x) => str(x, 60)).filter(Boolean))].slice(0, 30);   // extra sections (New Arrivals, Best Sellers, GenZ...) the watch is also shown in
  if (b.comparePrice !== undefined) p.comparePrice = Math.max(0, Number(b.comparePrice) || 0);   // the old price, shown crossed out
  if (b.colors !== undefined) {
    p.colors = cleanColors(b.colors);
    if (p.colors.length) p.stock = p.colors.reduce((t, c) => t + c.stock, 0);          // total stock = sum of all colours
  }
  return p;
};
const variant = (p, color) => (p.colors || []).find((c) => c.name === color);

const MAX_REVIEWS_EACH = 5;   // reviews one customer may write for one product
const isLive = (x) => x.status !== 'pending';   // reviews with photos/video wait for admin approval; older reviews have no status and are live
const ratingMap = async () => {
  const agg = {}; (await reviews.all()).filter(isLive).forEach((x) => { const a = (agg[x.productId] = agg[x.productId] || { s: 0, n: 0 }); a.s += x.rating; a.n++; });
  const sku = (p) => (p.sku && !/noda/i.test(p.sku) ? p.sku : 'ZZC-' + String(p.id).replace(/\D/g, '').padStart(3, '0'));
  return (p) => ({ ...p, sku: sku(p), rating: agg[p.id] ? Math.round((agg[p.id].s / agg[p.id].n) * 10) / 10 : 0, reviewCount: agg[p.id]?.n || 0 });
};
r.get('/products', optionalAuth, wrap(async (req, res) => {
  let list = await products.all();
  if (req.auth?.role !== 'admin') list = list.filter((p) => p.active !== false);
  const num = (p) => parseInt(p.id, 10) || 0;
  list.sort((a, b) => num(a) - num(b) || String(a.createdAt).localeCompare(b.createdAt));
  const withRating = await ratingMap();
  res.json({ products: list.map(withRating) });
}));
r.get('/products/:id', wrap(async (req, res) => {
  const p = await products.get(req.params.id);
  if (!p || p.active === false) return res.status(404).json({ error: 'Product not found' });
  res.json({ product: (await ratingMap())(p) });
}));
const cleanCollections = async (list, main) => { const ids = new Set((await categories.all()).map((c) => c.id)); return (list || []).filter((id) => ids.has(id) && id !== main); };   // only real categories, and never the watch's own main category
const checkCategory = async (id) => { if (!(await categories.get(id))) throw bad('Choose a valid category (add categories in Admin → Categories)'); };
r.post('/products', requireAdmin, wrap(async (req, res) => {
  const p = cleanProduct(req.body);
  if (!p.name || !p.price) return res.status(400).json({ error: 'Name and price are required' });
  if (p.comparePrice && p.comparePrice <= p.price) p.comparePrice = 0;
  await checkCategory(p.category);
  if (p.collections) p.collections = await cleanCollections(p.collections, p.category);
  const all = await products.all();
  const nextId = String(Math.max(0, ...all.map((x) => parseInt(x.id, 10) || 0)) + 1);
  res.status(201).json({ product: await products.add({ active: true, badge: '', sku: 'ZZC-' + nextId.padStart(3, '0'), ...p, createdAt: now() }, nextId) });
}));
r.put('/products/:id', requireAdmin, wrap(async (req, res) => {
  const patch = cleanProduct(req.body, true);
  if (patch.category !== undefined) await checkCategory(patch.category);
  const categoryIds = patch.collections !== undefined || patch.category !== undefined
    ? new Set((await categories.all()).map((c) => c.id)) : null;
  const product = await db.transaction(async (t) => {
    const cur = await t.get('products', req.params.id);
    if (!cur) throw bad('Product not found', 404);
    const changes = { ...patch };
    const expected = req.body.expectedInventory;
    if (expected && (changes.stock !== undefined || changes.colors !== undefined)) {
      const counts = (cur.colors || []).map((c) => [c.name, Number(c.stock) || 0]);
      if (Number(cur.stock || 0) !== expected.stock || JSON.stringify(counts) !== JSON.stringify(expected.colors)) {
        throw bad('Stock changed while this product was open. Reload the products page and check the latest quantities before saving.', 409);
      }
    }
    if (categoryIds) changes.collections = (changes.collections ?? cur.collections ?? [])
      .filter((id) => categoryIds.has(id) && id !== (changes.category ?? cur.category));
    if (changes.comparePrice !== undefined || changes.price !== undefined) {
      const compare = changes.comparePrice ?? cur.comparePrice;
      if (compare && compare <= (changes.price ?? cur.price)) changes.comparePrice = 0;
    }
    if (Object.keys(changes).length) t.update('products', cur.id, changes);
    return { ...cur, ...changes };
  });
  res.json({ product });
}));
r.delete('/products/:id', requireAdmin, wrap(async (req, res) => { await products.remove(req.params.id); res.json({ ok: true }); }));

/* ---------- Image upload (admin): photos are saved inside the database (Firestore) ---------- */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
const imageType = (b) => (b[0] === 0xff && b[1] === 0xd8 ? ['jpg', 'image/jpeg'] : b.slice(0, 4).toString('hex') === '89504e47' ? ['png', 'image/png']
  : b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' ? ['webp', 'image/webp'] : b.slice(0, 3).toString() === 'GIF' ? ['gif', 'image/gif'] : null);
const images = db.col('images');
const MAX_IMAGE = 700 * 1024;          // a Firestore document is limited to 1 MB and base64 adds about 33%
r.post('/upload', requireAdmin, upload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw bad('Choose an image to upload');
  const t = imageType(req.file.buffer);
  if (!t) throw bad('Upload a JPG, PNG, WEBP or GIF image');
  if (req.file.buffer.length > MAX_IMAGE) throw bad('This photo is too big (maximum 700 KB). Please use a smaller photo.');
  const img = await images.add({ type: t[1], data: req.file.buffer.toString('base64'), size: req.file.buffer.length, createdAt: now() });
  res.json({ url: 'media/' + img.id });
}));

/* ---------- Unused photos: list them, and (only after the admin confirms) delete them ---------- */
const PHOTO_SAFE_MS = 24 * 3600 * 1000;      // photos younger than this are never touched (an upload may still be waiting for "Save")
async function scanPhotos() {
  const used = new Set();
  for (const name of ['products', 'categories', 'reviews', 'settings', 'orders', 'messages', 'coupons', 'redirects', 'users']) {
    for (const row of await db.col(name).all()) {
      const text = JSON.stringify(row), re = /media\/([A-Za-z0-9]+)/g; let m;
      while ((m = re.exec(text))) used.add(m[1]);
    }
  }
  const all = await images.all(), cutoff = Date.now() - PHOTO_SAFE_MS;
  const inUse = all.filter((x) => used.has(x.id));
  const recent = all.filter((x) => !used.has(x.id) && new Date(x.createdAt || 0).getTime() > cutoff);
  const unused = all.filter((x) => !used.has(x.id) && new Date(x.createdAt || 0).getTime() <= cutoff);
  const sz = (x) => x.size || Math.round((x.data || '').length * 0.75);
  return { all, inUse, recent, unused, bytes: unused.reduce((a, x) => a + sz(x), 0), sz };
}
r.get('/images/unused', requireAdmin, wrap(async (_q, res) => {
  const s = await scanPhotos();
  res.json({ total: s.all.length, inUse: s.inUse.length, recent: s.recent.length, unusedBytes: s.bytes,
    unused: s.unused.map((x) => ({ id: x.id, size: s.sz(x), createdAt: x.createdAt })) });
}));
r.post('/images/cleanup', requireAdmin, wrap(async (req, res) => {
  const ask = new Set(Array.isArray(req.body.ids) ? req.body.ids.map(String) : []);
  const s = await scanPhotos();                                   // checked again here: only photos that are still unused are deleted
  const del = s.unused.filter((x) => ask.has(x.id));
  for (const x of del) await images.remove(x.id);
  res.json({ deleted: del.length, bytes: del.reduce((a, x) => a + s.sz(x), 0), skipped: ask.size - del.length });
}));


/* ---------- Coupons ---------- */
async function findCoupon(code) {
  code = str(code, 30).toUpperCase(); if (!code) return null;
  const c = await coupons.find('code', code); if (!c) throw bad('This coupon code is not valid');
  return c;
}
function couponDiscount(c, subtotal) {
  if (!c || c.active === false) throw bad('This coupon code is not valid');
  if (c.expiresAt && new Date(c.expiresAt + 'T23:59:59') < new Date()) throw bad('This coupon has expired');
  if (c.maxUses > 0 && (c.used || 0) >= c.maxUses) throw bad('This coupon has been fully used');
  if (subtotal < (c.minOrder || 0)) throw bad(`Add items worth Rs. ${c.minOrder.toLocaleString('en-PK')} or more to use this coupon`);
  const raw = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value;
  return Math.round(Math.min(raw, subtotal));
}
r.post('/coupons/validate', wrap(async (req, res) => {
  const coupon = await findCoupon(req.body.code);
  if (!coupon) throw bad('Enter a coupon code');
  const discount = couponDiscount(coupon, Number(req.body.subtotal) || 0);
  res.json({ code: coupon.code, discount, label: coupon.type === 'percent' ? `${coupon.value}% off` : `Rs. ${coupon.value.toLocaleString('en-PK')} off` });
}));
const cleanCoupon = (b) => {
  const code = str(b.code, 20).toUpperCase();
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) throw bad('Code must be 3-20 letters/numbers (e.g. EID25)');
  const type = b.type === 'fixed' ? 'fixed' : 'percent', value = Number(b.value);
  if (!(value > 0) || (type === 'percent' && value > 100)) throw bad('Enter a valid discount value');
  return { code, type, value, minOrder: Math.max(0, Number(b.minOrder) || 0), maxUses: Math.max(0, parseInt(b.maxUses, 10) || 0), expiresAt: str(b.expiresAt, 10), active: b.active !== false && b.active !== 'false' };
};
r.get('/coupons', requireAdmin, wrap(async (_q, res) => res.json({ coupons: (await coupons.all()).sort((a, b) => String(b.createdAt).localeCompare(a.createdAt)) })));
r.post('/coupons', requireAdmin, wrap(async (req, res) => {
  const c = cleanCoupon(req.body);
  if (await coupons.find('code', c.code)) throw bad('This code already exists', 409);
  res.status(201).json({ coupon: await coupons.add({ ...c, used: 0, createdAt: now() }) });
}));
r.put('/coupons/:id', requireAdmin, wrap(async (req, res) => res.json({ coupon: await coupons.update(req.params.id, cleanCoupon(req.body)) })));
r.delete('/coupons/:id', requireAdmin, wrap(async (req, res) => { await coupons.remove(req.params.id); res.json({ ok: true }); }));

/* ---------- Reviews ---------- */
r.get('/products/:id/reviews', wrap(async (req, res) => {
  const list = (await reviews.where('productId', req.params.id)).filter(isLive).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const average = list.length ? Math.round((list.reduce((t, x) => t + x.rating, 0) / list.length) * 10) / 10 : 0;
  res.json({ average, count: list.length, reviews: list.map(({ userId, status, ...x }) => x) });
}));
r.post('/products/:id/reviews', requireAuth, wrap(async (req, res) => {
  const product = await products.get(req.params.id);
  if (!product) throw bad('Product not found', 404);
  const rating = parseInt(req.body.rating, 10), comment = str(req.body.comment, 1000);
  if (!(rating >= 1 && rating <= 5)) throw bad('Choose a star rating from 1 to 5');
  if (comment.length < 3) throw bad('Please write a short review');
  const user = await users.get(req.auth.uid);
  const verified = (await orders.where('userId', user.id)).some((o) => o.status !== 'cancelled' && o.items.some((i) => i.productId === product.id));
  const mine = (await reviews.where('productId', product.id)).filter((x) => x.userId === user.id);
  if (mine.length >= MAX_REVIEWS_EACH) throw bad(`You can write up to ${MAX_REVIEWS_EACH} reviews for one product`);   // one customer can review the same watch several times, up to this limit
  const media = await checkReviewMedia(req.body.media, user.id);
  // a review with photos/video waits for admin approval; a text-only review goes live at once (as before)
  const review = await reviews.add({ productId: product.id, userId: user.id, name: user.name, rating, comment, verified, ...(media.length ? { media, status: 'pending' } : {}), createdAt: now() });
  res.status(201).json({ review: { ...review, userId: undefined, status: undefined }, pending: media.length > 0 });
}));
/* ---------- Review photos / short video (customer) ---------- */
const reviewUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
const MAX_RV_PHOTO = 500 * 1024, MAX_RV_VIDEO = 3.6 * 1024 * 1024, VIDEO_PART = 600 * 1024;   // Firestore documents are limited to 1 MB, so a video is stored in several parts
const videoType = (b) => (b.slice(4, 8).toString() === 'ftyp' ? 'video/mp4' : b.slice(0, 4).toString('hex') === '1a45dfa3' ? 'video/webm' : null);
const reviewMediaLimit = require('express-rate-limit')({ windowMs: 60 * 60 * 1000, limit: 40, message: { error: 'Too many uploads, try again later' } });
r.post('/review-media', requireAuth, reviewMediaLimit, reviewUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw bad('Choose a photo or video');
  const buf = req.file.buffer, owner = req.auth.uid;
  const it = imageType(buf);
  if (it && it[0] !== 'gif') {
    if (buf.length > MAX_RV_PHOTO) throw bad('This photo is too big. Please choose a smaller one.');
    const img = await images.add({ type: it[1], data: buf.toString('base64'), size: buf.length, owner, createdAt: now() });
    return res.json({ k: 'img', ref: 'media/' + img.id });
  }
  const vt = videoType(buf);
  if (!vt) throw bad('Upload a JPG, PNG or WEBP photo, or an MP4 / WEBM video');
  if (buf.length > MAX_RV_VIDEO) throw bad('This video is too big (maximum 3.5 MB). Please choose a shorter video.');
  const parts = [];
  for (let i = 0; i < buf.length; i += VIDEO_PART) {
    const part = buf.subarray(i, i + VIDEO_PART);
    parts.push((await images.add({ type: 'video/part', data: part.toString('base64'), size: part.length, owner, createdAt: now() })).id);
  }
  const master = await images.add({ type: vt, data: '', parts, size: buf.length, owner, createdAt: now() });
  res.json({ k: 'video', ref: 'media/' + master.id });
}));
// Only files this customer just uploaded can be attached: max 4 photos + 1 video.
async function checkReviewMedia(list, uid) {
  if (list === undefined || list === null || (Array.isArray(list) && !list.length)) return [];
  if (!Array.isArray(list)) throw bad('Invalid photos');
  const out = []; let photos = 0, videos = 0;
  for (const m of list.slice(0, 6)) {
    const id = /^media\/([A-Za-z0-9]+)$/.exec(String(m?.ref || ''))?.[1];
    const doc = id && await images.get(id).catch(() => null);
    if (!doc || doc.owner !== uid) throw bad('A photo or video could not be attached. Please add it again.');
    if (/^image\//.test(doc.type)) { if (++photos > 4) throw bad('You can add up to 4 photos'); out.push({ k: 'img', url: 'media/' + id }); }
    else if (/^video\/(mp4|webm)$/.test(doc.type) && Array.isArray(doc.parts)) {
      if (++videos > 1) throw bad('You can add 1 video');
      const pid = /^media\/([A-Za-z0-9]+)$/.exec(String(m.poster || ''))?.[1], pd = pid && await images.get(pid).catch(() => null);   // small cover picture of the video
      out.push({ k: 'video', id, mime: doc.type, ref: 'media/' + id, parts: doc.parts.map((p) => 'media/' + p), ...(pd && pd.owner === uid && /^image\//.test(pd.type) ? { poster: 'media/' + pid } : {}) });
    }
    else throw bad('A photo or video could not be attached. Please add it again.');
  }
  return out;
}
const rvCache = new Map(); let rvBytes = 0;
r.get('/review-video/:id', wrap(async (req, res) => {
  let m = rvCache.get(req.params.id);
  if (!m) {
    const doc = await images.get(req.params.id).catch(() => null);
    if (!doc || !Array.isArray(doc.parts)) return res.status(404).end();
    const bufs = []; for (const pid of doc.parts) { const d = await images.get(pid); if (!d) return res.status(404).end(); bufs.push(Buffer.from(d.data, 'base64')); }
    m = { type: doc.type, buf: Buffer.concat(bufs) }; rvCache.set(req.params.id, m); rvBytes += m.buf.length;
    while (rvBytes > 40 * 1024 * 1024) { const k = rvCache.keys().next().value; rvBytes -= rvCache.get(k).buf.length; rvCache.delete(k); }
  }
  const total = m.buf.length, h = { 'Content-Type': m.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' };
  const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (rg && (rg[1] || rg[2])) {   // browsers (Safari especially) ask for a part of the video
    let a = rg[1] === '' ? Math.max(0, total - Number(rg[2])) : Number(rg[1]), b = rg[1] !== '' && rg[2] !== '' ? Math.min(Number(rg[2]), total - 1) : total - 1;
    if (a > b || a >= total) return res.status(416).set('Content-Range', `bytes */${total}`).end();
    return res.status(206).set({ ...h, 'Content-Range': `bytes ${a}-${b}/${total}`, 'Content-Length': b - a + 1 }).send(m.buf.subarray(a, b + 1));
  }
  res.set({ ...h, 'Content-Length': total }).send(m.buf);
}));

r.get('/reviews', requireAdmin, wrap(async (_q, res) => {
  const [rv, ps] = await Promise.all([reviews.all(), products.all()]);
  const names = Object.fromEntries(ps.map((p) => [p.id, p.name]));
  res.json({ reviews: rv.map((x) => ({ ...x, productName: names[x.productId] || '(deleted)' })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}));
r.put('/reviews/:id/approve', requireAdmin, wrap(async (req, res) => { if (!(await reviews.get(req.params.id))) throw bad('Review not found', 404); res.json({ review: await reviews.update(req.params.id, { status: 'approved' }) }); }));
r.delete('/reviews/:id', requireAdmin, wrap(async (req, res) => { await reviews.remove(req.params.id); res.json({ ok: true }); }));

/* ---------- Categories ---------- */
const slugify = (t) => String(t).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const { sortCategories } = require('./category-catalog');
// Every category can be a watch's main category (asMain) and/or a tick box "Also show in" (asCheck). Categories saved before this existed: all are main; New Arrivals / Best Sellers / GenZ are also tick boxes.
const catFlags = (c) => ({ asMain: c.asMain !== false, asCheck: c.asCheck !== undefined ? c.asCheck === true : /new arrival|best seller|gen\s?z/i.test(c.name || '') });
r.get('/collection-layout', requireAdmin, wrap(async (_req, res) => res.json(await collectionLayout())));
r.put('/collection-layout', requireAdmin, wrap(async (req, res) => {
  const { separateGroups } = req.body;
  if (typeof separateGroups !== 'boolean') throw bad('Choose a collection layout');
  await saveCollectionLayout(separateGroups);
  res.json({ separateGroups });
}));
r.get('/categories', optionalAuth, wrap(async (req, res) => {
  const [cats, ps] = await Promise.all([categories.all(), products.all()]);
  const admin = req.auth?.role === 'admin';
  const list = sortCategories(admin ? cats : cats.filter((c) => c.active !== false));
  const counts = new Map();
  for (const p of ps) {
    if (!admin && p.active === false) continue;
    for (const id of new Set([p.category, ...(p.collections || [])])) counts.set(id, (counts.get(id) || 0) + 1);
  }
  res.json({ categories: list.map(({ banner, references, ...c }) => ({
    ...c, ...catFlags(c), productCount: counts.get(c.id) || 0, ...(admin ? { banner, references } : {})
  })) });
}));
function categoryImage(value) {
  const image = str(value, 500);
  if (image && !/^(?:\/?(?:img|media|uploads)\/[\w./%-]+|https?:\/\/[^\s<>"']+)$/i.test(image)) throw bad('Choose an uploaded image or enter an image URL');
  return image;
}
function designReferences(rows) {
  if (!Array.isArray(rows)) throw bad('Enter a list of design references');
  return rows.map((row) => {
    const name = str(row?.name, 100), image = categoryImage(row?.image);
    if (!name || !image) throw bad('Each design reference needs a name and a photo');
    return { name, image, description: str(row.description, 180) };
  });
}
r.post('/categories', requireAdmin, wrap(async (req, res) => {
  const name = str(req.body.name, 40);
  if (!name) throw bad('Enter a category name');
  if (req.body.asMain === false && req.body.asCheck !== true) throw bad('Choose at least one: main category or tick box');
  let id = slugify(name) || 'category', n = 2;
  while (await categories.get(id)) id = `${slugify(name) || 'category'}-${n++}`;
  const all = await categories.all();
  res.status(201).json({ category: await categories.add({ name, description: str(req.body.description, 180), image: categoryImage(req.body.image), banner: categoryImage(req.body.banner), references: designReferences(req.body.references ?? []), title: str(req.body.title, 60) || name, group: str(req.body.group, 40), order: Math.max(0, ...all.map((c) => c.order ?? 0)) + 1, active: true, asMain: req.body.asMain !== false, asCheck: req.body.asCheck === true }, id) });
}));
r.put('/categories/:id', requireAdmin, wrap(async (req, res) => {
  const c = await categories.get(req.params.id);
  if (!c) throw bad('Category not found', 404);
  const patch = {};
  if (req.body.name !== undefined) { patch.name = str(req.body.name, 40); if (!patch.name) throw bad('Enter a category name'); }
  if (req.body.title !== undefined) patch.title = str(req.body.title, 60) || patch.name || c.name;
  if (req.body.description !== undefined) patch.description = str(req.body.description, 180);
  if (req.body.image !== undefined) patch.image = categoryImage(req.body.image);
  if (req.body.banner !== undefined) patch.banner = categoryImage(req.body.banner);
  if (req.body.references !== undefined) patch.references = designReferences(req.body.references);
  if (req.body.group !== undefined) patch.group = str(req.body.group, 40);
  if (req.body.order !== undefined) patch.order = Number(req.body.order) || 0;
  if (req.body.active !== undefined) patch.active = req.body.active === true;
  if (req.body.asMain !== undefined) patch.asMain = req.body.asMain === true;
  if (req.body.asCheck !== undefined) patch.asCheck = req.body.asCheck === true;
  const now2 = { ...catFlags(c), ...patch };
  if (!now2.asMain && !now2.asCheck) throw bad('Choose at least one: main category or tick box');
  res.json({ category: await categories.update(c.id, patch) });
}));
r.delete('/categories/:id', requireAdmin, wrap(async (req, res) => {
  const n = (await products.all()).filter((p) => p.category === req.params.id).length;
  if (n) throw bad(`This category still has ${n} product${n > 1 ? 's' : ''}. Move or delete them first.`);
  await categories.remove(req.params.id); res.json({ ok: true });
}));

/* ---------- Short links / redirects (admin) ---------- */
const cleanRedirect = (b) => {
  const from = redirects.normalise(b.from);
  if (!/^\/[a-z0-9][a-z0-9/_-]{0,80}$/.test(from)) throw bad('Short link can only use letters, numbers, - and _ (example: /eid-sale)');
  if (redirects.isReserved(from)) throw bad('This address is used by the website itself. Please choose another one.');
  const to = String(b.to || '').trim();
  if (!(/^\/(?!\/)/.test(to) || /^https?:\/\//i.test(to)) || to.length > 500) throw bad('Send visitors to a page on your site (like /product/5 or /#cat-bags) or to a full https:// address');
  return { from, to, type: Number(b.type) === 302 ? 302 : 301, active: b.active !== false };
};
r.get('/redirects', requireAdmin, wrap(async (_q, res) => res.json({ redirects: (await redirects.col.all()).sort((a, b) => String(b.createdAt).localeCompare(a.createdAt)) })));
r.post('/redirects', requireAdmin, wrap(async (req, res) => {
  const c = cleanRedirect(req.body);
  if (await redirects.col.find('from', c.from)) throw bad('This short link already exists', 409);
  const row = await redirects.col.add({ ...c, hits: 0, createdAt: now() }); redirects.invalidate(); res.status(201).json({ redirect: row });
}));
r.put('/redirects/:id', requireAdmin, wrap(async (req, res) => {
  const c = cleanRedirect(req.body), same = await redirects.col.find('from', c.from);
  if (same && same.id !== req.params.id) throw bad('This short link already exists', 409);
  const row = await redirects.col.update(req.params.id, c); redirects.invalidate(); res.json({ redirect: row });
}));
r.delete('/redirects/:id', requireAdmin, wrap(async (req, res) => { await redirects.col.remove(req.params.id); redirects.invalidate(); res.json({ ok: true }); }));

/* ---------- Settings (admin) ---------- */
r.get('/settings', requireAdmin, wrap(async (_q, res) => res.json({ settings: masked(await getSettings()) })));
r.put('/settings', requireAdmin, wrap(async (req, res) => res.json({ settings: masked(await saveSettings(req.body)) })));

/* ---------- Orders ---------- */
const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAY_STATUSES = ['unpaid', 'verifying', 'awaiting', 'paid', 'failed'];
const PHONE_RE = /^(?:\+?92|0)?3\d{9}$/;
const orderNumber = () => 'ZZC-' + Date.now().toString(36).toUpperCase();
// shipment news written in Admin (newest first) and the expected arrival day; the customer reads both on Track Order
const cleanUpdates = (list) => (Array.isArray(list) ? list : []).slice(0, 60).map((u) => ({ at: Number.isNaN(Date.parse(u?.at)) ? now() : new Date(u.at).toISOString(), title: str(u?.title, 80), place: str(u?.place, 80), note: str(u?.note, 300) }))
  .filter((u) => u.title).sort((a, b) => b.at.localeCompare(a.at));
const cleanEta = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
// same phone with or without the country code or the first 0, or the same email
const sameContact = (c, typed) => {
  if (typed.includes('@')) return !!c.email && c.email === typed.toLowerCase();
  const [a, b] = [c.phone, typed].map((v) => String(v || '').replace(/\D/g, '').replace(/^0+/, ''));
  return a.length >= 8 && b.length >= 8 && (a.endsWith(b) || b.endsWith(a));
};
const publicOrder = (o) => { const { payment, ...rest } = o; return { ...rest, payment: payment ? { state: payment.state, message: payment.message } : undefined }; };
r.post('/orders', optionalAuth, wrap(async (req, res) => {
  const c = req.body.customer || {};
  const customer = { name: str(c.name, 80), email: str(c.email, 120).toLowerCase(), phone: str(c.phone, 30).replace(/[\s-]/g, ''), address: str(c.address, 250), city: str(c.city, 80) };
  if (!customer.name || !emailOk(customer.email) || !customer.address || !customer.city) throw bad('Please fill in your name, email, address and city');
  if (!PHONE_RE.test(customer.phone)) throw bad('Enter a valid Pakistani mobile number, e.g. 03001234567');
  customer.phone = '0' + customer.phone.slice(-10);

  const checkoutSettings = await getSettings();
  const method = (await paymentMethods(checkoutSettings)).find((m) => m.id === req.body.paymentMethod);
  if (!method) throw bad('Please choose a payment method');
  const paymentRef = str(req.body.paymentRef, 60);
  if (method.needsRef && paymentRef.length < 6) throw bad('Enter the Transaction ID of your payment so we can verify it');
  let payer = null;
  if (method.mode === 'direct') {
    const pr = req.body.payer || {}, mobile = str(pr.mobile, 20).replace(/[\s-]/g, ''), cnic = str(pr.cnic, 10);
    if (!PHONE_RE.test(mobile)) throw bad('Enter the mobile number of your JazzCash account, e.g. 03001234567');
    if (!/^\d{6}$/.test(cnic)) throw bad('Enter the last 6 digits of your CNIC (the one linked to your JazzCash account)');
    payer = { mobile: '0' + mobile.slice(-10), cnic };
  }

  const wanted = Array.isArray(req.body.items) ? req.body.items : [];
  if (wanted.length > 50) throw bad('Use up to 50 product lines per order, or request a bulk quote.');
  if (!wanted.length) throw bad('Your cart is empty');
  const lines = new Map();                                     // same watch + same colour twice in the cart = one line
  for (const w of wanted) {
    const k = String(w.productId) + '|' + str(w.color, 30), qty = Number(w.qty);
    if (!Number.isSafeInteger(qty) || qty < 1) throw bad('Enter a positive whole quantity for each item');
    const cur = lines.get(k); if (cur) cur.qty += qty; else lines.set(k, { productId: String(w.productId), color: str(w.color, 30), qty });
  }
  const gateway = payer ? checkoutSettings.payments.jazzcash : null;
  const payment = gateway ? pay.prepare(payer.mobile, gateway) : null;
  const coupon = await findCoupon(req.body.couponCode), cfg = checkoutSettings.store;
  // stock check, stock change, coupon use and the order itself are saved together or not at all
  let order = await db.transaction(async (t) => {
    const found = await readProducts(t, [...lines.values()]), items = []; let subtotal = 0;
    for (const w of lines.values()) {
      const p = found.get(w.productId);
      if (!p || p.active === false) throw bad('A product in your cart is no longer available');
      let price = p.price, image = p.image, label = '';
      if (p.colors?.length) {
        const v = variant(p, w.color);
        if (!v) throw bad(`Please choose a colour for ${p.name}`);
        price = v.price || p.price; image = v.image || p.image; label = v.name;
      }
      items.push({ productId: p.id, name: p.name, color: label, price, image, qty: w.qty, gift: p.gift || '', giftImage: p.gift ? (p.giftImage || '') : '' });    // price always comes from the server
      subtotal += price * w.qty;
    }
    const c = coupon ? await t.get('coupons', coupon.id) : null, discount = coupon ? couponDiscount(c, subtotal) : 0;
    const shipping = cfg.freeShippingOver > 0 && subtotal - discount >= cfg.freeShippingOver ? 0 : cfg.shippingFee;      // 0 in Settings = never free
    moveStock(t, found, items, -1);
    if (c) t.update('coupons', c.id, { used: (c.used || 0) + 1 });
    return t.add('orders', {
      history: [{ status: 'pending', at: now() }], number: orderNumber(), userId: req.auth?.uid || null, customer, items,
      subtotal, discount, couponCode: c ? c.code : '', couponId: c ? c.id : '', shipping, total: subtotal - discount + shipping,
      paymentMethod: method.id, paymentRef, ...(payment ? { payment } : {}), paymentStatus: method.mode === 'direct' ? 'awaiting' : method.id === 'cod' ? 'unpaid' : 'verifying', status: 'pending', createdAt: now(),
    });
  });
  if (method.mode !== 'direct') { mail.orderPlaced(order); return res.status(201).json({ order: publicOrder(order) }); }

  // Direct wallet payment: ask the wallet provider to send an approval request to the customer's phone
  let result;
  try { result = await pay.charge(order, payer, gateway); }
  catch { result = { state: 'pending', message: 'Waiting for confirmation from JazzCash' }; }
  order = await pay.settle(order, result);
  if (order.paymentStatus === 'failed') throw bad(order.payment.message || 'Payment was declined');
  res.status(201).json({ order: publicOrder(order), payment: {
    state: order.paymentStatus === 'paid' ? 'paid' : 'pending', token: payment.pollToken
  } });
}));
// customer and products of a quote request or an export order: any country, and no shop prices
const exportCustomer = (c) => {
  const customer = { name: str(c?.name, 80), email: str(c?.email, 120).toLowerCase(), phone: str(c?.phone, 30).replace(/[^\d+]/g, ''), address: str(c?.address, 250), city: str(c?.city, 80), country: str(c?.country, 60) };
  if (!customer.name || !customer.country) throw bad('Please enter the name and the country');
  if (!customer.email && !customer.phone) throw bad('Please enter a phone number or an email');
  if (customer.email && !emailOk(customer.email)) throw bad('Please enter a valid email');
  customer.phone = customer.phone.replace(/^00/, '+');
  if (/^pakistan$/i.test(customer.country)) customer.phone = customer.phone.replace(/^0/, '+92');
  if (customer.phone && (customer.phone[0] === '0' || customer.phone.replace(/\D/g, '').length < 8)) throw bad('Please enter the full phone number with the country code, e.g. +971501234567');
  return customer;
};
const exportItems = (list) => {
  const items = (Array.isArray(list) ? list : []).slice(0, 50).map((i) => ({ name: str(i?.name, 100), qty: Math.min(1000000, Math.max(1, parseInt(i?.qty, 10) || 1)), details: str(i?.details, 200) })).filter((i) => i.name);
  if (!items.length) throw bad('Please add at least one product');
  return items;
};
const manualOrder = (customer, items, eta) => ({ manual: true, history: [{ status: 'pending', at: now() }], number: orderNumber(), userId: null, customer, items: items.map((i) => ({ name: i.name, color: i.details, qty: i.qty, price: 0 })),
  subtotal: 0, discount: 0, couponCode: '', couponId: '', shipping: 0, total: 0, paymentMethod: 'quote', paymentRef: '', paymentStatus: 'unpaid', status: 'pending', eta: cleanEta(eta), updates: [], createdAt: now() });
// An order agreed outside the shop (a quote, an export shipment). It has no prices and takes no stock: it gives the customer an order number to follow.
r.post('/orders/manual', requireAdmin, wrap(async (req, res) => {
  const order = await orders.add(manualOrder(exportCustomer(req.body.customer), exportItems(req.body.items), req.body.eta));
  mail.shipmentUpdate(order, { title: 'Order confirmed' });
  res.status(201).json({ order });
}));
r.get('/orders/:id/pay-status', wrap(async (req, res) => {
  const o = await orders.get(req.params.id);
  if (!o || !o.payment || o.payment.pollToken !== req.query.token) throw bad('Order not found', 404);
  const cur = await pay.check(o);
  res.json({ state: cur.paymentStatus === 'awaiting' ? 'pending' : cur.paymentStatus === 'paid' ? 'paid' : 'failed', message: cur.payment.message || '', number: cur.number, total: cur.total });
}));
r.post('/orders/:id/recheck', requireAdmin, wrap(async (req, res) => {
  const o = await orders.get(req.params.id);
  if (!o) throw bad('Order not found', 404);
  res.json({ order: await pay.check(o) });
}));
r.get('/track', wrap(async (req, res) => {          // guests can follow an order with order number + phone number or email
  const number = str(req.query.number, 40).toUpperCase(), contact = str(req.query.contact, 120);
  if (!number || !contact) throw bad('Enter your order number and the mobile number or email used for the order');
  const o = await orders.find('number', number);
  if (!o || !sameContact(o.customer, contact)) throw bad('We could not find an order with these details. Please check and try again.', 404);
  res.json({ order: { number: o.number, status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod, createdAt: o.createdAt, total: o.total, city: o.customer.city, country: o.customer.country || '',
    manual: !!o.manual, eta: o.eta || '', updates: o.updates || [],
    items: o.items.map((i) => ({ name: i.name, color: i.color || '', qty: i.qty, image: i.image, gift: i.gift || '', giftImage: i.giftImage || '' })), tracking: o.tracking || null, history: o.history || [{ status: 'pending', at: o.createdAt }] } });
}));
r.get('/orders/mine', requireAuth, wrap(async (req, res) => {
  const list = (await orders.where('userId', req.auth.uid)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders: list });
}));
const ORDERS_SHOWN = 200;      // the orders page starts with the newest ones, so it does not read every order from the database each time
r.get('/orders', requireAdmin, wrap(async (req, res) => {
  const all = req.query.all === '1', list = all ? await orders.all() : await orders.latest('createdAt', ORDERS_SHOWN);
  res.json({ orders: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), more: !all && list.length === ORDERS_SHOWN });
}));
r.put('/orders/:id', requireAdmin, wrap(async (req, res) => {
  const b = req.body;
  if (b.status !== undefined && !STATUSES.includes(b.status)) throw bad('Invalid status');
  if (b.paymentStatus !== undefined && !PAY_STATUSES.includes(b.paymentStatus)) throw bad('Invalid payment status');
  let tracking;
  if (b.tracking !== undefined) {
    const t = b.tracking || {}, url = str(t.url, 300);
    if (url && !/^https?:\/\//i.test(url)) throw bad('Tracking link must start with https://');
    tracking = { courier: str(t.courier, 40), number: str(t.number, 60), url };
  }
  const updates = b.updates === undefined ? null : cleanUpdates(b.updates);
  const newTracking = (o) => !!tracking?.number && tracking.number !== o.tracking?.number;
  const done = await changeOrder(req.params.id, (o) => {              // cancelling or re-opening also moves the stock
    const patch = { updatedAt: now() };
    if (b.status !== undefined) patch.status = b.status;
    else if (newTracking(o) && o.status === 'processing') patch.status = 'shipped';
    if (patch.status && patch.status !== o.status) patch.history = [...(o.history || [{ status: 'pending', at: o.createdAt }]), { status: patch.status, at: now() }];
    if (b.status === 'delivered' && o.paymentMethod === 'cod') patch.paymentStatus = 'paid';   // cash collected
    if (b.paymentStatus !== undefined) patch.paymentStatus = b.paymentStatus;
    if (tracking) patch.tracking = tracking;
    if (updates) patch.updates = updates;
    if (b.eta !== undefined) patch.eta = cleanEta(b.eta);
    return patch;
  });
  if (!done) throw bad('Order not found', 404);
  const { before: o, after: saved } = done;
  const owner = saved.userId ? await users.get(saved.userId) : null;
  const news = (updates || []).find((u) => !(o.updates || []).some((x) => x.at === u.at && x.title === u.title));
  const wantsMail = !owner || owner.notifications !== false;               // Profile -> Settings -> Email Notifications
  if (wantsMail && saved.status !== o.status) mail.orderStatus(saved, saved.status[0].toUpperCase() + saved.status.slice(1));
  else if (wantsMail && newTracking(o)) mail.trackingAdded(saved);
  else if (wantsMail && news) mail.shipmentUpdate(saved, news);
  else if (wantsMail && saved.paymentStatus === 'paid' && o.paymentStatus !== 'paid') mail.orderStatus(saved, 'Payment received');
  res.json({ order: saved });
}));

/* ---------- Quote requests (customers outside Pakistan and bulk buyers) ---------- */
const QUOTE_STATUSES = ['new', 'quoted', 'ordered', 'closed'];
r.post('/quotes', wrap(async (req, res) => {
  const customer = { ...exportCustomer(req.body.customer), company: str(req.body.customer?.company, 100) };
  const quote = await quotes.add({ number: 'ZZQ-' + Date.now().toString(36).toUpperCase(), customer, items: exportItems(req.body.items), message: str(req.body.message, 2000), status: 'new', note: '', createdAt: now() });
  mail.quoteReceived(quote);
  res.status(201).json({ number: quote.number });
}));
r.get('/quotes', requireAdmin, wrap(async (_req, res) => res.json({ quotes: (await quotes.all()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })));
r.get('/quotes/new', requireAdmin, wrap(async (_req, res) => res.json({ count: (await quotes.where('status', 'new')).length })));      // the number in the admin menu
r.put('/quotes/:id', requireAdmin, wrap(async (req, res) => {
  if (!QUOTE_STATUSES.includes(req.body.status)) throw bad('Invalid status');
  if (!(await quotes.get(req.params.id))) throw bad('Quote request not found', 404);
  res.json({ quote: await quotes.update(req.params.id, { status: req.body.status, note: str(req.body.note, 2000), updatedAt: now() }) });
}));
r.post('/quotes/:id/order', requireAdmin, wrap(async (req, res) => {          // price agreed: the request becomes an export order the customer can track (once only)
  const order = await db.transaction(async (t) => {
    const q = await t.get('quotes', req.params.id); if (!q) throw bad('Quote request not found', 404);
    if (q.orderNumber) throw bad(`This request is already order ${q.orderNumber}`);
    const o = t.add('orders', manualOrder(q.customer, q.items));
    t.update('quotes', q.id, { status: 'ordered', orderNumber: o.number, updatedAt: now() });
    return o;
  });
  mail.shipmentUpdate(order, { title: 'Order confirmed' });
  res.status(201).json({ order });
}));
r.delete('/quotes/:id', requireAdmin, wrap(async (req, res) => { await quotes.remove(req.params.id); res.json({ ok: true }); }));

/* ---------- Customers, messages, stats (admin) ---------- */
r.get('/customers', requireAdmin, wrap(async (_req, res) => {
  const [us, os] = await Promise.all([users.all(), orders.all()]);
  const list = us.filter((u) => u.role !== 'admin').map((u) => {
    const mine = os.filter((o) => o.userId === u.id && o.status !== 'cancelled');
    return { ...publicUser(u), orders: mine.length, spent: mine.reduce((s, o) => s + o.total, 0) };
  }).sort((a, b) => String(b.createdAt).localeCompare(a.createdAt));
  res.json({ customers: list });
}));

r.post('/contact', wrap(async (req, res) => {
  const m = { name: str(req.body.name, 80), email: str(req.body.email, 120), message: str(req.body.message, 2000) };
  if (!m.name || !emailOk(m.email) || !m.message) return res.status(400).json({ error: 'Fill in all fields with a valid email' });
  await messages.add({ ...m, read: false, createdAt: now() });
  mail.contactMessage(m);
  res.status(201).json({ ok: true });
}));
r.post('/subscribe', wrap(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (!emailOk(email)) return res.status(400).json({ error: 'Please enter a valid email address' });
  if (await subscribers.find('email', email)) return res.status(200).json({ ok: true, already: true });
  // one-time welcome coupon for each new subscriber
  const cfg = (await getSettings()).store, SUB_COUPON_PERCENT = cfg.subPercent, SUB_COUPON_DAYS = cfg.subDays;   // set in Admin -> Settings
  let code = '';
  for (let i = 0; i < 5 && cfg.subEnabled && !code; i++) {
    const c = 'WELCOME-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    if (!(await coupons.find('code', c))) code = c;
  }
  const expiresAt = new Date(Date.now() + SUB_COUPON_DAYS * 864e5).toISOString().slice(0, 10);
  if (code) await coupons.add({ code, type: 'percent', value: SUB_COUPON_PERCENT, minOrder: 0, maxUses: 1, expiresAt, active: true, used: 0, createdAt: now(), source: 'subscribe' });
  await subscribers.add({ email, coupon: code, createdAt: now() });
  mail.welcomeSubscriber(email, code ? { code, percent: SUB_COUPON_PERCENT, expiresAt } : null);
  res.status(201).json({ ok: true, coupon: code, percent: SUB_COUPON_PERCENT });
}));
r.get('/subscribers', requireAdmin, wrap(async (_req, res) => res.json({ subscribers: (await subscribers.all()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })));
r.delete('/subscribers/:id', requireAdmin, wrap(async (req, res) => { await subscribers.remove(req.params.id); res.json({ ok: true }); }));
r.get('/messages', requireAdmin, wrap(async (_req, res) => res.json({ messages: (await messages.all()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })));
r.get('/messages/unread', requireAdmin, wrap(async (_req, res) => res.json({ count: (await messages.where('read', false)).length })));      // the number in the admin menu
r.put('/messages/:id', requireAdmin, wrap(async (req, res) => res.json({ message: await messages.update(req.params.id, { read: !!req.body.read }) })));
r.delete('/messages/:id', requireAdmin, wrap(async (req, res) => { await messages.remove(req.params.id); res.json({ ok: true }); }));

r.post('/visit', wrap(async (req, res) => { visits.hit(req.body, req.headers['user-agent']); res.status(204).end(); }));

r.get('/stats', requireAdmin, wrap(async (_req, res) => {
  const [os, ps, us, ms] = await Promise.all([orders.all(), products.all(), users.all(), messages.all()]);
  const valid = os.filter((o) => o.status !== 'cancelled');
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toISOString().slice(0, 10); });
  const daily = days.map((d) => ({ date: d, revenue: valid.filter((o) => o.createdAt.slice(0, 10) === d).reduce((s, o) => s + o.total, 0), orders: valid.filter((o) => o.createdAt.slice(0, 10) === d).length }));
  const sold = {}; valid.forEach((o) => o.items.forEach((i) => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
  res.json({
    revenue: valid.reduce((s, o) => s + o.total, 0), orders: os.length, pending: os.filter((o) => o.status === 'pending').length,
    customers: us.filter((u) => u.role !== 'admin').length, products: ps.length, lowStock: ps.filter((p) => p.stock <= 5).map((p) => ({ id: p.id, name: p.name, stock: p.stock })),
    visitors: await visits.summary(),
    unreadMessages: ms.filter((m) => !m.read).length, verifying: os.filter((o) => o.paymentStatus === 'verifying' && o.status !== 'cancelled').length, daily,
    topProducts: Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, qty]) => ({ name, qty })),
    recentOrders: os.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
  });
}));

module.exports = r;
