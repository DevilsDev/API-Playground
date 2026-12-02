const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const configPath = require.resolve('../config');
const originalEnv = { ...process.env };

function loadConfig(envOverrides) {
  delete require.cache[configPath];
  for (const key of [
    'NODE_ENV',
    'JWT_SECRET',
    'PORT',
    'DB_DIALECT',
    'DB_STORAGE',
    'DB_HOST',
    'DB_PORT',
    'DB_NAME',
    'DB_USER',
    'DB_PASS',
  ]) {
    delete process.env[key];
  }
  Object.assign(process.env, envOverrides);
  return require('../config');
}

describe('config', () => {
  afterEach(() => {
    delete require.cache[configPath];
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
  });

  it('throws in production when JWT_SECRET is not set', () => {
    assert.throws(
      () => loadConfig({ NODE_ENV: 'production' }),
      /JWT_SECRET environment variable must be set in production/
    );
  });

  it('loads production database settings from env vars', () => {
    const cfg = loadConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'prod-secret',
      DB_DIALECT: 'postgres',
      DB_HOST: 'db.internal',
      DB_PORT: '5432',
      DB_NAME: 'appdb',
      DB_USER: 'appuser',
      DB_PASS: 'apppass',
    });

    assert.equal(cfg.JWT_SECRET, 'prod-secret');
    assert.deepEqual(cfg.DATABASE, {
      dialect: 'postgres',
      host: 'db.internal',
      port: 5432,
      name: 'appdb',
      user: 'appuser',
      pass: 'apppass',
    });
  });
});
