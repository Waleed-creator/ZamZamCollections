// Tiny data layer: Firestore when credentials exist, otherwise a local JSON file (for testing).
const fs = require('fs');
const path = require('path');

function loadCredential() {
  const file = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (file) {
    const p = path.resolve(__dirname, '..', file);
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  }
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

function firestoreStore(cred) {
  const { initializeApp, cert } = require('firebase-admin/app');
  initializeApp({ credential: cert(cred), ...(process.env.FIREBASE_STORAGE_BUCKET ? { storageBucket: process.env.FIREBASE_STORAGE_BUCKET.trim() } : {}) });
  const fs_ = require('firebase-admin/firestore').getFirestore();
  return {
    mode: 'firestore',
    bucket: process.env.FIREBASE_STORAGE_BUCKET ? () => require('firebase-admin/storage').getStorage().bucket() : null,
    col: (name) => ({
      async all() { const s = await fs_.collection(name).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      async get(id) { const d = await fs_.collection(name).doc(String(id)).get(); return d.exists ? { id: d.id, ...d.data() } : null; },
      async find(field, value) { const s = await fs_.collection(name).where(field, '==', value).limit(1).get(); return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() }; },
      async where(field, value) { const s = await fs_.collection(name).where(field, '==', value).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      async add(data, id) {
        const ref = id ? fs_.collection(name).doc(String(id)) : fs_.collection(name).doc();
        await ref.set(data); return { id: ref.id, ...data };
      },
      async update(id, data) { await fs_.collection(name).doc(String(id)).set(data, { merge: true }); return this.get(id); },
      async remove(id) { await fs_.collection(name).doc(String(id)).delete(); },
      async latest(field, n) { const s = await fs_.collection(name).orderBy(field, 'desc').limit(n).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
    }),
    // All-or-nothing change. Inside fn: first every t.get, then t.update / t.add. Firestore runs fn again when someone else changed the same documents.
    transaction: (fn) => fs_.runTransaction((tx) => fn({
      async get(name, id) { const d = await tx.get(fs_.collection(name).doc(String(id))); return d.exists ? { id: d.id, ...d.data() } : null; },
      update(name, id, data) { tx.set(fs_.collection(name).doc(String(id)), data, { merge: true }); },
      add(name, data, id) { const ref = id ? fs_.collection(name).doc(id) : fs_.collection(name).doc(); tx.set(ref, data); return { id: ref.id, ...data }; },
    })),
  };
}

function fileStore() {
  const file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'db.json');      // DB_FILE: the tests use their own file
  let cache = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const save = () => fs.writeFileSync(file, JSON.stringify(cache, null, 1));
  const rows = (n) => (cache[n] = cache[n] || {});
  const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  let queue = Promise.resolve();                               // transactions run one after the other
  return {
    mode: 'local-file',
    bucket: null,
    col: (name) => ({
      async all() { return Object.entries(rows(name)).map(([id, v]) => ({ id, ...v })); },
      async get(id) { const v = rows(name)[id]; return v ? { id: String(id), ...v } : null; },
      async find(field, value) { const e = Object.entries(rows(name)).find(([, v]) => v[field] === value); return e ? { id: e[0], ...e[1] } : null; },
      async where(field, value) { return Object.entries(rows(name)).filter(([, v]) => v[field] === value).map(([id, v]) => ({ id, ...v })); },
      async add(data, id) {
        id = id ? String(id) : newId();
        const { id: _drop, ...clean } = data; rows(name)[id] = clean; save(); return { id, ...clean };
      },
      async update(id, data) { const { id: _d, ...clean } = data; rows(name)[id] = { ...rows(name)[id], ...clean }; save(); return this.get(id); },
      async remove(id) { delete rows(name)[id]; save(); },
      async latest(field, n) { return (await this.all()).sort((a, b) => String(b[field]).localeCompare(a[field])).slice(0, n); },
    }),
    transaction(fn) {
      const run = queue.then(async () => {
        const writes = [];                                     // saved only when fn finishes without an error
        const out = await fn({
          async get(name, id) { const v = rows(name)[id]; return v ? { id: String(id), ...v } : null; },
          update(name, id, data) { writes.push(() => { const { id: _d, ...clean } = data; rows(name)[id] = { ...rows(name)[id], ...clean }; }); },
          add(name, data, id = newId()) { writes.push(() => { rows(name)[id] = data; }); return { id, ...data }; },
        });
        writes.forEach((w) => w()); if (writes.length) save();
        return out;
      });
      queue = run.catch(() => {}); return run;
    },
  };
}

/* Short memory cache for the lists every visitor needs (products, categories, reviews): saves database reads (Firestore free plan = 50,000 reads/day).
   Any save to that collection clears its cache straight away, so admin changes show immediately. Single reads (get/find/where) are never cached, so orders and stock always use fresh data. */
const CACHED = new Set(['products', 'categories', 'reviews']), TTL = 60 * 1000;
function withCache(store) {
  const memo = new Map();
  return {
    ...store,
    async transaction(fn) { try { return await store.transaction(fn); } finally { memo.delete('products'); } },      // products are the only cached list changed in transactions
    col(name) {
      const c = store.col(name); if (!CACHED.has(name)) return c;
      const drop = () => memo.delete(name);
      return {
        ...c,
        async all() {
          const m = memo.get(name);
          if (m && Date.now() - m.at < TTL) return m.rows.map((r) => ({ ...r }));
          const rows = await c.all(); memo.set(name, { at: Date.now(), rows });
          return rows.map((r) => ({ ...r }));
        },
        async add(...a) { drop(); try { return await c.add(...a); } finally { drop(); } },
        async update(...a) { drop(); try { return await c.update(...a); } finally { drop(); } },
        async remove(...a) { drop(); try { return await c.remove(...a); } finally { drop(); } },
      };
    },
  };
}

require('./config').validateProduction();
const cred = loadCredential();
if (!cred && process.env.NODE_ENV === 'production') throw new Error('Firebase credentials are required in production');
module.exports = withCache(cred ? firestoreStore(cred) : fileStore());