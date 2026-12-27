const env = (k, d = '') => (process.env[k] ?? d).toString().trim();

function validateProduction() {
  if (env('NODE_ENV') !== 'production') return;
  const secret = env('JWT_SECRET'), password = env('ADMIN_PASSWORD'), email = env('ADMIN_EMAIL');
  if (secret.length < 32 || secret === 'change-this-to-a-long-random-string') {
    throw new Error('Set JWT_SECRET to a unique random secret of at least 32 characters');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === 'you@example.com') {
    throw new Error('Set ADMIN_EMAIL to the store administrator’s email address');
  }
  if (password.length < 12 || ['change-me-now', 'admin123'].includes(password)) {
    throw new Error('Set ADMIN_PASSWORD to a unique password of at least 12 characters');
  }
}
module.exports = { env, validateProduction };
