if (process.env.NODE_ENV !== 'test') require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const QRCode = require('qrcode');
const path = require('path');
const db = require('./db');
const fs = require('fs');
const seed = require('./seed');
const { env } = require('./config');
const { themeCss } = require('./theme');
const redirects = require('./redirects');
const collections = require('./collection-pages');
const { esc } = collections;
const { getSettings, HERO_DEFAULTS, collectionLayout } = require('./settings');
const CT = require('./content');

const safe = (fn) => (req, res, next) => fn(req, res, next).catch(next);      // a database error answers with an error instead of leaving the visitor waiting
const ROOT = path.join(__dirname, '..', '..');           // the website folder
const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '400kb' }));

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts, try again later' } }));
app.use('/api/contact', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: 'Too many messages, try again later' } }));
app.post('/api/quotes', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: 'Too many requests, please try again later or message us on WhatsApp' } }));
app.use('/api/subscribe', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: 'Too many attempts, try again later' } }));
app.use('/api/track', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Too many attempts, try again later' } }));
app.post('/api/orders', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: 'Too many orders from this connection. Please try again in a few minutes or contact us on WhatsApp.' } }));
app.post('/api/coupons/validate', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Too many attempts, try again later' } }));
app.use('/api/visit', rateLimit({ windowMs: 60 * 1000, limit: 60, message: { error: 'Slow down' } }));
app.use('/api', require('./routes'));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Short links created in Admin -> Short links (e.g. /eid-sale -> /product/5)
app.use(async (req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.length < 2 || redirects.isReserved(req.path)) return next();
  try { const r = await redirects.match(req.path); if (r) return res.redirect(r.type || 301, r.to); } catch { /* fall through */ }
  next();
});

// Colours chosen in Admin -> Appearance
app.get('/theme.css', safe(async (_q, res) => { res.type('text/css').set('Cache-Control', 'no-cache').send(await themeCss()); }));

// Clean addresses: /checkout instead of /checkout.html, /admin/orders instead of /admin/orders.html
const ADMIN_PAGES = ['dashboard', 'orders', 'quotes', 'products', 'categories', 'customers', 'coupons', 'reviews', 'messages', 'subscribers', 'appearance', 'contact', 'about', 'policies', 'site', 'links', 'settings'];
app.get(/^\/admin\/([a-z-]+)\.html$/, (req, res) => res.redirect(301, req.params[0] === 'index' ? '/admin/' : '/admin/' + req.params[0]));
app.get('/admin/:page', (req, res, next) => (ADMIN_PAGES.includes(req.params.page) ? res.sendFile(path.join(ROOT, 'admin', req.params.page + '.html')) : next()));
app.get(/^\/(index|policies|checkout|orders|wishlist|track|manufacturing|request-quote|reset-password)\.html$/, (req, res) => res.redirect(301, req.params[0] === 'index' ? '/' : '/' + req.params[0]));

// Serve ONLY the public website folders (never /server, so .env and keys stay private)
// CSS and JS: on your own computer the browser always asks for the newest file, on the live server it keeps them for 10 minutes
['admin', 'assets', 'img', 'uploads'].forEach((d) => app.use('/' + d, express.static(path.join(ROOT, d), { maxAge: d === 'admin' ? 0 : d === 'assets' ? (process.env.NODE_ENV === 'production' ? '10m' : 0) : '7d' })));
const siteUrl = () => (env('SITE_URL') || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');
const page = (f) => (_req, res) => res.sendFile(path.join(ROOT, f));
const indexTpl = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const policiesTpl = fs.readFileSync(path.join(ROOT, 'policies.html'), 'utf8');
// Search-engine title and description edited in Admin -> Site & Footer (only when they differ from the built-in ones)
const seoHtml = (h, site) => {
  if (site && site.seoTitle && site.seoTitle !== CT.SITE_DEFAULTS.seoTitle) {
    const t = esc(site.seoTitle);
    h = h.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${t}</title>`)
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, (_m, a, b) => a + t + b).replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, (_m, a, b) => a + t + b);
  }
  if (site && site.seoDesc && site.seoDesc !== CT.SITE_DEFAULTS.seoDesc) {
    const d = esc(site.seoDesc);
    h = h.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, (_m, a, b) => a + d + b).replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, (_m, a, b) => a + d + b);
  }
  return h;
};
// Loading screen (Admin -> Site & Footer): the line under the logo, and optional own logos for light and dark mode
const loaderHtml = (h, site) => {
  if (!site) return h;
  if (typeof site.loaderText === 'string' && site.loaderText !== CT.SITE_DEFAULTS.loaderText) h = h.replace(/(<div class="loader-sub">)[^<]*(<\/div>)/, (_m, a, b) => a + esc(site.loaderText) + b);
  const url = (u) => { const t = String(u || ''); return /^https?:/i.test(t) ? t : '/' + t.replace(/^\/+/, ''); };
  const one = (sel, u) => `${sel}{background:url("${encodeURI(url(u))}") center/contain no-repeat;-webkit-mask:none;mask:none;aspect-ratio:1}`;
  let css = '';
  if (site.loaderLogoLight) css += one('html .loader-emblem', site.loaderLogoLight);
  if (site.loaderLogoDark) css += one('html[data-theme="dark"] .loader-emblem', site.loaderLogoDark);
  return css ? h.replace('</head>', () => `<style id="loaderCss">${css}</style></head>`) : h;
};
const gsc = () => (env('GOOGLE_SITE_VERIFICATION') ? `<meta name="google-site-verification" content="${env('GOOGLE_SITE_VERIFICATION').replace(/[^\w-]/g, '')}" />` : '');   // Google Search Console
// Home page hero: photos, words and buttons come from Admin -> Appearance
const heroHtml = async () => {
  const { hero: h, store } = await getSettings().catch(() => ({ hero: HERO_DEFAULTS, store: {} }));
  const url = (u) => esc(/^https?:/i.test(u) ? u : '/' + u.replace(/^\/+/, '')), wa = String(store.whatsapp || '').replace(/\D/g, '');
  const href = (l) => { const to = l !== 'whatsapp' ? l : wa && `https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${store.name}, I have a question about your leather products.`)}`; return to && `href="${esc(to)}"${/^https?:/i.test(to) ? ' target="_blank" rel="noopener"' : ''}`; };
  const cut = (u) => (/-cut\.webp$/.test(u) ? ' cut' : '');                                    // the built-in photos have no background, so they get no frame
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
  const btn = (t, l, main) => (!t || !href(l) ? '' : `<a class="hero-btn${main ? ' full' : ''}" ${href(l)}>${l === 'whatsapp' ? '<i class="fab fa-whatsapp" aria-hidden="true"></i>' : ''}<span>${esc(t).replace(/^(.+ )(WhatsApp)$/i, '<span class="hero-long">$1</span>$2')}</span>${main ? arrow : ''}</a>`);
  const lines = h.title.split('\n'), fit = Math.max(0.55, Math.min(1, 13 / Math.max(...lines.map((x) => x.length)))).toFixed(2);       // long lines get a smaller heading
  return `<section class="hero${cut(h.img1) && cut(h.img2) ? ' hero-set' : ''}" id="hero" aria-labelledby="heroTitle"><div class="hero-hide" aria-hidden="true"></div><div class="hero-in"><div class="hero-txt">
      ${h.eyebrow ? `<p class="hero-eye">${esc(h.eyebrow)}</p>` : ''}<h2 id="heroTitle" style="--fit:${fit}">${lines.map((x) => `<span>${esc(x)}</span>`).join(' ')}</h2>${h.text ? `<p class="hero-text">${esc(h.text).replace(/^[^.!?]+[.!?](?= )/, '<b>$&</b>')}</p>` : ''}
      <div class="hero-cta">${btn(h.btn1, h.link1, true)}${btn(h.btn2, h.link2)}</div></div>
    <div class="hero-pics"><figure class="hero-big${cut(h.img1)}"><img src="${url(h.img1)}" alt="${esc(h.alt1)}" fetchpriority="high" /></figure><figure class="hero-small${cut(h.img2)}"><img src="${url(h.img2)}" alt="${esc(h.alt2)}" /></figure>
      ${h.cardTitle && href(h.cardLink) ? `<a class="hero-note" ${href(h.cardLink)}><b>${esc(h.cardTitle)}</b>${h.cardText ? `<span>${esc(h.cardText)}</span>` : ''}${h.cardBtn ? `<u>${esc(h.cardBtn)}</u>` : ''}</a>` : ''}</div></div></section>`;
};
// the strip under the hero (Admin -> Site & Footer)
const FACT_SVG = {
  hide: '<path d="M8.2 2.9C9 4.3 10.4 5 12 5s3-.7 3.8-2.1l4.5 2.6c-1.1 1.7-1.1 3.3 0 4.9.6 1 .6 2.2 0 3.2-1.1 1.6-1.1 3.2 0 4.9l-4.5 2.6C15 19.7 13.6 19 12 19s-3 .7-3.8 2.1l-4.5-2.6c1.1-1.7 1.1-3.3 0-4.9-.6-1-.6-2.2 0-3.2 1.1-1.6 1.1-3.2 0-4.9z"/>',
  needle: '<path d="M21.3 2.7 8.6 15.4M21.3 2.7l-4.2 1.5L7.7 13.6a1.27 1.27 0 0 0 1.8 1.8l9.4-9.4zM8.6 15.4c-2.6 2.6-5.8 1.2-5.8 3.7 0 3.3 7.2 2.6 9.5.3 1.9-1.9 5-2.1 7.7-.4"/>',
  infinity: '<path d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8"/>',
  globe: '<path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16ZM3.3 7l8.7 5 8.7-5M12 22V12"/>',
};
const factsHtml = async () => {
  const { facts } = (await getSettings().catch(() => ({ site: CT.SITE_DEFAULTS }))).site;
  return facts.length ? `<section class="facts" aria-label="Why buy from us"><ul>${facts.map((f) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${FACT_SVG[f.icon]}</svg><div><b>${esc(f.title)}</b>${f.text ? `<span>${esc(f.text)}</span>` : ''}</div></li>`).join('')}</ul></section>` : '';
};
app.get('/', async (_q, res) => {
  let directory = '<a href="/collections">Browse collections</a>', list = '';
  try {
    const [cats, products, layout] = await Promise.all([db.col('categories').all(), db.col('products').all(), collectionLayout()]);
    const visible = products.filter((p) => p.active !== false);
    directory = collections.directory(cats, visible, { ...layout, onHome: true });
    if (visible.length) list = '<noscript><ul>' + visible.slice(0, 80).map((p) => `<li><a href="/product/${esc(p.id)}">${esc(p.name)}</a></li>`).join('') + '</ul></noscript>';
  } catch { /* retain the directory link while the catalog is unavailable */ }
  const hero = await heroHtml(), facts = await factsHtml();
  let html = indexTpl.replace('<!--HERO-->', () => hero).replace('<!--FACTS-->', () => facts);
  try { const site = (await getSettings()).site; html = loaderHtml(seoHtml(html, site), site); } catch { /* built-in title and description stay */ }
  res.type('html').send(html.replace(/__SITE_URL__/g, siteUrl()).replace('<!--GSC-->', gsc()).replace('<!--DIRECTORY-->', () => directory).replace('<!--CATALOG-->', () => list));
});
app.get('/policies', async (_q, res) => {          // the Policies page; wording comes from Admin -> Policies once it has been saved there
  try {
    const st = await getSettings();
    if (st.policies && st.policies.sections.length) {
      const m = (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK');
      const body = CT.renderPolicies(st.store.freeShippingOver > 0 ? st.policies : CT.dropFree(st.policies), { free: m(st.store.freeShippingOver), fee: m(st.store.shippingFee), email: st.store.email, phone: st.store.phone, wa: String(st.store.whatsapp || '').replace(/\D/g, '') });
      return res.type('html').send(policiesTpl.replace(/<!--POL-START-->[\s\S]*?<!--POL-END-->/, () => body));
    }
  } catch { /* fall back to the built-in page */ }
  res.type('html').send(policiesTpl);
});
app.get('/checkout', page('checkout.html'));
app.get('/orders', page('orders.html'));
app.get('/wishlist', page('wishlist.html'));
app.get('/track', page('track.html'));
app.get(['/collections', '/collections/:id'], safe(async (req, res) => {
  const [cats, allProducts] = await Promise.all([db.col('categories').all(), db.col('products').all()]);
  const products = allProducts.filter((p) => p.active !== false);
  const category = req.params.id && cats.find((c) => c.id === req.params.id && c.active !== false);
  if (req.params.id && !category) {
    return res.status(404).type('html').send(collections.collectionPage({
      title: 'Collection unavailable', description: 'Browse the available collections.', canonical: siteUrl() + '/collections',
      body: '<div class="cl-detail"><h1>Collection unavailable</h1><a class="cl-back" href="/collections">← All collections</a></div>',
    }));
  }
  res.type('html').send(collections.collectionPage({
    title: category ? category.title || category.name : 'Our Collections',
    description: category?.description || 'Explore leather garments, leather goods and custom manufacturing from ZamZam Collections.',
    canonical: siteUrl() + (category ? collections.href(category) : '/collections'),
    body: category ? collections.detail(category, products, (await getSettings()).store) : collections.directory(cats, products, await collectionLayout()),
  }));
}));
app.get('/manufacturing', page('manufacturing.html'));
app.get('/request-quote', page('request-quote.html'));
app.get('/reset-password', page('reset-password.html'));
app.get('/favicon.svg', page('favicon.svg'));
app.get('/favicon.ico', page('img/brand/favicon.ico'));

// Product photos saved in the database. Kept in memory after the first request so Firestore is not read again and again.
const mediaCache = new Map(); let mediaBytes = 0;
app.get('/media/:id', async (req, res) => {
  let m = mediaCache.get(req.params.id);
  if (!m) {
    const doc = await db.col('images').get(req.params.id).catch(() => null);
    if (!doc) return res.status(404).end();
    m = { type: doc.type, buf: Buffer.from(doc.data, 'base64') };
    mediaCache.set(req.params.id, m); mediaBytes += m.buf.length;
    while (mediaBytes > 50 * 1024 * 1024) { const k = mediaCache.keys().next().value; mediaBytes -= mediaCache.get(k).buf.length; mediaCache.delete(k); }
  }
  res.set({ 'Content-Type': m.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }).send(m.buf);
});
// QR code that opens the website (printed on order slips). Always points to the store's own address.
let qrSvg = null;
app.get('/qr.svg', async (_q, res) => {
  qrSvg = qrSvg || await QRCode.toString(siteUrl() + '/', { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(qrSvg);
});
app.get('/robots.txt', (_q, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /checkout\nDisallow: /orders\nDisallow: /wishlist\nDisallow: /reset-password\nSitemap: ${siteUrl()}/sitemap.xml\n`));

const skuOf = (p) => (p.sku && !/noda/i.test(p.sku) ? p.sku : 'ZZC-' + String(p.id).replace(/\D/g, '').padStart(3, '0'));
const abs = (img) => (/^https?:/.test(img) ? img : `${siteUrl()}/${encodeURI(String(img || '').replace(/^\//, ''))}`);

app.get('/sitemap.xml', safe(async (_q, res) => {
  const list = (await db.col('products').all()).filter((p) => p.active !== false);
  const u = (loc, pr, ch, last) => `<url><loc>${esc(loc)}</loc>${last ? `<lastmod>${esc(String(last).slice(0, 10))}</lastmod>` : ''}<changefreq>${ch}</changefreq><priority>${pr}</priority></url>`;
  const categories = (await db.col('categories').all()).filter((c) => c.active !== false);
  const urls = [u(`${siteUrl()}/`, '1.0', 'daily'), u(`${siteUrl()}/collections`, '0.9', 'weekly'), ...categories.map((c) => u(siteUrl() + collections.href(c), '0.7', 'weekly')), u(`${siteUrl()}/policies`, '0.4', 'monthly'), u(`${siteUrl()}/track`, '0.3', 'monthly'), u(`${siteUrl()}/manufacturing`, '0.6', 'monthly'), u(`${siteUrl()}/request-quote`, '0.6', 'monthly'), ...list.map((p) => u(`${siteUrl()}/product/${p.id}`, '0.8', 'weekly', p.updatedAt || p.createdAt))];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
}));

// Product page: server fills in title/description/social preview/structured data so Google and WhatsApp can read it
const productTpl = fs.readFileSync(path.join(ROOT, 'product.html'), 'utf8');
app.get('/product/:id', safe(async (req, res) => {
  const p = await db.col('products').get(req.params.id);
  if (!p || p.active === false) return res.status(404).type('html').send(productTpl.replace('<!--SEO-->', '<title>Product not found | ZamZam Collections</title><meta name="robots" content="noindex">'));
  const brandName = env('SITE_NAME', 'ZamZam Collections');
  const sale = p.comparePrice > p.price ? ` Now Rs. ${p.price.toLocaleString('en-PK')} (was Rs. ${p.comparePrice.toLocaleString('en-PK')}).` : '';
  const desc = esc(`${p.description || `${p.name} — from ${brandName}.`}${sale} Cash on Delivery across Pakistan.`.slice(0, 158));
  const url = `${siteUrl()}/product/${p.id}`;
  const rv = (await db.col('reviews').where('productId', p.id)).filter((x) => x.status !== 'pending');   // reviews waiting for approval are not counted
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: [abs(p.image), ...(p.colors || []).map((c) => c.image && abs(c.image)).filter(Boolean)].slice(0, 6), description: p.description || `${p.name}`, sku: skuOf(p), mpn: skuOf(p),
    brand: { '@type': 'Brand', name: brandName }, ...(p.colors?.length ? { color: p.colors.map((c) => c.name).join(', ') } : {}),
    ...(rv.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Math.round(rv.reduce((t, x) => t + x.rating, 0) / rv.length * 10) / 10, reviewCount: rv.length } } : {}),
    offers: { '@type': 'Offer', url, priceCurrency: 'PKR', price: p.price, priceValidUntil: new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10), itemCondition: 'https://schema.org/NewCondition',
      availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', seller: { '@type': 'Organization', name: brandName },
      shippingDetails: { '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'PK' } } } };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl() + '/' }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] };
  const seo = `<title>${esc(p.name)} Price in Pakistan | ${esc(brandName)}</title><meta name="description" content="${desc}">
<link rel="canonical" href="${url}"><meta property="og:type" content="product"><meta property="og:site_name" content="${esc(brandName)}"><meta property="og:title" content="${esc(p.name)} — Rs. ${p.price.toLocaleString('en-PK')}">
<meta property="og:description" content="${desc}"><meta property="og:image" content="${esc(abs(p.image))}"><meta property="og:url" content="${url}">
<meta property="product:price:amount" content="${p.price}"><meta property="product:price:currency" content="PKR"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script><script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, '\\u003c')}</script><script>window.PRODUCT_ID=${JSON.stringify(p.id)};</script>`;
  res.type('html').send(productTpl.replace('<!--SEO-->', seo));
}));

// JSON errors (e.g. oversized uploads) instead of HTML pages
app.use((err, _req, res, _next) => {
  const status = err.code === 'LIMIT_FILE_SIZE' ? 400 : err.status || 500;
  res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 4 MB' : status === 500 ? 'Server error' : 'Invalid request' });
});

const PORT = process.env.PORT || 3000;
const pay = require('./payments');
process.on('unhandledRejection', (e) => console.error('Background error:', e && e.message ? e.message : e));   // e.g. database quota: log it, keep the site running
seed().then(() => app.listen(PORT, process.env.HOST, () => {
  setInterval(() => pay.sweep(), 2 * 60 * 1000);                  // settle wallet payments the customer never came back to
  console.log(`\nZamZam Collections running on http://localhost:${PORT}   (storage: ${db.mode})`);
  console.log(`Admin panel:   http://localhost:${PORT}/admin/\n`);
})).catch((e) => {
  console.error('Store startup failed:', e.message);
  process.exit(1);
});
