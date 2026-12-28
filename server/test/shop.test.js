// Starts the real server on a temporary local database (never Firebase, never e-mail) and checks orders, stock, coupons and sign-in.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const PORT = 3900 + Math.floor(Math.random() * 90), API = `http://localhost:${PORT}/api`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zzc-test-'));
let server, log = '', admin, ip = 0;

// every call comes from its own address, so the order limit does not get in the way (it has its own test)
async function call(method, url, body, { token, from = `10.0.${ip >> 8}.${ip++ & 255}` } = {}) {
  const r = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': from, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}
const asAdmin = (method, url, body) => call(method, url, body, { token: admin });
const customer = { name: 'Test', email: 'test@example.com', phone: '03001234567', address: 'Street 1', city: 'Lahore' };
const order = (productId, qty = 1, x = {}, opt) => call('POST', '/orders', { customer, items: [{ productId, qty, color: x.color }], paymentMethod: x.pay || 'cod', couponCode: x.coupon, payer: x.payer }, opt);
const watch = async (b) => (await asAdmin('POST', '/products', { name: 'Watch', price: 1000, category: 'men-jackets', ...b })).product.id;
const product = async (id) => (await call('GET', '/products/' + id)).product;
const setOrder = (id, b) => asAdmin('PUT', '/orders/' + id, b);
const coupon = async (code) => (await asAdmin('GET', '/coupons')).coupons.find((c) => c.code === code);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wallet = { pay: 'jazzcash', payer: { mobile: '03001234560', cnic: '123456' } };      // simulated wallet: a number ending in 0 is declined after 4 seconds
const settle = async (o) => { await sleep(4300); return call('GET', `/orders/${o.order.id}/pay-status?token=${o.payment.token}`); };

before(async () => {
  server = spawn(process.execPath, ['-r', path.join(__dirname, 'slow-db.js'), path.join(__dirname, '..', 'src', 'index.js')], { env: {
    PATH: process.env.PATH, NODE_ENV: 'test', PORT, DB_FILE: path.join(dir, 'db.json'), JWT_SECRET: 'test', ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'test-admin', SITE_URL: '',
    FIREBASE_SERVICE_ACCOUNT: '', FIREBASE_PROJECT_ID: '', SMTP_HOST: '' } });      // empty values win over the real .env
  server.stdout.on('data', (d) => { log += d; }); server.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 100 && !log.includes('running on'); i++) await sleep(100);
  assert.match(log, /storage: local-file/, log);
  admin = (await call('POST', '/auth/login', { email: 'admin@example.com', password: 'test-admin' })).token;
  await asAdmin('PUT', '/settings', { payments: { jazzcash: { enabled: true, mode: 'direct', env: 'mock' } } });
});
after(() => { server.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('the last watch is sold only once', async () => {
  const id = await watch({ stock: 1 });
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => order(id)));
  assert.equal(all.filter((r) => r.status === 201).length, 1);
  assert.equal((await product(id)).stock, 0);
});
test('a watch listed twice in one cart cannot pass the stock check', async () => {
  const id = await watch({ stock: 5 });
  const r = await call('POST', '/orders', { customer, items: [{ productId: id, qty: 4, color: 'a' }, { productId: id, qty: 4, color: 'b' }], paymentMethod: 'cod' });
  assert.equal(r.status, 400); assert.equal((await product(id)).stock, 5);
});
test('a one-use coupon works once, and a failed order does not use it up', async () => {
  await asAdmin('POST', '/coupons', { code: 'ONCE', type: 'percent', value: 50, maxUses: 1 });
  const id = await watch({ stock: 9 });
  assert.equal((await order(id, 50, { coupon: 'ONCE' })).status, 400);
  assert.equal((await coupon('ONCE')).used, 0);
  const all = await Promise.all([1, 2, 3, 4].map(() => order(id, 1, { coupon: 'ONCE' })));
  assert.equal(all.filter((r) => r.status === 201).length, 1);
  assert.equal((await product(id)).stock, 8);
});
test('cancel gives stock back, re-opening takes it again', async () => {
  const id = await watch({ stock: 10 }), o = (await order(id, 4)).order;
  await setOrder(o.id, { status: 'cancelled' }); assert.equal((await product(id)).stock, 10);
  await setOrder(o.id, { status: 'cancelled' }); assert.equal((await product(id)).stock, 10);
  await setOrder(o.id, { status: 'processing' }); assert.equal((await product(id)).stock, 6);
  await setOrder(o.id, { status: 'cancelled' }); await asAdmin('PUT', '/products/' + id, { stock: 2 });
  const r = await setOrder(o.id, { status: 'pending' });
  assert.equal(r.status, 400); assert.match(r.error, /Only 2 left/);
});
test('declined wallet payment: the colour and the coupon come back', async () => {
  await asAdmin('POST', '/coupons', { code: 'WALLET', type: 'fixed', value: 100, maxUses: 1 });
  const id = await watch({ colors: [{ name: 'Black', stock: 5 }, { name: 'Gold', stock: 5 }] });
  const o = await order(id, 2, { ...wallet, color: 'Black', coupon: 'WALLET' });
  assert.equal((await product(id)).colors[0].stock, 3); assert.equal((await coupon('WALLET')).used, 1);
  assert.equal((await settle(o)).state, 'failed');
  const p = await product(id);
  assert.deepEqual([p.stock, p.colors[0].stock, p.colors[1].stock], [10, 5, 5]); assert.equal((await coupon('WALLET')).used, 0);
});
test('order cancelled while the wallet payment is open: stock comes back once', async () => {
  const id = await watch({ stock: 10 }), o = await order(id, 3, wallet);
  await setOrder(o.order.id, { status: 'cancelled' });
  await settle(o); assert.equal((await product(id)).stock, 10);
});
test('delivery charge: 0 = never free, otherwise free from the amount', async () => {
  const id = await watch({ stock: 50 }), store = (await asAdmin('GET', '/settings')).settings.store;
  assert.equal((await order(id, 1)).order.shipping, 250); assert.equal((await order(id, 5)).order.shipping, 0);
  assert.match(JSON.stringify(await call('GET', '/config')), /\{free\}/);
  await asAdmin('PUT', '/settings', { store: { ...store, freeShippingOver: 0 } });
  assert.equal((await order(id, 5)).order.shipping, 250);
  const cfg = await call('GET', '/config');
  assert.doesNotMatch(JSON.stringify(cfg), /\{free\}/);
  await asAdmin('PUT', '/settings', { store });
});
test('admin order update: tracking ships it, delivery marks COD as paid', async () => {
  const o = (await order(await watch({ stock: 5 }))).order;
  await setOrder(o.id, { status: 'processing' });
  assert.equal((await setOrder(o.id, { tracking: { courier: 'TCS', number: '123' } })).order.status, 'shipped');
  const done = (await setOrder(o.id, { status: 'delivered' })).order;
  assert.equal(done.paymentStatus, 'paid'); assert.equal(done.history.length, 4);
  assert.equal((await setOrder('nope', { status: 'delivered' })).status, 404);
});
test('export order: only admin makes it, the customer follows every step by phone or email', async () => {
  const body = { customer: { name: 'Sara', country: 'UAE', city: 'Dubai', phone: '+971 50 123 4567', email: 'Sara@Example.com' }, items: [{ name: 'Leather jacket', qty: 200 }, { name: '' }], eta: '2027-02-10' };
  assert.equal((await call('POST', '/orders/manual', body)).status, 401);
  assert.equal((await asAdmin('POST', '/orders/manual', { ...body, customer: { name: 'Sara', country: 'UAE' } })).status, 400);
  const o = (await asAdmin('POST', '/orders/manual', body)).order;
  assert.deepEqual(o.items, [{ name: 'Leather jacket', color: '', qty: 200, price: 0 }]);
  const updates = [{ title: 'Left Pakistan', place: 'Karachi', at: '2027-01-20T10:00:00Z' }, { title: 'Customs clearance', place: 'Dubai', at: '2027-01-25T10:00:00Z' }, { title: ' ' }];
  await setOrder(o.id, { updates, tracking: { courier: 'DHL', number: '99' }, status: 'shipped' });
  const track = (contact) => call('GET', `/track?number=${o.number}&contact=${encodeURIComponent(contact)}`);
  for (const c of ['+971501234567', '00971 50 1234567', '0501234567', 'sara@example.com']) assert.equal((await track(c)).status, 200, c);
  for (const c of ['0501234568', '4567', 'other@example.com', '@']) assert.equal((await track(c)).status, 404, c);
  const seen = (await track('sara@example.com')).order;
  assert.deepEqual([seen.updates.map((u) => u.title), seen.eta, seen.country, seen.tracking.number, seen.customer], [['Customs clearance', 'Left Pakistan'], '2027-02-10', 'UAE', '99', undefined]);
  await setOrder(o.id, { paymentStatus: 'paid' }); assert.equal((await track('0501234567')).order.updates.length, 2);
  assert.equal((await setOrder(o.id, { status: 'cancelled' })).order.status, 'cancelled');
});
test('quote request: anyone sends it, only admin reads it, it becomes one export order', async () => {
  const from = '203.0.113.20', body = { customer: { name: 'Ali', company: 'Ali Trading', country: 'UAE', phone: '00971 50 7654321' }, items: [{ name: 'Belts', qty: 500, details: 'Black, 110 cm' }], message: 'With our logo' };
  const send = (b) => call('POST', '/quotes', b, { from });
  for (const bad of [{ ...body, items: [] }, { ...body, customer: { name: 'Ali', country: 'UAE' } }, { ...body, customer: { ...body.customer, phone: '0507654321' } }, { ...body, customer: { ...body.customer, country: '' } }, {}]) assert.equal((await send(bad)).status, 400);
  const sent = await send({ ...body, status: 'ordered', note: 'x' });
  assert.deepEqual([sent.status, /^ZZQ-/.test(sent.number)], [201, true]);
  for (const [m, p] of [['GET', '/quotes'], ['GET', '/quotes/new'], ['PUT', '/quotes/x'], ['POST', '/quotes/x/order'], ['DELETE', '/quotes/x']]) assert.equal((await call(m, p, m === 'GET' ? null : {})).status, 401, m + p);
  const find = async () => (await asAdmin('GET', '/quotes')).quotes.find((x) => x.number === sent.number), q = await find();
  assert.deepEqual([q.status, q.note, q.customer.phone, q.items[0].details, (await asAdmin('GET', '/quotes/new')).count], ['new', '', '+971507654321', 'Black, 110 cm', 1]);
  assert.equal((await asAdmin('PUT', '/quotes/' + q.id, { status: 'nope' })).status, 400);
  assert.equal((await asAdmin('PUT', '/quotes/' + q.id, { status: 'quoted', note: 'USD 4 each' })).quote.note, 'USD 4 each');
  const made = await Promise.all([1, 2, 3].map(() => asAdmin('POST', `/quotes/${q.id}/order`, {})));
  assert.deepEqual(made.map((r) => r.status).sort(), [201, 400, 400]);
  const o = made.find((r) => r.order).order;
  assert.deepEqual([(await find()).status, (await find()).orderNumber, o.items[0].color, o.total], ['ordered', o.number, 'Black, 110 cm', 0]);
  const seen = await call('GET', `/track?number=${o.number}&contact=0507654321`);
  assert.equal(seen.status, 200); assert.doesNotMatch(JSON.stringify(seen), /USD 4/);
  assert.equal((await asAdmin('DELETE', '/quotes/' + q.id)).status, 200); assert.equal(await find(), undefined);
  await asAdmin('PUT', '/settings', { quote: { title: 'Ask for a price', intro: '' } });
  const cfg = (await call('GET', '/config')).quote; assert.equal(cfg.title, 'Ask for a price'); assert.ok(cfg.intro && cfg.note);
  let last; for (let i = 0; i < 12; i++) last = await send(body); assert.equal(last.status, 429);
});
test('home page hero: shown from the settings, changed in Admin, nothing unsafe gets in', async () => {
  const home = async () => (await (await fetch(`http://localhost:${PORT}/`)).text()).match(/<section class="hero[ "][\s\S]*?<\/section>/)[0];
  await asAdmin('PUT', '/settings', { store: { whatsapp: '+92 300 1112223' } });
  const first = await home();
  assert.match(first, /<span>Leather that<\/span>/); assert.match(first, /src="\/img\/hero\/leather-jackets-cut\.webp"/); assert.match(first, /href="https:\/\/wa\.me\/923001112223\?text=/);
  const { hero } = (await asAdmin('GET', '/settings')).settings;
  await asAdmin('PUT', '/settings', { hero: { ...hero, title: 'Bags\n\n<b>Belts</b>', img1: 'javascript:alert(1)', img2: '/uploads/new.webp', link1: 'javascript:alert(1)', btn2: '', cardTitle: '' } });
  const next = await home();
  assert.match(next, /<span>Bags<\/span> <span>&lt;b&gt;Belts&lt;\/b&gt;<\/span>/); assert.match(next, /src="\/img\/hero\/leather-jackets-cut\.webp"/); assert.match(next, /src="\/uploads\/new\.webp"/);
  assert.match(next, /class="hero-btn full" href="#catalog"/); assert.doesNotMatch(next, /javascript:|wa\.me|hero-note/);
  assert.match(first, /class="hero hero-set"/); assert.match(next, /class="hero" /);   // both built-in photos make one joined set; an own photo gets the framed look
  assert.equal((await call('PUT', '/settings', { hero })).status, 401);
});
test('strip under the hero: shown from the settings, changed in Admin, hidden when empty', async () => {
  const strip = async () => ((await (await fetch(`http://localhost:${PORT}/`)).text()).match(/<section class="facts"[\s\S]*?<\/section>/) || [''])[0];
  const first = await strip(), { site } = (await asAdmin('GET', '/settings')).settings;
  assert.equal(first.match(/<li><svg/g).length, 4); assert.match(first, /<b>Premium Leather<\/b>/);
  await asAdmin('PUT', '/settings', { site: { ...site, facts: [{ icon: 'constructor', title: '<i>New</i>', text: '' }, { icon: 'box', title: ' ' }] } });
  const next = await strip();
  assert.match(next, /<b>&lt;i&gt;New&lt;\/i&gt;<\/b><\/div><\/li><\/ul>/); assert.equal(next.match(/<path/g).length, 1);
  await asAdmin('PUT', '/settings', { site: { ...site, facts: [] } });
  assert.equal(await strip(), '');
});
test('a shop order can be tracked with 0300, +92300 or the email', async () => {
  const o = (await order(await watch({ stock: 2 }))).order;
  for (const c of ['03001234567', '+92 300 1234567', 'test@example.com']) assert.equal((await call('GET', `/track?number=${o.number}&contact=${encodeURIComponent(c)}`)).status, 200, c);
});
test('orders and coupon guesses are limited per connection', async () => {
  const id = await watch({ stock: 99 }), from = '203.0.113.9';
  const o = []; for (let i = 0; i < 22; i++) o.push((await order(id, 1, {}, { from })).status);
  assert.deepEqual([o.filter((s) => s === 201).length, o.at(-1)], [20, 429]);
  const c = await Promise.all([...Array(32)].map(() => call('POST', '/coupons/validate', { code: 'GUESS', subtotal: 1 }, { from })));
  assert.equal(c.filter((r) => r.status === 429).length, 2);
});
test('a password reset signs out older sessions', async () => {
  const email = 'user@example.com';
  await call('POST', '/auth/register', { name: 'User', email, password: 'first-pass' });
  const { token } = await call('POST', '/auth/login', { email, password: 'first-pass' });
  assert.equal((await call('GET', '/auth/me', null, { token })).status, 200);
  assert.equal((await call('GET', '/orders', null, { token })).status, 403);
  await sleep(1100);
  await call('POST', '/auth/forgot', { email }); await sleep(200);
  const link = decodeURIComponent(log.match(/reset-password\?token=(\S+)/)[1]);
  assert.equal((await call('POST', '/auth/reset', { token: link, password: 'second-pass' })).status, 200);
  assert.equal((await call('GET', '/auth/me', null, { token })).status, 401);
  assert.equal((await call('POST', '/auth/reset', { token: link, password: 'third-pass' })).status, 400);
  const again = await call('POST', '/auth/login', { email, password: 'second-pass' });
  assert.equal((await call('GET', '/auth/me', null, { token: again.token })).status, 200);
});
test('admin lists and public pages answer; private files do not', async () => {
  assert.equal((await asAdmin('GET', '/orders')).more, false);
  assert.equal((await call('GET', '/orders')).status, 401);
  await call('POST', '/contact', { name: 'A', email: 'a@example.com', message: 'Hi' });
  assert.equal((await asAdmin('GET', '/messages/unread')).count, 1);
  assert.equal((await asAdmin('GET', '/stats')).status, 200);
  const stocked = await watch({ stock: 1 });
  for (const p of ['/', '/product/' + stocked, '/policies', '/checkout', '/track', '/manufacturing', '/request-quote', '/sitemap.xml', '/theme.css', '/admin/orders', '/admin/quotes']) assert.equal((await fetch(`http://localhost:${PORT}${p}`)).status, 200, p);
  for (const p of ['/.env', '/server/.env', '/server/src/db.js', '/product/99999']) assert.equal((await fetch(`http://localhost:${PORT}${p}`)).status, 404, p);
});

test('checkout keeps large quantities, rejects invalid quantities and preserves stock on stale edits', async () => {
  const id = await watch({ colors: [{ name: 'Brown', stock: 150 }] });
  const o = await order(id, 120, { color: 'Brown' });
  assert.equal(o.status, 201);
  assert.deepEqual([o.order.items[0].qty, o.order.total], [120, 120000]);
  await asAdmin('PUT', '/products/' + id, { description: 'New description' });
  assert.equal((await product(id)).stock, 30);
  const stale = await asAdmin('PUT', '/products/' + id, {
    expectedInventory: { stock: 150, colors: [['Brown', 150]] }, colors: [{ name: 'Brown', stock: 145 }]
  });
  assert.equal(stale.status, 409);
  assert.equal((await product(id)).colors[0].stock, 30);
  for (const n of [0, -1, 1.2, 'oops']) assert.equal((await order(id, n, { color: 'Brown' })).status, 400);
  const tooMany = await call('POST', '/orders', { customer, paymentMethod: 'cod', items: Array.from({ length: 51 }, () => ({ productId: id, qty: 1, color: 'Brown' })) });
  assert.equal(tooMany.status, 400);
  assert.equal((await product(id)).stock, 30);
});

test('an interrupted wallet charge keeps its reference and stock until inquiry confirms the payment', async () => {
  const http = require('node:http');
  let chargedRef, durable, inquiryRef, confirmed = false;
  const gateway = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const fields = JSON.parse(Buffer.concat(chunks).toString());
    if (req.url.endsWith('/DoMWalletTransaction')) {
      chargedRef = fields.pp_TxnRefNo;
      const data = JSON.parse(fs.readFileSync(path.join(dir, 'db.json')));
      durable = Object.values(data.orders).some((o) => o.payment?.txnRef === chargedRef && o.paymentStatus === 'awaiting');
      req.socket.destroy();
      return;
    }
    inquiryRef = fields.pp_TxnRefNo;
    res.end(JSON.stringify({ pp_Status: confirmed ? 'Completed' : 'Pending' }));
  });
  await new Promise((resolve) => gateway.listen(0, '127.0.0.1', resolve));
  const settings = (jazzcash) => asAdmin('PUT', '/settings', { payments: { jazzcash } });
  try {
    await settings({ enabled: true, mode: 'direct', env: 'sandbox', merchantId: 'fixture', password: 'fixture', salt: 'fixture', baseUrl: 'http://127.0.0.1:' + gateway.address().port });
    const id = await watch({ stock: 2 }), result = await order(id, 1, wallet);
    assert.ok(durable); assert.equal(result.payment.state, 'pending');
    const poll = () => call('GET', '/orders/' + result.order.id + '/pay-status?token=' + result.payment.token);
    assert.equal((await poll()).state, 'pending');
    assert.equal(inquiryRef, chargedRef);
    assert.equal((await product(id)).stock, 1);
    confirmed = true;
    assert.equal((await poll()).state, 'paid');
    assert.equal((await poll()).state, 'paid');
    assert.equal((await product(id)).stock, 1);
  } finally {
    await settings({ enabled: true, mode: 'direct', env: 'mock' });
    await new Promise((resolve) => gateway.close(resolve));
  }
});

test('collection directory, category pages and editable captions follow the active catalog', async () => {
  const { categories } = await call('GET', '/categories');
  assert.equal(categories.length, 11);
  const base = new URL(API).origin;
  const page = async (path) => (await fetch(base + path)).text();
  const directory = await page('/collections');
  for (const cat of categories) {
    assert.ok(directory.includes('href="/collections/' + cat.id + '"'));
    assert.ok(directory.includes(cat.description));
  }
  assert.ok((await page('/')).includes('href="/collections/laptop-bags"'));
  assert.ok((await page('/sitemap.xml')).includes('/collections/motorcycle-jackets</loc>'));
  assert.equal((await fetch(base + '/collections/missing')).status, 404);
  const empty = await page('/collections/laptop-bags');
  assert.match(empty, /<h1>Laptop Bags<\/h1>/);
  assert.match(empty, /request-quote\?item=Laptop%20Bags/);
  const id = await watch({ name: 'Test travel bag', category: 'bags', collections: ['laptop-bags'] });
  const laptopCount = (data) => data.categories.find((c) => c.id === 'laptop-bags').productCount;
  const beforeCount = laptopCount({ categories });
  assert.equal(laptopCount(await call('GET', '/categories')), beforeCount + 1);
  const adminCount = laptopCount(await asAdmin('GET', '/categories'));
  for (const slug of ['bags', 'laptop-bags']) assert.ok((await page('/collections/' + slug)).includes('href="/product/' + id + '"'));
  await asAdmin('PUT', '/products/' + id, { active: false });
  assert.equal(laptopCount(await call('GET', '/categories')), beforeCount);
  assert.equal(laptopCount(await asAdmin('GET', '/categories')), adminCount);
  assert.ok(!(await page('/collections/laptop-bags')).includes('href="/product/' + id + '"'));
  await asAdmin('PUT', '/categories/laptop-bags', { active: false });
  assert.equal((await fetch(base + '/collections/laptop-bags')).status, 404);
  assert.ok(!(await page('/collections')).includes('href="/collections/laptop-bags"'));
  for (const cat of categories) assert.equal((await fetch(API.replace('/api', '/') + cat.image)).status, 200);
  const update = await asAdmin('PUT', '/categories/vests', { image: '/img/categories/coats.webp', description: 'A lined layering piece.' });
  assert.equal(update.category.image, '/img/categories/coats.webp');
  assert.ok((await page('/collections/vests')).includes('A lined layering piece.'));
  assert.equal((await call('GET', '/categories')).categories.find((c) => c.id === 'vests').image, '/img/categories/coats.webp');
});

test('the storefront layout follows Admin and new categories stay with their group', async () => {
  assert.equal((await asAdmin('GET', '/collection-layout')).separateGroups, false);
  assert.equal((await call('PUT', '/collection-layout', { separateGroups: true })).status, 401);
  assert.equal((await asAdmin('PUT', '/collection-layout', { separateGroups: 'yes' })).status, 400);
  const add = (name, group) => asAdmin('POST', '/categories', { name, group });
  const goods = (await add('Document cases', 'Leather Goods')).category.id;
  const garments = (await add('Shearling coats', 'Leather Garments')).category.id;
  const base = new URL(API).origin;
  for (const separateGroups of [false, true, false]) {
    assert.equal((await asAdmin('PUT', '/collection-layout', { separateGroups })).separateGroups, separateGroups);
    for (const path of ['/', '/collections']) {
      const html = await (await fetch(base + path)).text();
      const directory = html.split('class="cl-directory"')[1].split('class="cl-workshop"')[0];
      assert.equal((directory.match(/class="cl-grid"/g) || []).length, separateGroups ? 2 : 1);
      const headings = [...directory.matchAll(/class="cl-group-title"[^>]*>([^<]+)/g)].map((m) => m[1]);
      assert.deepEqual(headings, separateGroups ? ['Leather Garments', 'Leather Goods'] : []);
      const ids = [...directory.matchAll(/class="cl-card" href="\/collections\/([^"]+)"/g)].map((m) => m[1]);
      assert.ok(ids.includes(garments) && ids.includes('bags'));
      assert.ok(ids.indexOf(garments) < ids.indexOf('bags'));
      assert.equal(ids.at(-1), goods);
      assert.equal(new Set(ids).size, ids.length);
      assert.doesNotMatch(directory, /href="#collection-group-/);
    }
  }
});

test('category banners and enquiry references are editable and actual stock takes priority', async () => {
  const base = new URL(API).origin;
  const page = async (id) => (await fetch(base + '/collections/' + id)).text();
  const { categories } = await asAdmin('GET', '/categories');
  for (const cat of categories.filter((c) => c.banner?.startsWith('img/collections/'))) {
    assert.equal(cat.references.length, 3);
    for (const src of [cat.banner, ...cat.references.map((ref) => ref.image)]) {
      const res = await fetch(base + '/' + src);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/webp');
      await res.arrayBuffer();
    }
  }
  const name = 'Sample document case';
  const reference = { name, description: 'Two handles', image: '/img/categories/bags.webp' };
  const { category } = await asAdmin('POST', '/categories', { name: 'Travel cases', group: 'Leather Goods', references: [reference], banner: reference.image });
  let html = await page(category.id);
  assert.match(html, /1 design reference/);
  assert.ok(html.includes('/request-quote?item=Sample%20document%20case'));
  assert.doesNotMatch(html, /class="style-stock"/);
  const productId = await watch({ name: 'Live case', category: category.id, stock: 2 });
  html = await page(category.id);
  assert.match(html, /1 style</);
  assert.match(html, /class="style-stock">In stock/);
  assert.ok(html.includes('href="/product/' + productId + '"'));
  assert.ok(!html.includes(name));
  await asAdmin('PUT', '/products/' + productId, { stock: 0 });
  assert.match(await page(category.id), /class="style-stock">Sold out/);
  await asAdmin('PUT', '/products/' + productId, { active: false });
  assert.ok((await page(category.id)).includes(name));
  assert.equal((await asAdmin('PUT', '/categories/' + category.id, { references: [{ name }] })).status, 400);
  await asAdmin('PUT', '/categories/' + category.id, { banner: '', references: [] });
  html = await page(category.id);
  assert.match(html, /Style enquiries/);
  assert.ok(!html.includes(name));
});
