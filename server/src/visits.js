// Website visitor statistics (shown in Admin -> Dashboard).
// Every page view is counted in memory and written to the database once every 30 seconds (one document per day),
// so busy traffic never means one database write per visit.
//  - "visitors" = different browsers per day (the browser says "I am new today" only once per day)
//  - "views"    = page views
const db = require('./db');
const col = db.col('visits');

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|curl|wget|python|headless|lighthouse/i;
const pkt = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);       // Pakistan date, yyyy-mm-dd
const pending = new Map();                                    // date -> { views, visitors, pages }
const live = new Map();                                       // visitor id -> last seen (ms)

function hit(b = {}, ua = '') {
  if (BOT.test(ua || '')) return;
  const day = pkt(), d = pending.get(day) || { views: 0, visitors: 0, pages: {} };
  d.views++; if (b.isNew === true) d.visitors++;
  const page = String(b.path || '/').split('?')[0].replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 60) || '/';
  const key = page === '/' ? 'home' : page.replace(/\//g, '_').replace(/^_/, '');
  d.pages[key] = (d.pages[key] || 0) + 1;
  pending.set(day, d);
  const vid = String(b.vid || '').slice(0, 40);
  if (vid) { live.set(vid, Date.now()); if (live.size > 5000) live.delete(live.keys().next().value); }
}

async function flush() {
  for (const [day, d] of [...pending]) {
    pending.delete(day);
    try {
      const cur = (await col.get(day)) || { date: day, views: 0, visitors: 0, pages: {} };
      const pages = { ...(cur.pages || {}) }; for (const [k, n] of Object.entries(d.pages)) pages[k] = (pages[k] || 0) + n;
      await col.add({ date: day, views: (cur.views || 0) + d.views, visitors: (cur.visitors || 0) + d.visitors, pages }, day);
    } catch (e) { console.error('Visit save failed:', e.message); const back = pending.get(day); pending.set(day, back ? { views: back.views + d.views, visitors: back.visitors + d.visitors, pages: { ...d.pages, ...back.pages } } : d); }
  }
}
const timer = setInterval(flush, 30000); timer.unref();

async function summary() {
  await flush();
  const all = await col.all(), byDay = Object.fromEntries(all.map((x) => [x.id, x]));
  const day = (n) => pkt(Date.now() - n * 864e5), sum = (n, k) => [...Array(n)].reduce((t, _, i) => t + (byDay[day(i)]?.[k] || 0), 0);
  const pages = {}; all.filter((x) => x.id >= day(29)).forEach((x) => Object.entries(x.pages || {}).forEach(([k, n]) => { pages[k] = (pages[k] || 0) + n; }));
  const cutoff = Date.now() - 5 * 60e3; for (const [k, t] of live) if (t < cutoff) live.delete(k);
  return {
    today: { visitors: sum(1, 'visitors'), views: sum(1, 'views') }, week: { visitors: sum(7, 'visitors'), views: sum(7, 'views') },
    month: { visitors: sum(30, 'visitors'), views: sum(30, 'views') }, total: { visitors: all.reduce((t, x) => t + (x.visitors || 0), 0), views: all.reduce((t, x) => t + (x.views || 0), 0) },
    liveNow: live.size,
    daily: [...Array(14)].map((_, i) => { const d = day(13 - i); return { date: d, visitors: byDay[d]?.visitors || 0, views: byDay[d]?.views || 0 }; }),
    topPages: Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([page, views]) => ({ page: page === 'home' ? '/' : '/' + page.replace(/_/g, '/'), views })),
  };
}
module.exports = { hit, summary, flush };
