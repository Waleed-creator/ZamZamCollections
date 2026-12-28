const fs = require('node:fs');
const path = require('node:path');
const { sortCategories, includesProduct } = require('./category-catalog');
const template = fs.readFileSync(path.join(__dirname, '../../collections.html'), 'utf8');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const href = (c) => '/collections/' + encodeURIComponent(c.id);
const arrow = '<span class="cl-arrow" aria-hidden="true">→</span>';
const titleOf = (c) => c.title || c.name;
function photo(src) {
  const url = /^(https?:\/\/|\/)/i.test(src) ? src : '/' + src;
  // The original square stock photo can still be in a visitor's browser cache.
  return esc(url === '/img/categories/laptop-bags.webp' ? url + '?v=2' : url);
}
const catImage = (c, products) => c.image || products.find((p) => includesProduct(c.id, p) && p.image)?.image;

// Always reserve the same photo frame, including while an admin is preparing a new category.
function catalogCard(link, image, title, description, anchor = '') {
  return `<li${anchor ? ` id="${esc(anchor)}"` : ''}><a class="cl-card" href="${esc(link)}">
    <span class="cl-photo" aria-hidden="true">${image ? `<img src="${photo(image)}" alt="" loading="lazy" decoding="async">` : ''}</span>
    <span class="cl-caption"><span class="cl-name">${esc(title)}</span>
      ${description ? `<span class="cl-description">${esc(description)}</span>` : ''}
      ${arrow}</span></a></li>`;
}

function directory(categories, products, { onHome = false, separateGroups = false } = {}) {
  const groups = new Map([['Leather Garments', []], ['Leather Goods', []]]);
  for (const c of sortCategories(categories.filter((c) => c.active !== false && c.asMain !== false))) {
    const group = c.group || 'More Collections';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(c);
  }
  const heading = onHome ? 'h2' : 'h1';
  const subheading = onHome ? 'h3' : 'h2';
  const sections = [...groups].filter(([, cats]) => cats.length).map(([name, cats], index) => {
    const id = 'collection-group-' + (index + 1);
    const cards = cats.map((c, i) => catalogCard(href(c), catImage(c, products), titleOf(c), c.description,
      !separateGroups && i === 0 ? id : '')).join('');
    if (!separateGroups) return cards;
    return `<section class="cl-group" id="${id}" aria-labelledby="${id}-title">
      <div class="cl-group-head"><${subheading} class="cl-group-title" id="${id}-title">${esc(name)}</${subheading}></div>
      <ul class="cl-grid">${cards}</ul></section>`;
  }).join('');
  return `<section class="cl-directory" aria-labelledby="collections-title">
    <${heading} class="cl-title" id="collections-title"><span>${onHome ? '<a href="/collections">Our Collections</a>' : 'Our Collections'}</span></${heading}>
    ${separateGroups || !sections ? sections : `<ul class="cl-grid">${sections}</ul>`}
    <a class="cl-workshop" href="/manufacturing">
      <img src="/img/hero/leather-workshop.webp" alt="" width="1380" height="460" loading="lazy">
      <div><${subheading}>Custom Manufacturing</${subheading}><p>Private label, bulk production and custom leather goods for brands and buyers.</p>
      <span class="cl-link">Explore manufacturing ${arrow}</span></div></a>
  </section>`;
}

function detail(c, products) {
  const items = products.filter((p) => includesProduct(c.id, p));
  const img = catImage(c, items);
  const title = esc(titleOf(c));
  return `<article class="cl-detail"><nav class="cl-crumb" aria-label="Breadcrumb"><a href="/collections">Collections</a><span aria-hidden="true"> / </span>${title}</nav>
    <div class="cl-intro">${img ? `<img class="cl-cover" src="${photo(img)}" alt="${title}">` : ''}
      <div>${c.group ? `<p class="cl-group-label">${esc(c.group)}</p>` : ''}<h1>${title}</h1>
      ${c.description ? `<p class="cl-lead">${esc(c.description)}</p>` : ''}
      <p class="cl-enquiry">${items.length ? 'Ask about sizes, finishes or bulk quantities.' : 'Enquire about sizes, finishes, quantities and pricing for this collection.'}</p>
      <a class="cl-button" href="/request-quote?item=${esc(encodeURIComponent(titleOf(c)))}">Request a quote ${arrow}</a></div></div>
    ${items.length ? `<section class="cl-group"><div class="cl-group-head"><h2 class="cl-group-title">Products</h2></div>
      <ul class="cl-grid">${items.map((p) => catalogCard('/product/' + encodeURIComponent(p.id), p.image, p.name,
        `Rs. ${Number(p.price).toLocaleString('en-PK')}${p.stock <= 0 ? ' · Sold out' : ''}`)).join('')}</ul></section>` : ''}
    <a class="cl-back" href="/collections">← All collections</a></article>`;
}

function collectionPage({ title, description, canonical, body }) {
  const values = { TITLE: esc(title), DESCRIPTION: esc(description), CANONICAL: esc(canonical), BODY: body };
  return template.replace(/<!--(TITLE|DESCRIPTION|CANONICAL|BODY)-->/g, (_, key) => values[key]);
}

module.exports = { directory, detail, collectionPage, href, esc };
