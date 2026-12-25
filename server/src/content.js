// Texts that Admin can edit: About Us wording, the Policies page, the strip under the hero, footer, "Owned by" card and the home-page search title.
// Only wording lives here. Nothing in this file touches orders, payments, products or customers.
const s = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const ICONS = ['gem', 'shipping-fast', 'wallet', 'headset', 'shield-alt', 'award', 'star', 'heart', 'clock', 'money-bill-wave', 'globe', 'truck', 'box-open', 'gift', 'undo-alt', 'check-circle', 'medal', 'tags', 'users', 'store', 'map-marker-alt', 'phone-alt', 'lock', 'handshake', 'thumbs-up', 'certificate'];
const icon = (v, d) => (ICONS.includes(v) ? v : d);
const linkOk = (v, d) => { const t = s(v, 200); return /^(\/(?!\/)|#|https?:\/\/)\S*$/i.test(t) ? t : d; };
const imgOk = (v) => { const t = s(v, 300); return /^(\/?(media|img|uploads)\/[\w.\-\/%]+|https?:\/\/\S+)$/i.test(t) ? t : ''; };
const slug = (v) => String(v || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

const ABOUT_TEXT_DEFAULTS = {
  title: 'About Us',
  heading: 'Watches for every wrist,', headingEm: 'delivered across Pakistan.',
  text1: 'ZamZam Collections brings you carefully selected watches for men, women and couples, from classic leather and steel to gold-tone statement pieces, with clear photos and honest prices.',
  text2: 'Order from your phone, pay on delivery, and track your parcel until it reaches your door.',
  feats: [
    { icon: 'gem', title: 'Premium Quality', text: 'Every piece is checked before dispatch.' },
    { icon: 'shipping-fast', title: 'Fast Delivery', text: 'Free on orders over {free}.' },
    { icon: 'wallet', title: 'Easy Payments', text: 'COD, JazzCash, Easypaisa, bank.' },
    { icon: 'headset', title: 'Real Support', text: 'WhatsApp, phone or email.' },
  ],
  btn1: 'Explore Collection', link1: '#catalog', btn2: 'Chat on WhatsApp',
  founderName: '', founderRole: 'Founder',
  chipLabel: 'Watch Models',
  stats: [
    { icon: 'clock', num: '{count}', label: 'Watch Models', text: 'Men, ladies and couple collections' },
    { icon: 'money-bill-wave', num: 'COD', label: 'Cash on Delivery', text: 'Pay when your order arrives' },
    { icon: 'globe', num: '24/7', label: 'Online Ordering', text: 'Order any time, from any device' },
    { icon: 'truck', num: 'PK', label: 'Nationwide Delivery', text: 'To every city across Pakistan' },
  ],
};
const cleanAbout = (a) => ({
  title: s(a.title, 40), heading: s(a.heading, 80), headingEm: s(a.headingEm, 80), text1: s(a.text1, 400), text2: s(a.text2, 300),
  feats: (Array.isArray(a.feats) ? a.feats : []).slice(0, 4).map((x) => ({ icon: icon(x?.icon, 'gem'), title: s(x?.title, 40), text: s(x?.text, 90) })).filter((x) => x.title),
  btn1: s(a.btn1, 30), link1: linkOk(a.link1, '#catalog'), btn2: s(a.btn2, 30),
  founderName: s(a.founderName, 40), founderRole: s(a.founderRole, 40), chipLabel: s(a.chipLabel, 30),
  stats: (Array.isArray(a.stats) ? a.stats : []).slice(0, 4).map((x) => ({ icon: icon(x?.icon, 'clock'), num: s(x?.num, 12), label: s(x?.label, 30), text: s(x?.text, 70) })).filter((x) => x.num && x.label),
});

const POLICY_DEFAULTS = {
  title: 'Store Policies',
  updated: 'Last updated: November 2026 · Applies to all orders placed on our website',
  sections: [
    {
      "id": "about",
      "title": "About ZamZam Collections",
      "body": "ZamZam Collections is an online watch store in Pakistan. We sell watches for men and women and deliver them to your door across Pakistan. Our website is open **24/7** and you can reach us any time on WhatsApp, phone or email.",
      "toc": "About us"
    },
    {
      "id": "shipping",
      "title": "Shipping & Delivery",
      "body": "We deliver across Pakistan through trusted courier companies. Orders are usually dispatched within 1–2 working days and delivered in 2–5 working days depending on your city. Remote areas may take a little longer.\n\nDelivery is **free on orders over {free}**. For smaller orders a delivery charge of {fee} applies. The exact amount is always shown at checkout before you place your order.\n\nPlease give a complete address and a mobile number that is reachable, because the courier will call you before delivery. Orders with a wrong address or an unreachable phone number may be delayed or returned.\n\n**Open the parcel in front of the courier** if you can, and tell us at once if the packing is torn or the watch looks damaged.",
      "toc": "Shipping"
    },
    {
      "id": "tracking",
      "title": "Order Tracking",
      "body": "When your parcel is handed to the courier we add the courier name and tracking number to your order. You can see it in **My Orders** (when signed in), in the email we send you, or on our [Track your order](/track) page with your order number and mobile number or email. Order updates are sent to the email address you used at checkout.",
      "toc": "Order tracking"
    },
    {
      "id": "returns",
      "title": "Returns & Replacements",
      "body": "If your watch arrives damaged, defective or different from what you ordered, contact us within **7 days of delivery** with your order number and clear photos or a short video. We will arrange a replacement or a refund after checking the problem.\n\nReturned items must be unused and in the original packaging with all accessories and any free gift that came with the order. Damage caused after delivery (water, drops, misuse) is not covered. Refunds for prepaid orders are sent to the same JazzCash, Easypaisa or bank account used for payment within 5–7 working days of approval.\n\nPlease keep in mind that watch colours can look slightly different on different screens; this alone is not a reason for return.",
      "toc": "Returns"
    },
    {
      "id": "payments",
      "title": "Payment Methods",
      "body": "**Cash on Delivery (COD):** pay the courier in cash when your parcel arrives.\n\n**JazzCash / Easypaisa / Bank Transfer:** send the total amount to the account shown at checkout and enter your Transaction ID. We verify the payment (usually within a few hours) and then dispatch your order. If the payment cannot be found, we will contact you. Where direct JazzCash payment is offered, you approve the payment on your own phone with your MPIN.\n\nWe never ask for your card number, PIN, MPIN or OTP. Do not share these with anyone, even if they claim to be from ZamZam Collections.",
      "toc": "Payments"
    },
    {
      "id": "offers",
      "title": "Offers, Discounts & Free Gifts",
      "body": "Some watches come with a **free gift** (for example a bracelet or chain). The gift is shown on the product page and on your order, and is packed together with the watch. Free gifts are available while stock lasts and have no cash value.\n\nWhen a product shows an old price crossed out, the lower price is our current selling price. Coupon codes are limited to one per order, cannot be combined and may have a minimum order value or expiry date.",
      "toc": "Offers & gifts"
    },
    {
      "id": "privacy",
      "title": "Privacy Policy",
      "body": "We collect only the information needed to run the store: your name, email, phone number, delivery address and order details. If you create an account, we also store your account profile and an encrypted (hashed) version of your password — we can never see your password.\n\nWe use this information to deliver your order, send order updates and tracking details, verify payments, send account emails (such as a sign-in alert or a password-reset link) and answer your messages. You can switch off email notifications in your profile settings; essential order confirmations are always sent.\n\nWe share your name, phone number and address with the courier solely to deliver your parcel, and payment details only with the wallet or bank you choose to pay with. **We do not sell your personal information** to anyone.\n\nOur website stores small items in your browser (your cart, wishlist, theme choice and sign-in) so that the store works properly. We also count visits to the website in an anonymous way (number of visitors and pages opened) to improve the store; this does not identify you.\n\nYou can ask us to correct or delete your account data at any time by contacting us. Orders may be kept for our accounting records.",
      "toc": "Privacy"
    },
    {
      "id": "terms",
      "title": "Terms of Service",
      "body": "By placing an order you confirm that the information you provide is correct and that you are legally able to enter a purchase agreement.\n\nPrices are in Pakistani Rupees (PKR) and may change without notice. Your order price is the price shown at checkout. We may cancel an order if an item is out of stock, a price was listed incorrectly, or a payment cannot be verified; any payment received will be refunded.\n\nProduct photos are for illustration; colours and small details may vary slightly. All content on this website, including the name, logo and photos, belongs to ZamZam Collections and may not be copied without permission.\n\nThese terms are governed by the laws of Pakistan. We may update these policies from time to time; the version on this page applies to orders placed after the “last updated” date.",
      "toc": "Terms"
    },
    {
      "id": "contactus",
      "title": "Contact Us",
      "body": "Questions about an order? Email [{email}](mailto:{email}), call or WhatsApp [{phone}](tel:+{wa}). We are available 24/7 — or use the [contact section](/#contact) of our store.",
      "toc": "Contact"
    }
  ],
};
const cleanPolicies = (p) => {
  const seen = new Set();
  const sections = (Array.isArray(p.sections) ? p.sections : []).slice(0, 20).map((x) => {
    const title = s(x?.title, 80); let id = slug(x?.id) || slug(title) || 'section'; const base = id; let n = 2; while (seen.has(id)) id = (base + '-' + n++).slice(0, 34); seen.add(id);
    return { id, title, toc: s(x?.toc, 30) || title, body: String(x?.body ?? '').replace(/\r/g, '').trim().slice(0, 5000) };
  }).filter((x) => x.title && x.body);
  return { title: s(p.title, 80), updated: s(p.updated, 160), sections };
};

const FACT_ICONS = ['hide', 'needle', 'infinity', 'globe', 'box'];   // drawn in index.js
const SITE_DEFAULTS = {
  facts: [
    { icon: 'hide', title: 'Premium Leather', text: 'Real leather, chosen with care' },
    { icon: 'needle', title: 'Artisan Crafted', text: 'Attention to every detail' },
    { icon: 'infinity', title: 'Built to Last', text: 'Timeless style and strength' },
    { icon: 'globe', title: 'Reliable Shipping', text: 'Delivered all over the world' },
  ],
  seoTitle: 'ZamZam Collections | Premium Watches for Men, Women & Couples in Pakistan — Cash on Delivery',
  seoDesc: 'ZamZam Collections — buy premium watches for men and women online in Pakistan. Cash on Delivery, JazzCash, Easypaisa & bank transfer. Free delivery over Rs. 5,000. Open 24/7.',
  footAbout: 'Premium watches for men, women and couples, delivered across Pakistan.',
  footFollow: 'Follow us for more info & latest offers',
  subTitle: 'Stay in the loop', subText: 'Subscribe for new arrivals & offers',
  loaderText: '', loaderLogoLight: '', loaderLogoDark: '',   // loading screen: line under the logo (empty = hidden) and optional own logos
  ownedBy: '',
  ownerTag: 'Founder & Owner', ownerName: '', ownerSub: 'ZamZam Collections · Pakistan', ownerPhoto: '',
  ownerQuote: '“We started ZamZam Collections to bring stylish, reliable watches to every home in Pakistan — at honest prices, with service you can trust.”',
  ownerBanner: '', emailBanner: '',
  ownerCap: 'Founder', ownerReply: 'Usually replies within 24 hours', ownerFollow: 'For new arrivals & latest offers', ownerVerified: true,
  ownerStats: [{ v: '24/7', l: 'Support' }, { v: 'COD', l: 'Payment' }, { v: 'All PK', l: 'Delivery' }],
  points: [
    { icon: 'gem', title: 'Quality first', text: 'Every watch is checked before it ships.' },
    { icon: 'truck', title: 'All Pakistan', text: 'Delivery to your door, Cash on Delivery available.' },
    { icon: 'headset', title: 'Real support', text: 'Talk to us directly on WhatsApp or phone, 24/7.' },
  ],
};
const cleanSite = (x) => ({
  facts: (Array.isArray(x.facts) ? x.facts : []).slice(0, 4).map((f) => ({ icon: FACT_ICONS.includes(f?.icon) ? f.icon : 'hide', title: s(f?.title, 30), text: s(f?.text, 50) })).filter((f) => f.title),
  seoTitle: s(x.seoTitle, 120), seoDesc: s(x.seoDesc, 200),
  footAbout: s(x.footAbout, 160), footFollow: s(x.footFollow, 80), subTitle: s(x.subTitle, 40), subText: s(x.subText, 80),
  loaderText: s(x.loaderText, 60), loaderLogoLight: imgOk(x.loaderLogoLight), loaderLogoDark: imgOk(x.loaderLogoDark),
  ownedBy: s(x.ownedBy, 40), ownerTag: s(x.ownerTag, 40), ownerName: s(x.ownerName, 40), ownerSub: s(x.ownerSub, 80), ownerPhoto: imgOk(x.ownerPhoto), ownerQuote: s(x.ownerQuote, 300),
  ownerBanner: imgOk(x.ownerBanner), emailBanner: imgOk(x.emailBanner),
  ownerCap: s(x.ownerCap, 40), ownerReply: s(x.ownerReply, 60), ownerFollow: s(x.ownerFollow, 80), ownerVerified: x.ownerVerified !== false && x.ownerVerified !== 'false',
  ownerStats: (Array.isArray(x.ownerStats) ? x.ownerStats : []).slice(0, 3).map((o) => ({ v: s(o?.v, 10), l: s(o?.l, 16) })).filter((o) => o.v),
  points: (Array.isArray(x.points) ? x.points : []).slice(0, 3).map((p) => ({ icon: icon(p?.icon, 'gem'), title: s(p?.title, 30), text: s(p?.text, 80) })).filter((p) => p.title),
});

// ---- Policies page: plain text -> safe HTML. Blank line = new paragraph, **bold**, [text](link). Everything is escaped first. ----
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inline = (t) => esc(t)
  .replace(/\[([^\]]{1,120})\]\(((?:\/|#|https?:\/\/|mailto:|tel:)[^\s)]*)\)/g, (_m, a, u) => `<a href="${u}"${/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''}>${a}</a>`)
  .replace(/\*\*([^*]{1,200})\*\*/g, '<b>$1</b>');
// Free delivery switched off (0 in Settings): sentences that mention the {free} amount are left out everywhere
const dropFree = (v) => (typeof v === 'string' ? (v.includes('{free}') ? v.replace(/[^.!?\n]*\{free\}[^.!?\n]*[.!?]?/g, '').trim() : v)
  : Array.isArray(v) ? v.map(dropFree).filter((x) => x !== '') : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dropFree(x)])) : v);
function renderPolicies(p, v) {
  const tok = (t) => String(t).replace(/\{(free|fee|email|phone|wa)\}/g, (_m, k) => v[k] ?? '');
  const sec = p.sections.map((x) => `<section id="${esc(x.id)}">
        <h2>${esc(tok(x.title))}</h2>
        ${tok(x.body).split(/\n\s*\n/).filter((q) => q.trim()).map((q) => `<p>${inline(q.trim()).replace(/\n/g, '<br>')}</p>`).join('\n        ')}
      </section>`).join('\n\n      ');
  return `<h1 class="section-title">${esc(p.title)}</h1>
      <p class="legal-updated">${esc(p.updated)}</p>
      <nav class="legal-toc" aria-label="Policy sections">${p.sections.map((x) => `<a href="#${esc(x.id)}">${esc(x.toc)}</a>`).join('')}</nav>

      ${sec}`;
}

module.exports = { ICONS, FACT_ICONS, ABOUT_TEXT_DEFAULTS, cleanAbout, POLICY_DEFAULTS, cleanPolicies, SITE_DEFAULTS, cleanSite, dropFree, renderPolicies, esc };
