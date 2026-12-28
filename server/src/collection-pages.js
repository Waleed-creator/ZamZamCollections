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

const quoteHref = (item) => '/request-quote?item=' + encodeURIComponent(item);
const productImage = (p) => p.image || p.colors?.find((color) => color.stock > 0 && color.image)?.image || p.colors?.find((color) => color.image)?.image;

function styleCard(item, { reference, groupTitle, whatsapp }, index) {
  const link = reference ? quoteHref(item.name) : '/product/' + encodeURIComponent(item.id);
  const image = productImage(item);
  const description = item.subtitle || item.description;
  const stock = item.stock > 0 ? 'In stock' : 'Sold out';
  const prices = item.colors?.length ? item.colors.map((color) => color.price || item.price) : [item.price];
  const lowest = Math.min(...prices);
  const priceLabel = lowest > 0 ? (prices.some((price) => price > lowest) ? 'From Rs. ' : 'Rs. ') + lowest.toLocaleString('en-PK') : '';
  const enquiry = `Hello, I’m interested in ${item.name} from ${groupTitle}.` + (item.sku ? ' SKU: ' + item.sku + '.' : '');
  return `<li><article class="style-card">
    <a class="style-photo${reference ? ' reference-photo' : ''}" href="${esc(link)}" aria-label="${esc(item.name)}">
      ${image ? `<img src="${photo(image)}" alt="" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async">` : ''}
      ${reference ? '' : `<span class="style-stock">${stock}</span>`}
    </a>
    <div class="style-info"><h3><a href="${esc(link)}">${esc(item.name)}</a></h3>
      ${description ? `<p>${esc(description)}</p>` : ''}
      ${!reference && priceLabel ? `<span class="style-price">${priceLabel}</span>` : ''}
      <div class="style-actions">
        <a class="style-details" href="${esc(link)}" aria-label="${reference ? 'Enquire about' : 'View details for'} ${esc(item.name)}">${reference ? 'Enquire' : 'View details'} ${arrow}</a>
        ${whatsapp ? `<a class="style-whatsapp" href="https://wa.me/${whatsapp}?text=${esc(encodeURIComponent(enquiry))}" target="_blank" rel="noopener" aria-label="Ask about ${esc(item.name)} on WhatsApp">WhatsApp</a>` : ''}
      </div>
    </div></article></li>`;
}

function detail(c, products, store = {}) {
  const items = products.filter((p) => includesProduct(c.id, p));
  const reference = items.length === 0;
  const styles = reference ? (c.references || []) : items;
  const groupTitle = titleOf(c), title = esc(groupTitle);
  const banner = c.banner || c.image || productImage(items[0] || {}) || styles.find((style) => style.image)?.image;
  const unit = reference ? 'design reference' : 'style';
  const count = styles.length + ' ' + unit + (styles.length === 1 ? '' : 's');
  const whatsapp = String(store.whatsapp || '').replace(/\D/g, '');
  return `<article class="collection-page">
    <nav class="collection-width collection-trail" aria-label="Breadcrumb"><a href="/collections">Collections</a><span aria-hidden="true">/</span><span aria-current="page">${title}</span></nav>
    <header class="collection-banner${c.banner ? '' : ' portrait-cover'}">
      ${banner ? `<img src="${photo(banner)}" alt="" fetchpriority="high">` : ''}
      <div class="collection-width"><div class="collection-heading">
        ${c.group ? `<p class="collection-family">${esc(c.group)}</p>` : ''}
        <h1>${title}</h1>${c.description ? `<p class="collection-lead">${esc(c.description)}</p>` : ''}
      </div></div>
    </header>
    <section class="collection-width collection-styles" aria-labelledby="collection-count">
      <div class="collection-toolbar"><h2 id="collection-count">${styles.length ? count : 'Style enquiries'}</h2>
        <a href="${esc(quoteHref(groupTitle))}">Request a quote <span aria-hidden="true">↗</span></a></div>
      ${styles.length ? `<ul class="style-grid">${styles.map((item, i) => styleCard(item, { reference, groupTitle, whatsapp }, i)).join('')}</ul>` :
        '<p class="collection-empty">Ask about designs, sizes and finishes for this collection.</p>'}
    </section></article>`;
}

function collectionPage({ title, description, canonical, body }) {
  const values = { TITLE: esc(title), DESCRIPTION: esc(description), CANONICAL: esc(canonical), BODY: body };
  return template.replace(/<!--(TITLE|DESCRIPTION|CANONICAL|BODY)-->/g, (_, key) => values[key]);
}

module.exports = { directory, detail, collectionPage, href, esc };
