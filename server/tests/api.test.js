const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.DB_STORAGE = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const { app } = require('../index');
const { sequelize } = require('../models');

let server;
let baseUrl;

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { status: res.status, body };
}

describe('API Playground integration tests', () => {
  before(async () => {
    await sequelize.sync({ force: true });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await sequelize.sync({ force: true });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await sequelize.close();
  });

  describe('Authentication', () => {
    it('registers a user and returns 201 with a JWT token', async () => {
      const res = await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'secret' }),
      });
      assert.equal(res.status, 201);
      assert.equal(typeof res.body.token, 'string');
    });

    it('rejects duplicate registration with 409', async () => {
      await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'secret' }),
      });
      const dup = await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'secret' }),
      });
      assert.equal(dup.status, 409);
      assert.equal(dup.body.message, 'User exists');
    });

    it('validates registration input', async () => {
      const res = await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username: '', password: '123' }),
      });
      assert.equal(res.status, 400);
      assert.ok(Array.isArray(res.body.errors));
      assert.equal(res.body.errors.length, 2);
    });

    it('logs in an existing user and rejects bad credentials', async () => {
      await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'secret' }),
      });

      const ok = await request('/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'secret' }),
      });
      assert.equal(ok.status, 200);
      assert.equal(typeof ok.body.token, 'string');

      const badPass = await request('/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'alice', password: 'wrong' }),
      });
      assert.equal(badPass.status, 401);

      const missing = await request('/login', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      assert.equal(missing.status, 400);
    });

    it('handles malformed JSON with 400', async () => {
      const res = await request('/login', {
        method: 'POST',
        body: '{invalid-json',
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Invalid JSON payload');
    });
  });

  describe('Auth middleware', () => {
    it('rejects missing, malformed, and invalid tokens', async () => {
      const noHeader = await request('/api/items');
      assert.equal(noHeader.status, 401);

      const badScheme = await request('/api/items', {
        headers: { Authorization: 'Basic abc123' },
      });
      assert.equal(badScheme.status, 401);

      const badToken = await request('/api/items', {
        headers: { Authorization: 'Bearer not-a-real-jwt' },
      });
      assert.equal(badToken.status, 401);
    });
  });

  describe('Items CRUD & security', () => {
    async function registerUser(username, password = 'secret') {
      const res = await request('/register', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      return res.body.token;
    }

    it('performs full CRUD for the authenticated user', async () => {
      const token = await registerUser('alice');
      const auth = { Authorization: `Bearer ${token}` };

      const created = await request('/api/items', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ name: 'Book', description: 'Sci-fi novel' }),
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.name, 'Book');
      assert.equal(created.body.description, 'Sci-fi novel');
      const itemId = created.body.id;

      const list = await request('/api/items', { headers: auth });
      assert.equal(list.status, 200);
      assert.equal(list.body.length, 1);

      const updated = await request(`/api/items/${itemId}`, {
        method: 'PUT',
        headers: auth,
        body: JSON.stringify({ name: 'Updated Book' }),
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.name, 'Updated Book');
      assert.equal(updated.body.description, 'Sci-fi novel');

      const deleted = await request(`/api/items/${itemId}`, {
        method: 'DELETE',
        headers: auth,
      });
      assert.equal(deleted.status, 204);

      const empty = await request('/api/items', { headers: auth });
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.body, []);
    });

    it('prevents mass assignment of UserId and id on create and update', async () => {
      const aliceToken = await registerUser('alice');
      const bobToken = await registerUser('bob');
      const aliceAuth = { Authorization: `Bearer ${aliceToken}` };
      const bobAuth = { Authorization: `Bearer ${bobToken}` };

      const created = await request('/api/items', {
        method: 'POST',
        headers: aliceAuth,
        body: JSON.stringify({ id: 999, name: 'Alice Item', UserId: 2 }),
      });
      assert.equal(created.status, 201);
      assert.notEqual(created.body.id, 999);
      assert.equal(created.body.UserId, 1);

      const updated = await request(`/api/items/${created.body.id}`, {
        method: 'PUT',
        headers: aliceAuth,
        body: JSON.stringify({ id: 888, name: 'Still Alice', UserId: 2 }),
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.id, created.body.id);
      assert.equal(updated.body.UserId, 1);

      // Verify Bob still cannot see or modify Alice's item
      const bobList = await request('/api/items', { headers: bobAuth });
      assert.equal(bobList.status, 200);
      assert.equal(bobList.body.length, 0);

      const bobUpdate = await request(`/api/items/${created.body.id}`, {
        method: 'PUT',
        headers: bobAuth,
        body: JSON.stringify({ name: 'Hijacked' }),
      });
      assert.equal(bobUpdate.status, 404);

      const bobDelete = await request(`/api/items/${created.body.id}`, {
        method: 'DELETE',
        headers: bobAuth,
      });
      assert.equal(bobDelete.status, 404);
    });

    it('validates item payloads and IDs', async () => {
      const token = await registerUser('alice');
      const auth = { Authorization: `Bearer ${token}` };

      const missingName = await request('/api/items', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ description: 'No name' }),
      });
      assert.equal(missingName.status, 400);

      const badId = await request('/api/items/not-an-int', {
        method: 'DELETE',
        headers: auth,
      });
      assert.equal(badId.status, 400);
    });
  });
});
