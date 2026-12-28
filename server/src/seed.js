if (process.env.NODE_ENV !== 'test') require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { isDeepStrictEqual } = require('node:util');
const { migrateStoreCopy } = require('./store-copy-migration');
const db = require('./db');
const { addCollectionDetails, addCollectionPhotography } = require('./category-catalog');
const seedProducts = require('../data/seed-products.json');

// Retire only an untouched local demo. Edited products, real orders and Firebase shops are preserved.
async function oldDemo() {
  if (db.mode !== 'local-file') return false;
  const ps = await db.col('products').all();
  if (ps.length !== seedProducts.length || (await db.col('orders').latest('createdAt', 1)).length) return false;
  const byId = new Map(ps.map(({ createdAt, ...p }) => [p.id, p]));
  return seedProducts.every((p) => isDeepStrictEqual(byId.get(p.id), p));
}

async function seed({ force = false } = {}) {
  if (force) {
    for (const p of seedProducts) await db.col('products').add({ ...p, createdAt: new Date().toISOString() }, p.id);
  }
  await db.transaction(async (t) => {
    if (await t.get('migrations', 'leather-categories-v1')) return;
    const demo = !force && await oldDemo();
    const settings = await t.get('settings', 'store');
    const groups = {
      'Leather Garments': ['Men Jackets', 'Women Jackets', 'Coats', 'Vests'],
      'Leather Goods': ['Bags', 'Wallets', 'Belts', 'Accessories', 'Shoes']
    };
    const rows = [];
    for (const [group, names] of Object.entries(groups)) {
      for (const name of names) {
        const id = name.toLowerCase().replace(/ /g, '-');
        rows.push({ id, name, group, existing: await t.get('categories', id) });
      }
    }
    if (demo) {
      const oldCategories = [['men', 'Men', "Men's Collection"], ['ladies', 'Ladies', 'Ladies Collection'], ['couple', 'Couple Watches', 'Couple Watches'], ['new', 'New Arrivals', 'New Arrivals'], ['best', 'Best Sellers', 'Best Sellers']];
      const defaults = [];
      for (const [i, [id, name, title]] of oldCategories.entries()) {
        const c = await t.get('categories', id);
        if (isDeepStrictEqual(c, { id, name, title, order: i + 1, active: true })) defaults.push(id);
      }
      for (const p of seedProducts) t.update('products', p.id, { active: false });
      for (const id of defaults) t.update('categories', id, { active: false });
    }
    if (settings) {
      const copy = migrateStoreCopy(settings);
      if (Object.keys(copy).length) t.update('settings', 'store', copy);
    }
    for (const [i, { id, name, group, existing }] of rows.entries()) {
      const image = 'img/categories/' + id + '.webp';
      if (!existing) t.add('categories', { name, title: name, group, image, order: i + 1, active: true, asMain: true, asCheck: false }, id);
      else if (existing.image === undefined) t.update('categories', id, { image });
    }
    t.add('migrations', { appliedAt: new Date().toISOString() }, 'leather-categories-v1');
  });
  await addCollectionDetails(db);
  await addCollectionPhotography(db);
  const coupons = db.col('coupons');
  if ((await coupons.all()).length === 0) {
    await coupons.add({ code: 'WELCOME10', type: 'percent', value: 10, minOrder: 3000, maxUses: 0, expiresAt: '', active: true, used: 0, createdAt: new Date().toISOString() });
    console.log('Sample coupon WELCOME10 created (10% off) — edit or delete it in Admin → Coupons');
  }
  const users = db.col('users');
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  if (!(await users.find('email', email))) {
    const pw = process.env.ADMIN_PASSWORD || 'admin123';
    await users.add({ name: 'Admin', email, passwordHash: await bcrypt.hash(pw, 10), role: 'admin', createdAt: new Date().toISOString() });
    console.log(`Admin created: ${email}` + (process.env.ADMIN_PASSWORD ? '' : '  (default password admin123 — set ADMIN_PASSWORD in .env!)'));
  }
}
module.exports = seed;
if (require.main === module) seed({ force: process.argv.includes('--force') }).then(() => process.exit(0));
