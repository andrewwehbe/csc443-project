import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import Booking from '../src/models/Booking.js';
import { call, day, tokenFor, useTestApi } from './helpers.js';

useTestApi();
beforeEach(async () => { await Promise.all([User.deleteMany({}), Room.deleteMany({}), Booking.deleteMany({})]); });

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

test('login returns a token that can create a booking', async () => {
  await call('POST', '/api/auth/register', { body: account });
  const login = await call('POST', '/api/auth/login', { body: { email: 'MARC@example.com', password: account.password } });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.passwordHash, undefined);
  await Room.create({ _id: 'r1', name: 'Study room', building: 'Library', floor: 1, capacity: 4 });
  const booking = await call('POST', '/api/bookings', { token: login.body.token, body: { roomId: 'r1', start: day(2, 10), end: day(2, 11), attendees: 1, purpose: 'Study' } });
  assert.equal(booking.status, 201);
  assert.equal(booking.body.userId, login.body.user.id);
});

test('login rejects missing fields and gives the same answer for wrong email and password', async () => {
  await call('POST', '/api/auth/register', { body: account });
  assert.equal((await call('POST', '/api/auth/login', { body: { email: account.email } })).status, 400);
  const wrong = await call('POST', '/api/auth/login', { body: { email: account.email, password: 'wrong' } });
  const unknown = await call('POST', '/api/auth/login', { body: { email: 'unknown@example.com', password: 'wrong' } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error, unknown.body.error);
});

test('me requires a valid token and handles deleted accounts', async () => {
  const registered = await call('POST', '/api/auth/register', { body: account });
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: 'garbage' })).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: tokenFor(registered.body.user.id, { expiresIn: -10 }) })).status, 401);
  const me = await call('GET', '/api/auth/me', { token: registered.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.id, registered.body.user.id);
  assert.equal(me.body.passwordHash, undefined);
  await User.deleteMany({});
  assert.equal((await call('GET', '/api/auth/me', { token: registered.body.token })).status, 404);
});
