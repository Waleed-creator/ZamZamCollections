const jwt = require('jsonwebtoken');
const users = require('./db').col('users');
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const sign = (user) => jwt.sign({ uid: user.id, role: user.role }, SECRET, { expiresIn: '7d' });

function readToken(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try { return jwt.verify(h.slice(7), SECRET); } catch { return null; }
}
// The account is read on every signed-in request: a password reset signs out all older sessions, and a deleted account or changed role counts at once.
async function readAuth(req) {
  const t = readToken(req), u = t && await users.get(t.uid);
  if (!u || (u.passwordChangedAt && t.iat < Math.floor(Date.parse(u.passwordChangedAt) / 1000))) return null;
  return { uid: u.id, role: u.role };
}
const withAuth = (check) => async (req, res, next) => {
  try { req.auth = await readAuth(req); } catch (e) { return next(e); }
  check(req, res, next);
};
const optionalAuth = withAuth((_req, _res, next) => next());
const requireAuth = withAuth((req, res, next) => {
  if (!req.auth) return res.status(401).json({ error: 'Please sign in' });
  next();
});
const requireAdmin = withAuth((req, res, next) => {
  if (!req.auth) return res.status(401).json({ error: 'Please sign in' });
  if (req.auth.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  next();
});
const publicUser = (u) => { const { passwordHash, ...rest } = u; return rest; };

// Password-reset links: signed with the server secret + the user's CURRENT password hash, so the link stops working
// after it is used once (the hash changes) and after 30 minutes.
const signReset = (user) => jwt.sign({ uid: user.id, purpose: 'reset' }, SECRET + user.passwordHash, { expiresIn: '30m' });
async function readReset(token, getUser) {
  try {
    const raw = jwt.decode(token); if (!raw || raw.purpose !== 'reset') return null;
    const user = await getUser(raw.uid); if (!user) return null;
    jwt.verify(token, SECRET + user.passwordHash); return user;
  } catch { return null; }
}

module.exports = { signReset, readReset, sign, optionalAuth, requireAuth, requireAdmin, publicUser };
