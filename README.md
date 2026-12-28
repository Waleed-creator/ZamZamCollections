# ZamZam Collections — Leather Garments & Goods (Pakistan)

Storefront + Admin panel + Node.js/Express backend with Firebase Firestore.
Prices are in PKR. Payments: Cash on Delivery, JazzCash, Easypaisa, Bank Transfer.
Short brand name in tight places (admin menu): **ZamZam**. Order and product numbers start with **ZZC-**.

## Run it on your computer
Needs **Node.js 22 or newer** (choose the same version in the hosting panel).
```bash
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env   — then edit it
npm start
```
Store: http://localhost:3000 · Admin: http://localhost:3000/admin/

First start creates the admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD`), a sample coupon `WELCOME10` and eleven leather categories with photos. A fresh store starts with an empty product catalogue. Existing products stay available. An untouched, order-free local watch demo is archived in Admin.
In development, without Firebase credentials it runs in LOCAL mode (`server/data/db.json`) for testing.
`npm test` (in `server`) checks orders, stock, coupons and sign-in on a temporary local database. It never touches Firebase and never sends e-mail.

## Run it on a host (Hostinger etc.)
The folder has a root `package.json`, so the host can start the app with `npm install` + `npm start` from the top folder.
Put all values from `server/.env.example` in the host's **Environment variables** (never upload `.env` or `serviceAccountKey.json`), plus `NODE_ENV=production`.
For Firebase on a host use `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (keep the `\n` characters in the key).

## Contact details used everywhere
| What | Value |
|---|---|
| Phone / WhatsApp | not set yet (`STORE_PHONE`, `WHATSAPP_NUMBER`) |
| Business email (shown to customers, receives everything) | not set yet (`STORE_EMAIL`) |
| Personal email (admin panel login) | `ADMIN_EMAIL` in `.env` |
| Hours | Open 24/7 |
| Facebook / Instagram / TikTok | not set yet (`SOCIAL_*`) |

A detail that is blank stays hidden on the website. They can be changed any time in **Admin → Settings** (after you press Save there, the database values win over `.env`).
**If you already saved Settings before, open Admin → Settings once and update phone, email, hours and social names, then Save.**

## E-mail: three mailboxes
Create these in your hosting panel (Emails):
- `contact@yourdomain.com` — your main inbox. Set **forwarders** so `order@` and `info@` also arrive here.
- `order@yourdomain.com` — **sends** order confirmations, order status, tracking details and the new-order alert to you.
- `info@yourdomain.com` — **sends** sign-in alerts, password-reset and password-changed emails (and the contact-form alert to you).

Fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_ORDER_USER/PASS`, `SMTP_INFO_USER/PASS` in the environment (see `.env.example`). `ADMIN_NOTIFY_EMAIL=contact@yourdomain.com` receives new-order alerts. If SMTP is not set the server only prints the mail in the log (and the password-reset link) — nothing breaks.

## New in this version
- **Owner card:** fill *Name after "Owned by"* in Admin → Site & Footer to show the owner credit in the footer. It is hidden while blank.
- **Print order slip** (Admin → Orders → open order → *Print order*, and customers on *My Orders*). Prints the logo, order, customer, items, "COLLECT Rs …" for COD, tracking and a **QR code to the website**. No fixed paper size: it fills A4, A5 or an 80 mm receipt roll.
- **Order tracking:** admin adds courier + tracking number (+ optional link) in the order. The customer sees it in *My Orders*, gets an email, and can use the public page `/track` (order number + phone number). Saving a tracking number on a "processing" order moves it to "shipped".
- **Stock-aware cart:** the + button in the cart, product page and checkout stops at the real stock. The old fixed limit of 10 is gone — the limit is the stock.
- **Colours:** Admin → Products → *Add colour*. Each colour has its own photo, stock and (optional) price. The product page shows swatches and changes photo/price/stock when a colour is picked. Product stock = total of all colours. Category cards open their own collection pages, with a description, matching products and a prefilled quote link. Product cards open the detail page with the selected colour.
- **Sale price:** *Old price* + *Selling price* shows the old price crossed out with "-25% OFF".
- **Free gift:** type e.g. "Bracelet" in *Free gift*. Upload a **photo of the gift** in the product form too. It shows (with its photo) on the card, quick view, product page, checkout, order, email and the printed slip (so you remember to pack it).
- **Visitors:** Admin → Dashboard shows online now, visitors today / 7 days / all time, page views, a 14-day chart and the most viewed pages.
- **Forgot password:** "Forgot Password?" in the sign-in box → email with a 30-minute, one-time link → `/reset-password`.
- **SEO:** business structured data (Organization, WebSite, Store, 24/7 hours, social links), better titles/descriptions, product pages with price, availability, colours and ratings, breadcrumbs, sitemap with priorities, gzip compression. To verify in Google Search Console put the code in `GOOGLE_SITE_VERIFICATION`.
- **Policies** rewritten for a Pakistani online leather store (shipping, tracking, returns, payments, offers & gifts, privacy, terms, contact).

## Admin → Settings (payments and store details)
Phone, address, WhatsApp, hours, social page names, delivery charge and every payment account.

## How payments work
- **Cash on Delivery:** customer pays the courier. Marked "paid" automatically when you set the order to Delivered.
- **JazzCash — Direct:** customer types their JazzCash number + last 6 digits of CNIC and approves on their phone with MPIN. Needs a JazzCash Merchant account. The order stores its gateway reference before charging. An uncertain response keeps the order awaiting confirmation. The background inquiry or Admin → Orders → Re-check payment reconciles it. Use **Sandbox** first. The simulated "test" mode is never offered when `NODE_ENV=production`. (Not tested against the real gateway.)
- **JazzCash / Easypaisa / Bank — Manual:** customer sends money to YOUR account and enters the Transaction ID. Admin → Orders → check it → set Payment status to **Paid**.
- Card payments are not included.

## Product photos
Photos are saved inside Firestore (max 700 KB each; the admin shrinks them automatically) and served from `/media/…`.

## Going live checklist
1. Set `NODE_ENV=production`, a random `JWT_SECRET` (at least 32 characters), `ADMIN_EMAIL`, a unique `ADMIN_PASSWORD` (at least 12 characters), Firebase credentials, and `SITE_URL=https://yourdomain.com`. Startup fails if the required credentials or the database check are missing.
2. Delete the sample coupon `WELCOME10` (or edit it) in the admin.
3. In Admin → Settings set JazzCash/Easypaisa/bank accounts.
4. Place a real test order and check all emails (order@ / info@) arrive.
5. Google Search Console → add the site → submit `https://yourdomain.com/sitemap.xml`.
6. Review `policies.html` so every day/fee matches how you really work.
# ZamZamCollections
