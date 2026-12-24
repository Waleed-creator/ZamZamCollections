const env = (k, d = '') => (process.env[k] ?? d).toString().trim();
module.exports = { env };
