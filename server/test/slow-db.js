// Loaded before the server in the tests. Refuses anything but the local test file, and makes every database call take 10 ms
// like a real online database, so mistakes with simultaneous orders show up.
const db = require('../src/db');
if (db.mode !== 'local-file' || !process.env.DB_FILE) throw new Error('Tests must never use the real database');
const wait = () => new Promise((r) => setTimeout(r, 10));
const slow = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, async (...a) => { await wait(); return f.apply(o, a); }]));
const col = db.col.bind(db), transaction = db.transaction.bind(db);
db.col = (name) => slow(col(name));
db.transaction = (fn) => transaction((t) => fn({ ...t, get: async (...a) => { await wait(); return t.get(...a); } }));
