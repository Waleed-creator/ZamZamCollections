const collectionCopy = [
  ['men-jackets', 'Men Jackets', 'Men’s Leather Jackets', 'Clean cuts for everyday wear.'],
  ['women-jackets', 'Women Jackets', 'Women’s Leather Jackets', 'Soft leather with refined detailing.'],
  ['motorcycle-jackets', 'Motorcycle Jackets', 'Motorcycle Jackets', 'Rider-inspired cuts with durable panels.'],
  ['coats', 'Coats', 'Coats', 'Long silhouettes with a tailored finish.'],
  ['vests', 'Vests', 'Vests', 'Light layers in supple leather.'],
  ['bags', 'Bags', 'Leather Bags', 'Structured styles for daily carry.'],
  ['laptop-bags', 'Laptop Bags', 'Laptop Bags', 'Padded compartments for work essentials.'],
  ['wallets', 'Wallets', 'Leather Wallets', 'Slim profiles with precise stitching.'],
  ['belts', 'Belts', 'Belts', 'Solid buckles and clean leather edges.'],
  ['accessories', 'Accessories', 'Accessories', 'Finishing touches in soft leather.'],
  ['shoes', 'Shoes', 'Shoes', 'Polished leather with classic lines.'],
];

const sortCategories = (list) => list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(b.name));
const includesProduct = (categoryId, product) => product.category === categoryId || (product.collections || []).includes(categoryId);

async function addCollectionDetails(db) {
  await db.transaction(async (t) => {
    const migration = 'collection-directory-v1';
    if (await t.get('migrations', migration)) return;
    const existing = new Map();
    for (const [id] of collectionCopy) existing.set(id, await t.get('categories', id));
    const additions = {
      'motorcycle-jackets': { group: 'Leather Garments', order: (existing.get('women-jackets')?.order ?? 2) + 0.5 },
      'laptop-bags': { group: 'Leather Goods', order: (existing.get('bags')?.order ?? 5) + 0.5 },
    };
    for (const [id, name, title, description] of collectionCopy) {
      const current = existing.get(id);
      if (!current) {
        if (additions[id]) t.add('categories', { name, title, description, ...additions[id], image: 'img/categories/' + id + '.webp', active: true, asMain: true, asCheck: false }, id);
        continue;
      }
      const patch = {};
      if (current.description === undefined) patch.description = description;
      if (current.name === name && current.title === name && name !== title) patch.title = title;
      if (Object.keys(patch).length) t.update('categories', id, patch);
    }
    t.add('migrations', { appliedAt: new Date().toISOString() }, migration);
  });
}

async function addCollectionPhotography(db) {
  const designs = require('../data/collection-designs.json');
  await db.transaction(async (t) => {
    const migration = 'collection-photography-v1';
    if (await t.get('migrations', migration)) return;
    const categories = await Promise.all(Object.keys(designs).map((id) => t.get('categories', id)));
    for (const c of categories) {
      if (!c) continue;
      const folder = 'img/collections/' + c.id;
      const patch = {};
      if (c.banner === undefined && c.image === 'img/categories/' + c.id + '.webp') patch.banner = folder + '/banner.webp';
      if (c.references === undefined) {
        patch.references = designs[c.id].map(([name, description], i) => ({ name, description, image: folder + '/style-' + (i + 1) + '.webp' }));
      }
      if (Object.keys(patch).length) t.update('categories', c.id, patch);
    }
    t.add('migrations', { appliedAt: new Date().toISOString() }, migration);
  });
}

module.exports = { addCollectionDetails, addCollectionPhotography, includesProduct, sortCategories };
