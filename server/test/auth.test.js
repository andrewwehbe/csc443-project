import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import { call, useTestApi } from './helpers.js';

useTestApi();
beforeEach(async () => { await User.deleteMany({}); });

const account = { name: 'Marc Hebbo', email: 'Marc@example.com', studentId: '12345', password: 'password123' };

test('registration saves a hashed password and returns a token and safe user', async () => {
  const { status, body } = await call('POST', '/api/auth/register', { body: account });
  assert.equal(status, 201);
  assert.equal(body.user.email, 'marc@example.com');
  assert.equal(body.user.passwordHash, undefined);
  assert.equal(jwt.verify(body.token, process.env.JWT_SECRET).sub, body.user.id);
  const stored = await User.findById(body.user.id).select('+passwordHash');
  assert.match(stored.passwordHash, /^\$2/);
  assert.equal(await bcrypt.compare(account.password, stored.passwordHash), true);
});

test('registration rejects duplicate emails regardless of case', async () => {
  await call('POST', '/api/auth/register', { body: account });
  const response = await call('POST', '/api/auth/register', { body: { ...account, email: 'MARC@example.com' } });
  assert.equal(response.status, 409);
});

test('registration rejects missing fields, invalid emails and short passwords', async () => {
  for (const body of [
    { ...account, name: '' }, { ...account, studentId: '' },
    { ...account, email: 'invalid' }, { ...account, password: 'short' },
    { ...account, email: 123 },
  ]) {
    assert.equal((await call('POST', '/api/auth/register', { body })).status, 400);
  }
});
