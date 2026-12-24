require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const db = require('./db');
const seedProducts = require('../data/seed-products.json');

async function seed({ force = false } = {}) {
  const products = db.col('products');
  if (force || (db.mode === 'local-file' && (await products.all()).length === 0)) {   // sample watches are for testing only: a real (Firebase) store starts empty
    for (const p of seedProducts) await products.add({ ...p, createdAt: new Date().toISOString() }, p.id);
    console.log(`Seeded ${seedProducts.length} products`);
  }
  const cats = db.col('categories');
  if (db.mode === 'local-file' && (await cats.all()).length === 0) {      // for the sample watches; a real store's categories are made in Admin
    const base = [['men', 'Men', "Men's Collection"], ['ladies', 'Ladies', 'Ladies Collection'], ['couple', 'Couple Watches', 'Couple Watches'], ['new', 'New Arrivals', 'New Arrivals'], ['best', 'Best Sellers', 'Best Sellers']];
    for (let i = 0; i < base.length; i++) await cats.add({ name: base[i][1], title: base[i][2], order: i + 1, active: true }, base[i][0]);
    console.log('Created the 4 starting categories');
  }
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
