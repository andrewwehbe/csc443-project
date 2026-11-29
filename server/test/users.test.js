import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import User from '../src/models/User.js';
import { errorHandler } from '../src/middleware/errors.js';
import { baseUrl, call, useTestApi } from './helpers.js';

useTestApi();

beforeEach(async () => {
  await User.deleteMany({});
  await User.insertMany([
    { _id: 'u2', name: 'Omar Khoury', email: 'omar@lau.edu', studentId: '202204417', passwordHash: 'x' },
    { _id: 'u1', name: 'Lara Haddad', email: 'lara@lau.edu', studentId: '202301184', passwordHash: 'x' },
  ]);
});

test('GET /api/users: id and name only, sorted by name; email, student ID and hash stay private', async () => {
  const { status, body } = await call('GET', '/api/users');
  assert.equal(status, 200);
  assert.deepEqual(body, [{ id: 'u1', name: 'Lara Haddad' }, { id: 'u2', name: 'Omar Khoury' }]);
});

test('GET /api/users/:id: 200, or 404 when the user does not exist', async () => {
  assert.deepEqual((await call('GET', '/api/users/u2')).body, { id: 'u2', name: 'Omar Khoury' });
  assert.equal((await call('GET', '/api/users/nobody')).status, 404);
});

test('a second account with the same email is a 409 with a plain message, not a 500', async () => {
  const err = await User.create({ name: 'Copy', email: 'LARA@lau.edu', passwordHash: 'x' }).catch((e) => e);
  let sent;
  const res = { status(code) { sent = { code }; return this; }, json(body) { sent.body = body; } };
  errorHandler(err, {}, res, () => {});
  assert.equal(sent.code, 409);
  assert.match(sent.body.error, /already exists/);
});

test('CORS: GitHub Pages and Vite on any localhost port may read answers, other sites may not', async () => {
  const allowed = async (origin) => (await fetch(`${baseUrl()}/api/health`, { headers: { Origin: origin } })).headers.get('access-control-allow-origin');
  assert.equal(await allowed('https://andrewwehbe.github.io'), 'https://andrewwehbe.github.io');
  assert.equal(await allowed('http://localhost:5174'), 'http://localhost:5174');
  assert.equal(await allowed('https://evil.example'), null);
});
