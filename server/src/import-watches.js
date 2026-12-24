/* Loads the 60 new watches (and the "Couple Watches" category) into an EXISTING database.
   Safe to run again: watches that are already imported are updated, not duplicated.
     npm run import-watches              -> add / update the 60 watches + couple category
     npm run import-watches -- --hide-old -> also hide the old demo watches (they stay in Admin, just inactive)
   Edit prices, stock and badges afterwards in Admin -> Products. */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('./db');
const list = require('../data/seed-products.json');

(async () => {
  const products = db.col('products'), cats = db.col('categories');
  const existing = await products.all();
  const isNew = (p) => String(p.image || '').startsWith('img/watches/zzc-');
  let next = existing.reduce((m, p) => Math.max(m, parseInt(p.id, 10) || 0), 0);
  let added = 0, updated = 0;
  for (const w of list) {
    const found = existing.find((p) => isNew(p) && p.sku === w.sku);
    if (found) {                                           // keep the owner's own edits to price / stock / badge
      const { price, stock, comparePrice, badge, active, id, ...rest } = w;
      await products.update(found.id, rest); updated++;
    } else {
      next++;
      await products.add({ ...w, id: String(next), createdAt: new Date().toISOString() }, String(next)); added++;
    }
  }
  if (!(await cats.get('couple'))) {
    const all = await cats.all();
    await cats.add({ name: 'Couple Watches', title: 'Couple Watches', order: all.length + 1, active: true }, 'couple');
    console.log('Category "Couple Watches" created');
  }
  if (process.argv.includes('--hide-old')) {
    let n = 0;
    for (const p of await products.all()) if (!isNew(p) && p.active !== false) { await products.update(p.id, { active: false }); n++; }
    console.log(`Hidden ${n} old watches`);
  }
  console.log(`Done: ${added} added, ${updated} updated.`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
