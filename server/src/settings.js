// Store + payment settings. Saved in the database (editable from Admin -> Settings); .env values are only the starting defaults.
const db = require('./db');
const { env } = require('./config');
const col = db.col('settings');
const collectionLayout = async () => ({ separateGroups: (await col.get('collection-layout'))?.separateGroups === true });
const saveCollectionLayout = (separateGroups) => col.update('collection-layout', { separateGroups });
const CT = require('./content');
const PROD = () => process.env.NODE_ENV === 'production';

const THEME_DEFAULTS = {
  light: { accent: '#b08d57', bg: '#faf8f5', surface: '#ffffff', ink: '#14110f' },
  dark: { accent: '#c9a36a', bg: '#0f0d0b', surface: '#1a1714', ink: '#f3efe9' },
};

const CONTACT_DEFAULTS = {
  intro: 'Have a question about an item, your order or delivery? Send us a message or chat on WhatsApp.',
  getTitle: 'Get in Touch', getText: 'We are open 24/7. Reach us any way you like.', followText: 'Follow us for new arrivals, offers & updates',
  formTitle: 'Send us a message', formText: "Fill in the form and we'll get back to you by email.", replyNote: 'We usually reply within 24 hours.',
  topics: ['General question', 'Order or delivery', 'Payment', 'Product or stock', 'Return or exchange', 'Other'],
  quick: [
    { icon: 'track', title: 'Track your order', sub: 'Enter your order number', link: '/track' },
    { icon: 'ship', title: 'Shipping & returns', sub: 'Delivery and return policy', link: '/policies#shipping' },
    { icon: 'pay', title: 'Payment methods', sub: 'COD, JazzCash, Easypaisa, bank', link: '/policies#payments' },
  ],
  faqTitle: 'Frequently asked questions', faqText: "Quick answers to the things customers ask us most. Can't find yours? Message us and we'll help.",
  helpTitle: 'Still need help?', helpText: 'Chat with us on WhatsApp for a quick reply.', helpBtn: 'Chat on WhatsApp',
  faq: [
    { q: 'How can I pay for my order?', a: 'You can pay with Cash on Delivery, JazzCash, Easypaisa or bank transfer. With Cash on Delivery you pay only when the parcel reaches you.' },
    { q: 'Do you deliver all over Pakistan?', a: 'Yes. We deliver to cities across Pakistan.' },
    { q: 'Is delivery free?', a: 'Delivery is free on orders over {free}. For smaller orders the delivery charge is shown at checkout before you pay.' },
    { q: 'How do I track my order?', a: 'Open Track Order, enter your order number and mobile number or email, and you will see where your parcel is.' },
    { q: 'Can I choose the colour of an item?', a: 'Yes. Open the product page and tap a colour. The price and stock are shown for each colour.' },
  ],
};
const QUOTE_DEFAULTS = {
  title: 'Request a Quote',
  intro: 'Buying from outside Pakistan, or in bulk? Tell us what you need and we will send you a price.',
  note: 'We will check your request and reply on WhatsApp or by email.',
};
// Home page hero. The two starting photos are AI-made (FLUX, Apache 2.0) and the leather behind them is a free CC0 picture from rawpixel; the owner's own photos replace them in Admin -> Appearance
const HERO_DEFAULTS = {
  img1: 'img/hero/leather-jackets-cut.webp', alt1: 'Three leather jackets in black, tan and dark brown on wooden hangers', img2: 'img/hero/leather-goods-cut.webp', alt2: 'Brown leather handbag with a pair of leather lace-up shoes, a rolled leather belt and a leather wallet',
  eyebrow: 'Leather garments and goods from Pakistan', title: 'Leather that\ngets better\nwith age',
  text: 'Jackets, coats, bags, shoes, wallets and belts. Buy a single piece with cash on delivery in Pakistan, or ask us for a bulk or export price.',
  btn1: 'View Collection', link1: '#catalog', btn2: 'Ask on WhatsApp', link2: 'whatsapp',
  cardTitle: 'Buying in bulk?', cardText: 'Tell us the product, quantity and country.', cardBtn: 'Request a quote', cardLink: '/request-quote',
};
const defaults = () => ({
  theme: THEME_DEFAULTS,
  about: { img1: '', img2: '', img3: '' },
  hero: HERO_DEFAULTS,
  contact: CONTACT_DEFAULTS,
  quote: QUOTE_DEFAULTS,
  aboutText: CT.ABOUT_TEXT_DEFAULTS,
  policies: null,                        // null = the built-in Policies page until it is edited in Admin
  site: CT.SITE_DEFAULTS,
  store: { name: env('SITE_NAME', 'ZamZam Collections'), phone: env('STORE_PHONE'), email: env('STORE_EMAIL'), address: env('STORE_ADDRESS', 'Pakistan'), whatsapp: env('WHATSAPP_NUMBER').replace(/\D/g, ''),
    hours: env('STORE_HOURS', 'Open 24/7'), facebook: env('SOCIAL_FACEBOOK'), instagram: env('SOCIAL_INSTAGRAM'), tiktok: env('SOCIAL_TIKTOK'),
    shippingFee: Number(env('SHIPPING_FEE', '250')), freeShippingOver: Number(env('FREE_SHIPPING_OVER', '5000')),
    subEnabled: true, subPercent: 5, subDays: 60, waGroup: '', waChannel: '' },
  payments: {
    cod: { enabled: env('COD_ENABLED', 'true') !== 'false' },
    jazzcash: { enabled: !!env('JAZZCASH_NUMBER'), mode: 'manual', account: env('JAZZCASH_NUMBER'), title: env('JAZZCASH_NAME'), merchantId: '', password: '', salt: '', env: 'sandbox', baseUrl: '' },
    easypaisa: { enabled: !!env('EASYPAISA_NUMBER'), account: env('EASYPAISA_NUMBER'), title: env('EASYPAISA_NAME') },
    bank: { enabled: !!(env('BANK_ACCOUNT') || env('BANK_IBAN')), bankName: env('BANK_NAME'), title: env('BANK_TITLE'), account: env('BANK_ACCOUNT'), iban: env('BANK_IBAN') },
  },
});
const merge = (d, s) => { const o = {}; for (const k of Object.keys(d)) o[k] = typeof d[k] === 'object' ? { ...d[k], ...(s?.[k] || {}) } : d[k]; return o; };
const mergeAll = (saved) => ({ aboutText: { ...CT.ABOUT_TEXT_DEFAULTS, ...(saved?.aboutText || {}) }, policies: saved?.policies && Array.isArray(saved.policies.sections) ? saved.policies : null, site: { ...CT.SITE_DEFAULTS, ...(saved?.site || {}) }, contact: { ...CONTACT_DEFAULTS, ...(saved?.contact || {}) }, quote: { ...QUOTE_DEFAULTS, ...(saved?.quote || {}) }, hero: Object.fromEntries(Object.entries(HERO_DEFAULTS).map(([k, v]) => [k, saved?.hero?.[k] ?? v])), about: { ...defaults().about, ...(saved?.about || {}) }, theme: { light: { ...THEME_DEFAULTS.light, ...(saved?.theme?.light || {}) }, dark: { ...THEME_DEFAULTS.dark, ...(saved?.theme?.dark || {}) } }, store: { ...defaults().store, ...(saved?.store || {}) }, payments: Object.fromEntries(Object.entries(defaults().payments).map(([k, v]) => [k, { ...v, ...(saved?.payments?.[k] || {}) }])) });

let cache = null, at = 0;
async function getSettings() {
  if (cache && Date.now() - at < 10000) return cache;
  const saved = await col.get('store');
  cache = mergeAll(saved); at = Date.now();
  // old saved details that still carry a previous brand name are replaced by the current defaults
  const d = defaults().store; for (const k of Object.keys(d)) if (typeof cache.store[k] === 'string' && /noda/i.test(cache.store[k])) cache.store[k] = d[k];
  return cache;
}

const s = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const fbval = (v) => { const t = s(v, 300).trim(); return /^https?:\/\//i.test(t) ? t : handle(t); };   // Facebook: a full page link (share link, profile.php?id=…) is kept exactly as pasted
const handle = (v) => s(v, 100).replace(/^https?:\/\/[^/]+\//i, '').replace(/^@/, '').replace(/\/+$/, '');   // accepts a page name or a full link
async function saveSettings(b) {
  const cur = await getSettings(), st = b.store || {}, p = b.payments || {};
  const keep = (nv, old) => (nv === undefined || nv === '' ? old : s(nv, 200));       // blank secret = keep the saved one
  const hex = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v).toLowerCase() : d);
  const th = (m) => Object.fromEntries(Object.keys(THEME_DEFAULTS[m]).map((k) => [k, hex(b.theme?.[m]?.[k], cur.theme[m][k])]));
  const sp = (k, fn) => (p[k] ? fn(p[k]) : cur.payments[k]);            // a section that is not sent stays as it was
  const img = (v, old) => { if (v === undefined) return old; const t = s(v, 300); return t === '' || /^(\/?(media|img|uploads)\/[\w.\-\/%]+|https?:\/\/\S+)$/i.test(t) ? t : old; };   // About Us photos: empty = use the default photo
  const ab = b.about || {};
  const imgOk = (v) => { const t = s(v, 300); return /^(\/?(media|img|uploads)\/[\w.\-\/%]+|https?:\/\/\S+)$/i.test(t) ? t : ''; };
  const waLink = (v, old, re) => { if (v === undefined) return old; const t = s(v, 200); return t === '' || re.test(t) ? t : old; };   // WhatsApp group / channel invite link: blank clears it, anything that is not a real invite link is ignored
  const linkOk = (v, d) => { const t = s(v, 200); return /^(\/(?!\/)|#|https?:\/\/)\S*$/i.test(t) ? t : d; };
  const ICONS = ['track', 'ship', 'pay', 'help', 'return', 'gift'];
  const list = (arr, n, len) => (Array.isArray(arr) ? arr : []).map((x) => s(x, len)).filter(Boolean).slice(0, n);
  const contactClean = (c) => ({
    intro: s(c.intro, 260), getTitle: s(c.getTitle, 60), getText: s(c.getText, 200), followText: s(c.followText, 120),
    formTitle: s(c.formTitle, 60), formText: s(c.formText, 200), replyNote: s(c.replyNote, 120),
    topics: list(c.topics, 10, 50),
    quick: (Array.isArray(c.quick) ? c.quick : []).slice(0, 4).map((x) => ({ icon: ICONS.includes(x?.icon) ? x.icon : 'help', title: s(x?.title, 40), sub: s(x?.sub, 70), link: linkOk(x?.link, '#contact') })).filter((x) => x.title),
    faqTitle: s(c.faqTitle, 80), faqText: s(c.faqText, 260), helpTitle: s(c.helpTitle, 60), helpText: s(c.helpText, 160), helpBtn: s(c.helpBtn, 40),
    faq: (Array.isArray(c.faq) ? c.faq : []).slice(0, 15).map((x) => ({ q: s(x?.q, 160), a: s(x?.a, 900) })).filter((x) => x.q && x.a),
  });
  const heroClean = (h) => {                                           // an empty button, card or text is left out on the page; photos and heading always have one
    const link = (v, d) => (/^whatsapp$/i.test(s(v)) ? 'whatsapp' : linkOk(v, d)), D = HERO_DEFAULTS;
    return { img1: imgOk(h.img1) || D.img1, alt1: s(h.alt1, 120), img2: imgOk(h.img2) || D.img2, alt2: s(h.alt2, 120), eyebrow: s(h.eyebrow, 80),
      title: list(s(h.title, 200).split('\n'), 4, 40).join('\n') || D.title, text: s(h.text, 260),
      btn1: s(h.btn1, 30), link1: link(h.link1, D.link1), btn2: s(h.btn2, 30), link2: link(h.link2, D.link2),
      cardTitle: s(h.cardTitle, 40), cardText: s(h.cardText, 90), cardBtn: s(h.cardBtn, 30), cardLink: link(h.cardLink, D.cardLink) };
  };
  const next = {
    aboutText: !b.aboutText ? cur.aboutText : { ...CT.ABOUT_TEXT_DEFAULTS, ...CT.cleanAbout(b.aboutText) },
    policies: !b.policies ? cur.policies : CT.cleanPolicies(b.policies),
    site: !b.site ? cur.site : { ...CT.SITE_DEFAULTS, ...CT.cleanSite(b.site) },
    contact: !b.contact ? cur.contact : { ...CONTACT_DEFAULTS, ...contactClean(b.contact) },
    quote: !b.quote ? cur.quote : { title: s(b.quote.title, 80) || QUOTE_DEFAULTS.title, intro: s(b.quote.intro, 300) || QUOTE_DEFAULTS.intro, note: s(b.quote.note, 200) || QUOTE_DEFAULTS.note },
    hero: !b.hero ? cur.hero : heroClean(b.hero),
    about: !b.about ? cur.about : { img1: img(ab.img1, cur.about.img1), img2: img(ab.img2, cur.about.img2), img3: img(ab.img3, cur.about.img3) },
    theme: b.theme ? { light: th('light'), dark: th('dark') } : cur.theme,
    store: !b.store ? cur.store : { name: s(st.name, 60) || cur.store.name, phone: s(st.phone, 40), email: s(st.email, 120), address: s(st.address, 250), whatsapp: s(st.whatsapp, 20).replace(/\D/g, ''),
      hours: s(st.hours, 80), facebook: fbval(st.facebook), instagram: handle(st.instagram), tiktok: handle(st.tiktok),
      shippingFee: Math.max(0, Number(st.shippingFee) || 0), freeShippingOver: Math.max(0, Number(st.freeShippingOver) || 0),
      subEnabled: st.subEnabled === undefined ? cur.store.subEnabled : (st.subEnabled === true || st.subEnabled === 'true'),
      subPercent: st.subPercent === undefined ? cur.store.subPercent : Math.min(100, Math.max(1, Number(st.subPercent) || cur.store.subPercent)),
      subDays: st.subDays === undefined ? cur.store.subDays : Math.min(3650, Math.max(1, Math.round(Number(st.subDays)) || cur.store.subDays)),
      waGroup: waLink(st.waGroup, cur.store.waGroup, /^https:\/\/chat\.whatsapp\.com\/[\w\-?=&%.\/]+$/i), waChannel: waLink(st.waChannel, cur.store.waChannel, /^https:\/\/(www\.)?whatsapp\.com\/channel\/[\w\-?=&%.\/]+$/i) },
    payments: {
      cod: sp('cod', (x) => ({ enabled: x.enabled !== false })),
      jazzcash: sp('jazzcash', (x) => ({ enabled: !!x.enabled, mode: x.mode === 'direct' ? 'direct' : 'manual', account: s(x.account, 30), title: s(x.title, 80),
        merchantId: s(x.merchantId, 60), password: keep(x.password, cur.payments.jazzcash.password), salt: keep(x.salt, cur.payments.jazzcash.salt),
        env: ['sandbox', 'live', 'mock'].includes(x.env) ? x.env : 'sandbox', baseUrl: s(x.baseUrl, 200) })),
      easypaisa: sp('easypaisa', (x) => ({ enabled: !!x.enabled, account: s(x.account, 30), title: s(x.title, 80) })),
      bank: sp('bank', (x) => ({ enabled: !!x.enabled, bankName: s(x.bankName, 80), title: s(x.title, 80), account: s(x.account, 40), iban: s(x.iban, 40) })),
    },
  };
  await col.add(next, 'store'); cache = null;
  return getSettings();
}
const masked = (st) => { const j = st.payments.jazzcash; return { ...st, themeDefaults: THEME_DEFAULTS, heroDefaults: HERO_DEFAULTS, contactDefaults: CONTACT_DEFAULTS, aboutTextDefaults: CT.ABOUT_TEXT_DEFAULTS, policyDefaults: CT.POLICY_DEFAULTS, siteDefaults: CT.SITE_DEFAULTS, icons: CT.ICONS, factIcons: CT.FACT_ICONS, payments: { ...st.payments, jazzcash: { ...j, password: '', salt: '', hasPassword: !!j.password, hasSalt: !!j.salt } }, production: PROD() }; };

function directReady(j) {
  if (!j.enabled || j.mode !== 'direct') return false;
  if (j.env === 'mock') return !PROD();                         // simulated payments are never offered on a production server
  return !!(j.merchantId && j.password && j.salt);
}
function methods(st) {
  const list = [], P = st.payments;
  if (P.cod.enabled) list.push({ id: 'cod', label: 'Cash on Delivery', icon: 'fa-money-bill-wave', mode: 'cod', needsRef: false, note: 'Pay in cash when your order arrives.' });
  const j = P.jazzcash;
  if (directReady(j)) list.push({ id: 'jazzcash', label: 'JazzCash', icon: 'fa-mobile-alt', mode: 'direct', needsRef: false, test: j.env === 'mock', note: 'Enter your JazzCash mobile number. You will get a prompt on your phone — approve it with your JazzCash MPIN.' });
  else if (j.enabled && j.account) list.push({ id: 'jazzcash', label: 'JazzCash', icon: 'fa-mobile-alt', mode: 'manual', needsRef: true, account: j.account, title: j.title, note: 'Send the total amount to this JazzCash account, then enter the Transaction ID (TID) below.' });
  const e = P.easypaisa;
  if (e.enabled && e.account) list.push({ id: 'easypaisa', label: 'Easypaisa', icon: 'fa-mobile-alt', mode: 'manual', needsRef: true, account: e.account, title: e.title, note: 'Send the total amount to this Easypaisa account, then enter the Transaction ID (TID) below.' });
  const b = P.bank;
  if (b.enabled && (b.account || b.iban)) list.push({ id: 'bank', label: 'Bank Transfer', icon: 'fa-university', mode: 'manual', needsRef: true, account: [b.bankName, b.account, b.iban].filter(Boolean).join(' | '), title: b.title, note: 'Transfer the total amount to this bank account, then enter the transaction reference number below.' });
  return list;
}
async function paymentMethods(st) { return methods(st || await getSettings()); }
async function publicConfig() {
  const st = await getSettings();
  const c = { ...st.store, about: st.about, aboutText: st.aboutText, site: st.site, contact: st.contact, quote: st.quote, currency: 'PKR', payments: methods(st) };
  return st.store.freeShippingOver > 0 ? c : CT.dropFree(c);
}
module.exports = { CONTACT_DEFAULTS, THEME_DEFAULTS, HERO_DEFAULTS, getSettings, saveSettings, masked, paymentMethods, publicConfig, collectionLayout, saveCollectionLayout };
