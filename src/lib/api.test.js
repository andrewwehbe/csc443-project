import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { API_URL, ApiError, api, clearSession, getSession, onSignedOut, saveSession, toProblems } from './api.js';

// A pretend browser: localStorage in memory, and fetch answered by `reply`, recording each request.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
let requests;
let reply;
globalThis.fetch = async (url, options) => {
  requests.push({ url, ...options });
  return reply(url, options);
};
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  store.clear();
  requests = [];
  reply = () => answer(200, { ok: true });
});

test('uses the live Render API unless VITE_API_URL says otherwise', () => {
  assert.equal(API_URL, 'https://ghurfa-api.onrender.com');
});

test('a GET returns the parsed JSON and sends no token when signed out', async () => {
  reply = () => answer(200, [{ id: 'r1' }]);
  assert.deepEqual(await api('/api/rooms'), [{ id: 'r1' }]);
  assert.equal(requests[0].url, 'https://ghurfa-api.onrender.com/api/rooms');
  assert.equal(requests[0].headers.Authorization, undefined);
});

test('signed in: the token goes in the Authorization header and the body is sent as JSON', async () => {
  saveSession({ token: 'abc', user: { id: 'u1', name: 'Lara Haddad' } });
  await api('/api/bookings', { method: 'POST', body: { roomId: 'r1' } });
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].headers.Authorization, 'Bearer abc');
  assert.equal(requests[0].headers['Content-Type'], 'application/json');
  assert.equal(requests[0].body, '{"roomId":"r1"}');
});

test('an error answer becomes an ApiError with the server sentence and the house-rule problems', async () => {
  const problems = [{ rule: 'overlap', message: 'This room is already booked from 10:00 to 11:00.' }];
  reply = () => answer(409, { error: problems[0].message, problems });
  const err = await api('/api/bookings', { method: 'POST', body: {} }).catch((e) => e);
  assert.ok(err instanceof ApiError);
  assert.equal(err.status, 409);
  assert.equal(err.message, problems[0].message);
  assert.deepEqual(toProblems(err), problems);
});

test('a 401 on a saved token forgets the session and tells the app (onSignedOut)', async () => {
  const target = new EventTarget();
  globalThis.addEventListener = target.addEventListener.bind(target);
  globalThis.removeEventListener = target.removeEventListener.bind(target);
  globalThis.dispatchEvent = target.dispatchEvent.bind(target);
  let signedOut = 0;
  const stop = onSignedOut(() => signedOut++);

  saveSession({ token: 'old', user: { id: 'u1' } });
  reply = () => answer(401, { error: 'Your session has expired. Sign in again.' });
  await assert.rejects(api('/api/bookings', { method: 'POST', body: {} }), { status: 401 });
  assert.equal(getSession(), null);
  assert.equal(signedOut, 1);

  // signed out already: a 401 ("Sign in first.") does not fire again
  await assert.rejects(api('/api/bookings', { method: 'POST', body: {} }), { status: 401 });
  assert.equal(signedOut, 1);
  stop();
});

test('no connection: status 0 and a sentence the screen can show', async () => {
  reply = () => { throw new TypeError('fetch failed'); };
  const err = await api('/api/rooms').catch((e) => e);
  assert.equal(err.status, 0);
  assert.match(err.message, /Cannot reach the server/);
  assert.deepEqual(toProblems(err), [{ rule: 'server', message: err.message }]);
});

test('session: save, read back, clear; broken storage reads as signed out', () => {
  saveSession({ token: 't', user: { id: 'u2', name: 'Omar Khoury' } });
  assert.deepEqual(getSession(), { token: 't', user: { id: 'u2', name: 'Omar Khoury' } });
  clearSession();
  assert.equal(getSession(), null);
  store.set('ghurfa.session', '{not json');
  assert.equal(getSession(), null);
});
