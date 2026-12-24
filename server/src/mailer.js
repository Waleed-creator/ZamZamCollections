// E-mails via SMTP. Two sender addresses (set up in your hosting mail panel):
//   "order" channel -> order@yourdomain : order confirmations, order status, tracking, new-order alerts to the owner
//   "info"  channel -> info@yourdomain  : sign-in alerts, password reset, contact-form alerts
// Each channel can use its own mailbox login (SMTP_ORDER_USER / SMTP_INFO_USER) or share SMTP_USER.
// Mail is skipped silently when SMTP is not configured, and never slows down or breaks an order.
const nodemailer = require('nodemailer');
const { env } = require('./config');

const brand = () => env('SITE_NAME', 'ZamZam Collections');
const site = () => (env('SITE_URL') || '').replace(/\/$/, '');
const CH = {
  order: { user: () => env('SMTP_ORDER_USER') || env('SMTP_USER'), pass: () => env('SMTP_ORDER_PASS') || env('SMTP_PASS'), from: () => env('MAIL_ORDER_FROM') || env('MAIL_FROM') || env('SMTP_ORDER_USER') || env('SMTP_USER') },
  info: { user: () => env('SMTP_INFO_USER') || env('SMTP_USER'), pass: () => env('SMTP_INFO_PASS') || env('SMTP_PASS'), from: () => env('MAIL_INFO_FROM') || env('MAIL_FROM') || env('SMTP_INFO_USER') || env('SMTP_USER') },
};
const transports = {};
function getTransport(ch) {
  if (transports[ch] !== undefined) return transports[ch];
  const c = CH[ch];
  if (env('SMTP_HOST') && c.user()) {
    const port = Number(env('SMTP_PORT', '587'));
    transports[ch] = nodemailer.createTransport({ host: env('SMTP_HOST'), port, secure: port === 465, auth: { user: c.user(), pass: c.pass() }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000 });
  } else transports[ch] = null;
  return transports[ch];
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n) => 'Rs. ' + Math.round(n).toLocaleString('en-PK');

// The banner at the top of every e-mail can be changed in Admin > Site & Footer (empty = the built-in banner)
let bannerSaved = '';
const bannerUrl = () => (!bannerSaved ? `${site()}/img/brand/email-banner.jpg` : /^https?:\/\//i.test(bannerSaved) ? bannerSaved : `${site()}/${bannerSaved.replace(/^\/+/, '')}`);
async function refreshBanner() { try { const st = await require('./settings').getSettings(); bannerSaved = (st.site && st.site.emailBanner) || ''; } catch { /* keep the last / built-in banner */ } }

async function send(ch, to, subject, html) {
  if (!to) return;                                           // export orders can have a phone number only
  const t = getTransport(ch);
  if (!t) { console.log(`[mail skipped: SMTP not configured] (${ch}) "${subject}" -> ${to}`); return; }
  await refreshBanner();
  html = String(html).split('__EMAIL_BANNER__').join(esc(bannerUrl()));
  const from = CH[ch].from() || CH[ch].user();
  t.sendMail({ from, to, subject, html, replyTo: env('MAIL_REPLY_TO') || env('STORE_EMAIL') || undefined })
    .catch((e) => console.error(`Mail failed (${ch} -> ${to}):`, e.message));
}

// Header: the brand banner (shown when the site has a public https address), otherwise the plain brand name
const publicSite = () => /^https:\/\//i.test(site()) && !/localhost|127\.0\.0\.1/i.test(site());
const header = () => (publicSite()
  ? `<div style="background:#000;text-align:center"><a href="${esc(site())}"><img src="__EMAIL_BANNER__" alt="${esc(brand())}" width="560" style="display:block;width:100%;max-width:560px;height:auto;margin:0 auto;border:0"></a></div>`
  : `<div style="background:#14110f;color:#fff;padding:18px 24px;font-size:20px;letter-spacing:3px;text-transform:uppercase">${esc(brand())}</div>`);
const wrap = (title, body, footer = '') => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #eee;border-radius:12px;overflow:hidden">
${header()}
<div style="padding:24px;color:#222"><h2 style="margin-top:0">${title}</h2>${body}</div>
<div style="background:#faf8f5;color:#777;font-size:12px;padding:14px 24px;border-top:1px solid #eee">${footer}${esc(brand())}${site() ? ` · <a href="${esc(site())}" style="color:#8f6f3e">${esc(site().replace(/^https?:\/\//, ''))}</a>` : ''}</div></div>`;
const lines = (o) => o.items.map((i) => `<tr><td style="padding:6px 0">${esc(i.name)}${i.color ? ` <span style="color:#777">(${esc(i.color)})</span>` : ''} × ${i.qty}${i.gift ? `<br><span style="color:#2e7d5b;font-size:12px">🎁 Free: ${esc(i.gift)}</span>` : ''}</td><td style="text-align:right;vertical-align:top">${rs(i.price * i.qty)}</td></tr>`).join('');
const table = (o) => (o.manual ? `<p>${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join('<br>')}</p>` : `<table style="width:100%;border-collapse:collapse;font-size:14px">${lines(o)}
${o.discount ? `<tr><td>Discount (${esc(o.couponCode)})</td><td style="text-align:right">- ${rs(o.discount)}</td></tr>` : ''}
<tr><td>Delivery</td><td style="text-align:right">${o.shipping ? rs(o.shipping) : 'Free'}</td></tr>
<tr><td style="border-top:1px solid #ddd;padding-top:8px"><b>Total</b></td><td style="text-align:right;border-top:1px solid #ddd;padding-top:8px"><b>${rs(o.total)}</b></td></tr></table>`);
const PAY = { cod: 'Cash on Delivery', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', bank: 'Bank Transfer' };
const trackingHtml = (o) => (o.tracking && o.tracking.number
  ? `<div style="background:#f3efe9;border-radius:8px;padding:12px 14px;margin:14px 0;font-size:14px"><b>Tracking</b><br>Courier: ${esc(o.tracking.courier || '—')}<br>Tracking number: <b>${esc(o.tracking.number)}</b>${o.tracking.url ? `<br><a href="${esc(o.tracking.url)}" style="color:#8f6f3e">Track your parcel</a>` : ''}</div>` : '');
const trackLink = (o) => (site() ? `<p style="font-size:13px"><a href="${esc(site())}/track?order=${encodeURIComponent(o.number)}" style="color:#8f6f3e">Track this order on our website</a></p>` : '');

exports.orderPlaced = (o) => {
  send('order', o.customer.email, `Order ${o.number} received`, wrap(`Thank you, ${esc(o.customer.name)}!`,
    `<p>We received your order <b>${esc(o.number)}</b>.</p>${table(o)}
     <p><b>Payment:</b> ${PAY[o.paymentMethod]}${o.paymentMethod !== 'cod' && o.paymentStatus !== 'paid' ? ' — we will verify your payment (Ref: ' + esc(o.paymentRef) + ') and confirm shortly.' : ''}${o.paymentStatus === 'paid' ? ' — payment received, thank you!' : ''}</p>
     <p><b>Deliver to:</b> ${esc(o.customer.address)}, ${esc(o.customer.city)}<br>${esc(o.customer.phone)}</p>${trackLink(o)}`));
  const admin = env('ADMIN_NOTIFY_EMAIL') || env('ADMIN_EMAIL');
  if (admin) send('order', admin, `New order ${o.number} — ${rs(o.total)}`, wrap('New order received',
    `<p><b>${esc(o.customer.name)}</b> · ${esc(o.customer.phone)} · ${esc(o.customer.email)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}</p>${table(o)}
     <p><b>Payment:</b> ${PAY[o.paymentMethod]} ${o.paymentRef ? '· Ref: ' + esc(o.paymentRef) : ''}</p>`));
};
exports.orderStatus = (o, what) => send('order', o.customer.email, `Order ${o.number}: ${what}`,
  wrap(esc(what), `<p>Hi ${esc(o.customer.name)}, your order <b>${esc(o.number)}</b> is now: <b>${esc(what)}</b>.</p>${trackingHtml(o)}${table(o)}${trackLink(o)}`));
exports.trackingAdded = (o) => send('order', o.customer.email, `Tracking details for order ${o.number}`,
  wrap('Your parcel is on its way', `<p>Hi ${esc(o.customer.name)}, here are the tracking details for order <b>${esc(o.number)}</b>.</p>${trackingHtml(o)}${trackLink(o)}`));
exports.quoteReceived = (q) => {
  const list = `<p>${q.items.map((i) => `${esc(i.name)} × ${i.qty}${i.details ? ` (${esc(i.details)})` : ''}`).join('<br>')}</p>${q.message ? `<p style="white-space:pre-wrap">${esc(q.message)}</p>` : ''}`;
  send('order', q.customer.email, `Quote request ${q.number} received`, wrap('We received your request', `<p>Hi ${esc(q.customer.name)}, thank you. Your quote request number is <b>${esc(q.number)}</b>.</p>${list}`));
  send('order', env('ADMIN_NOTIFY_EMAIL') || env('ADMIN_EMAIL'), `New quote request ${q.number} from ${q.customer.country}`, wrap('New quote request',
    `<p><b>${esc(q.customer.name)}</b>${q.customer.company ? ' · ' + esc(q.customer.company) : ''}<br>${esc([q.customer.city, q.customer.country].filter(Boolean).join(', '))}<br>${esc([q.customer.phone, q.customer.email].filter(Boolean).join(' · '))}</p>${list}`));
};
exports.shipmentUpdate = (o, u) => send('order', o.customer.email, `Order ${o.number}: ${u.title}`,
  wrap(esc(u.title), `<p>Hi ${esc(o.customer.name)}, here is the latest news about your order <b>${esc(o.number)}</b>.</p><p><b>${esc(u.title)}</b>${u.place ? '<br>' + esc(u.place) : ''}${u.note ? '<br>' + esc(u.note) : ''}</p>${trackingHtml(o)}${trackLink(o)}`));

exports.loginAlert = (user, info, contact) => send('info', user.email, 'New sign-in to your account',
  wrap('New sign-in', `<p>Hi ${esc(user.name)}, your ${esc(brand())} account was just signed in.</p>
   <table style="font-size:14px;border-collapse:collapse"><tr><td style="padding:4px 14px 4px 0;color:#777">Time</td><td>${esc(info.time)}</td></tr>
   <tr><td style="padding:4px 14px 4px 0;color:#777">Device</td><td>${esc(info.device)}</td></tr>
   <tr><td style="padding:4px 14px 4px 0;color:#777">IP address</td><td>${esc(info.ip)}</td></tr></table>
   <p>If this was you, you do not need to do anything.</p>
   <p><b>If this was not you</b>, please reset your password and contact us right away${contact ? ': ' + esc(contact) : ''}.</p>
   <p style="font-size:12px;color:#888">You receive this because “Email Notifications” is turned on in your profile settings. You can turn it off there at any time.</p>`));

exports.passwordReset = (user, link) => {
  if (!getTransport('info')) console.log(`[password reset link for ${user.email}] ${link}`);
  send('info', user.email, 'Reset your password', wrap('Reset your password',
    `<p>Hi ${esc(user.name)}, we received a request to reset the password of your ${esc(brand())} account.</p>
     <p style="margin:22px 0"><a href="${esc(link)}" style="background:#14110f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block">Choose a new password</a></p>
     <p style="font-size:13px;color:#555">This link works for 30 minutes and only once. If the button does not open, copy this address into your browser:<br><span style="word-break:break-all">${esc(link)}</span></p>
     <p style="font-size:13px;color:#555">If you did not ask for this, you can ignore this email — your password stays the same.</p>`));
};
exports.passwordChanged = (user) => send('info', user.email, 'Your password was changed',
  wrap('Password changed', `<p>Hi ${esc(user.name)}, the password of your ${esc(brand())} account was just changed.</p><p>If this was not you, contact us immediately.</p>`));

exports.welcomeSubscriber = (email, c) => send('info', email, `Welcome to ${brand()}${c ? ` — your ${c.percent}% discount code` : ''}`,
  wrap('You are subscribed', `<p>Thank you for subscribing to <b>${esc(brand())}</b>. You will now be the first to hear about new arrivals and offers.</p>${c ? `<div style="background:#f3efe9;border-radius:8px;padding:16px;margin:16px 0;text-align:center"><div style="font-size:13px;color:#555">Your ${c.percent}% off code (one use, valid until ${esc(c.expiresAt)})</div><div style="font-size:24px;font-weight:bold;letter-spacing:2px;margin-top:6px">${esc(c.code)}</div><div style="font-size:12px;color:#777;margin-top:6px">Enter it at checkout in the coupon box.</div></div>` : ''}<p style="font-size:13px;color:#555">Reply to this email any time with "unsubscribe" and we will remove you.</p>`));

exports.contactMessage = (m) => {
  const to = env('ADMIN_NOTIFY_EMAIL') || env('STORE_EMAIL') || env('ADMIN_EMAIL');
  if (to) send('info', to, `New website message from ${m.name}`, wrap('New message', `<p><b>${esc(m.name)}</b> · ${esc(m.email)}</p><p style="white-space:pre-wrap">${esc(m.message)}</p>`));
};
