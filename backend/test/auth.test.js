import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/auth.js';

const secret = 'test-secret-with-more-than-thirty-two-characters';
const users = new Map();

class TestUser {
  constructor({ name, email, password }) {
    this._id = String(users.size + 1);
    this.name = name;
    this.email = email;
    this.password = password;
    this.createdAt = new Date('2026-01-01T00:00:00.000Z');
  }

  async save() {
    this.password = await bcrypt.hash(this.password, 4);
    users.set(this.email, this);
  }

  static findOne({ email }) {
    const query = {
      select: async () => users.get(email) || null,
      then: (resolve, reject) => Promise.resolve(users.get(email) || null).then(resolve, reject),
    };
    return query;
  }

  static async findById(id) {
    return [...users.values()].find((user) => user._id === String(id)) || null;
  }
}

let server;
let baseUrl;

before(async () => {
  users.clear();
  const routes = createAuthRouter({ UserModel: TestUser, secretProvider: () => secret, expiresIn: '10m' });
  server = createApp({ authRoutes: routes }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, data: await response.json() };
}

test('registers a normalized user with a hashed password and signed JWT', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: ' Ada ', email: 'ADA@example.com', password: 'correct horse battery' },
  });
  assert.equal(response.status, 201);
  assert.equal(data.user.email, 'ada@example.com');
  assert.equal('password' in data.user, false);
  assert.notEqual(users.get('ada@example.com').password, 'correct horse battery');
  assert.equal(jwt.verify(data.token, secret).sub, data.user.id);
});

test('rejects invalid input and duplicate email registrations', async () => {
  const invalid = await request('/register', {
    method: 'POST', body: { name: '', email: 'bad', password: 'short' },
  });
  assert.equal(invalid.response.status, 400);
  const duplicate = await request('/register', {
    method: 'POST', body: { name: 'Ada Two', email: 'ADA@example.com', password: 'correct horse battery' },
  });
  assert.equal(duplicate.response.status, 409);
});

test('authenticates, rejects invalid credentials, and returns the current user', async () => {
  const wrongPassword = await request('/login', {
    method: 'POST', body: { email: 'ada@example.com', password: 'wrong password' },
  });
  const unknownUser = await request('/login', {
    method: 'POST', body: { email: 'missing@example.com', password: 'wrong password' },
  });
  assert.equal(wrongPassword.response.status, 401);
  assert.deepEqual(wrongPassword.data, unknownUser.data);

  const login = await request('/login', {
    method: 'POST', body: { email: 'ada@example.com', password: 'correct horse battery' },
  });
  assert.equal(login.response.status, 200);
  const current = await request('/me', { token: login.data.token });
  assert.equal(current.response.status, 200);
  assert.equal(current.data.user.email, 'ada@example.com');
  assert.equal('password' in current.data.user, false);
});

test('protects the current-user endpoint against absent or invalid tokens', async () => {
  assert.equal((await request('/me')).response.status, 401);
  assert.equal((await request('/me', { token: 'not-a-token' })).response.status, 401);
});