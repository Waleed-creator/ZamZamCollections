const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('production rejects missing or example credentials and never falls back to a local file', () => {
  const valid = { NODE_ENV: 'production', ADMIN_EMAIL: 'shop@example.invalid', ADMIN_PASSWORD: 'fixture-password', JWT_SECRET: 'a'.repeat(32) };
  const run = (overrides) => spawnSync(process.execPath, ['-e', "require('./src/db')"], {
    env: { ...valid, ...overrides }, cwd: path.join(__dirname, '..'), encoding: 'utf8'
  });
  for (const [overrides, reason] of [
    [{ JWT_SECRET: '' }, 'JWT_SECRET'], [{ JWT_SECRET: 'change-this-to-a-long-random-string' }, 'JWT_SECRET'],
    [{ ADMIN_EMAIL: '' }, 'ADMIN_EMAIL'], [{ ADMIN_PASSWORD: 'change-me-now' }, 'ADMIN_PASSWORD'],
    [{}, 'Firebase credentials']
  ]) {
    const result = run(overrides);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(reason));
  }
});
