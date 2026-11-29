import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import Booking from '../src/models/Booking.js';
import Room from '../src/models/Room.js';
import User from '../src/models/User.js';

// Runs the real app against a throwaway MongoDB (a replica set, because the booking routes use transactions).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

let mongo;
let server;
let base;

const tokenFor = (userId, options = { expiresIn: '1h' }) => jwt.sign({ sub: userId }, process.env.JWT_SECRET, options);
const day = (offset, hh) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hh, 0, 0, 0); return d.toISOString(); };

async function call(method, path, { user, token, body, raw } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = `Bearer ${tokenFor(user)}`;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: raw ?? (body && JSON.stringify(body)) });
  return { status: res.status, body: await res.json() };
}

const newBooking = (overrides = {}) => ({ roomId: 'r1', start: day(2, 10), end: day(2, 11), attendees: 3, purpose: 'Group study', ...overrides });

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(mongo.getUri());
  await Promise.all([Booking.init(), Room.init(), User.init()]);   // create collections before any transaction
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Booking.deleteMany({}), Room.deleteMany({}), User.deleteMany({})]);
  await Room.insertMany([
    { _id: 'r1', name: 'Study Room 104', building: 'Main Library', floor: 1, capacity: 4 },
    { _id: 'r2', name: 'Study Room 105', building: 'Main Library', floor: 1, capacity: 4 },
    { _id: 'r4', name: 'Study Room 201', building: 'Main Library', floor: 2, capacity: 2, status: 'out-of-service' },
  ]);
  await User.insertMany([
    { _id: 'u1', name: 'Lara Haddad', email: 'lara@lau.edu', passwordHash: 'x' },
    { _id: 'u2', name: 'Omar Khoury', email: 'omar@lau.edu', passwordHash: 'x' },
  ]);
  await Booking.create({ _id: 'b1', roomId: 'r1', userId: 'u1', start: day(1, 10), end: day(1, 12), attendees: 2, purpose: 'Calculus' });
  await Booking.create({ _id: 'b2', roomId: 'r2', userId: 'u2', start: day(1, 14), end: day(1, 15), attendees: 2, purpose: 'Stats' });
});

describe('reading', () => {
  test('GET /api/bookings lists bookings from the database with id, not _id', async () => {
    const { status, body } = await call('GET', '/api/bookings');
    assert.equal(status, 200);
    assert.deepEqual(body.map((b) => b.id), ['b1', 'b2']);
    assert.equal(body[0]._id, undefined);
  });

  test('filters by room and by user', async () => {
    assert.deepEqual((await call('GET', '/api/bookings?roomId=r2')).body.map((b) => b.id), ['b2']);
    assert.deepEqual((await call('GET', '/api/bookings?userId=u1')).body.map((b) => b.id), ['b1']);
  });

  test('GET one: 200, or 404 when it does not exist', async () => {
    assert.equal((await call('GET', '/api/bookings/b1')).body.purpose, 'Calculus');
    assert.equal((await call('GET', '/api/bookings/nope')).status, 404);
  });

  test('a bad date filter is a 400, an unknown path a JSON 404', async () => {
    assert.equal((await call('GET', '/api/bookings?from=yesterday')).status, 400);
    const missing = await call('GET', '/api/nothing-here');
    assert.equal(missing.status, 404);
    assert.match(missing.body.error, /no GET/);
  });
});

describe('authentication: 401', () => {
  test('no token, a forged token and an expired token are all refused', async () => {
    assert.equal((await call('POST', '/api/bookings', { body: newBooking() })).status, 401);
    const forged = jwt.sign({ sub: 'u1' }, 'not-our-secret');
    assert.equal((await call('POST', '/api/bookings', { token: forged, body: newBooking() })).status, 401);
    const expired = await call('POST', '/api/bookings', { token: tokenFor('u1', { expiresIn: -10 }), body: newBooking() });
    assert.equal(expired.status, 401);
    assert.match(expired.body.error, /expired/);
  });
});

describe('creating', () => {
  test('201, and the owner is the user in the token even if the body names someone else', async () => {
    const { status, body } = await call('POST', '/api/bookings', { user: 'u2', body: newBooking({ userId: 'u1', status: 'cancelled' }) });
    assert.equal(status, 201);
    assert.equal(body.userId, 'u2');
    assert.equal(body.status, 'confirmed');
    assert.equal(await Booking.countDocuments(), 3);
  });

  test('bad fields are a 400 with a message the form can show', async () => {
    const cases = [
      [{ roomId: 'r99' }, /room that exists/],
      [{ start: 'soon' }, /start as a date/],
      [{ start: day(-1, 10), end: day(-1, 11) }, /already passed/],
      [{ end: day(2, 9) }, /after the start/],
      [{ attendees: 0 }, /1 or more/],
      [{ attendees: 9 }, /seats 4/],
      [{ purpose: '   ' }, /what the room is for/],
    ];
    for (const [change, message] of cases) {
      const { status, body } = await call('POST', '/api/bookings', { user: 'u2', body: newBooking(change) });
      assert.equal(status, 400, JSON.stringify(change));
      assert.match(body.error, message);
    }
  });

  test('invalid JSON is a 400 in JSON, not an HTML stack trace', async () => {
    const { status, body } = await call('POST', '/api/bookings', { user: 'u2', raw: '{"roomId": ' });
    assert.equal(status, 400);
    assert.match(body.error, /not valid JSON/);
  });

  test('house rules on the server: overlap 409, over 2 hours 400, one a day 409, out of service 409', async () => {
    const overlap = await call('POST', '/api/bookings', { user: 'u2', body: newBooking({ start: day(1, 11), end: day(1, 13) }) });
    assert.equal(overlap.status, 409);
    assert.equal(overlap.body.problems[0].rule, 'overlap');

    const long = await call('POST', '/api/bookings', { user: 'u2', body: newBooking({ start: day(2, 10), end: day(2, 13) }) });
    assert.equal(long.status, 400);
    assert.equal(long.body.problems[0].rule, 'max-length');

    const second = await call('POST', '/api/bookings', { user: 'u1', body: newBooking({ roomId: 'r2', start: day(1, 16), end: day(1, 17) }) });
    assert.equal(second.status, 409);
    assert.equal(second.body.problems[0].rule, 'one-per-day');

    const broken = await call('POST', '/api/bookings', { user: 'u2', body: newBooking({ roomId: 'r4', attendees: 1 }) });
    assert.equal(broken.status, 409);
    assert.equal(broken.body.problems[0].rule, 'out-of-service');
  });

  test('touching bookings are fine: 11:00 to 12:00 right after 10:00 to 11:00', async () => {
    assert.equal((await call('POST', '/api/bookings', { user: 'u2', body: newBooking() })).status, 201);
    const next = await call('POST', '/api/bookings', { user: 'u1', body: newBooking({ start: day(2, 11), end: day(2, 12) }) });
    assert.equal(next.status, 201);
  });
});

describe('the same request twice at the same moment', () => {
  test('two people, same room, same time: exactly one wins, the other gets 409', async () => {
    const results = await Promise.all(['u1', 'u2'].map((user) => call('POST', '/api/bookings', { user, body: newBooking() })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await Booking.countDocuments({ start: new Date(day(2, 10)) }), 1);
  });

  test('one person, two rooms, same day: only one booking is kept', async () => {
    const results = await Promise.all(['r1', 'r2'].map((roomId) => call('POST', '/api/bookings', { user: 'u2', body: newBooking({ roomId }) })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  });
});

describe('authorisation: only the owner may change or cancel', () => {
  test("user A's valid token on user B's booking: 403, and nothing changes", async () => {
    const edit = await call('PATCH', '/api/bookings/b2', { user: 'u1', body: { purpose: 'Mine now' } });
    assert.equal(edit.status, 403);
    const cancel = await call('DELETE', '/api/bookings/b2', { user: 'u1' });
    assert.equal(cancel.status, 403);
    const b2 = await Booking.findById('b2');
    assert.equal(b2.purpose, 'Stats');
    assert.equal(b2.status, 'confirmed');
  });

  test('the owner can edit: 200, rules checked again, the booking never clashes with itself', async () => {
    const moved = await call('PATCH', '/api/bookings/b1', { user: 'u1', body: { start: day(1, 11), end: day(1, 13), purpose: 'Calculus II' } });
    assert.equal(moved.status, 200);
    assert.equal(moved.body.purpose, 'Calculus II');
    const tooLong = await call('PATCH', '/api/bookings/b1', { user: 'u1', body: { end: day(1, 15) } });
    assert.equal(tooLong.status, 400);
  });

  test('the owner can cancel once: 200 then 409; a missing booking is 404', async () => {
    const first = await call('DELETE', '/api/bookings/b1', { user: 'u1' });
    assert.equal(first.status, 200);
    assert.equal(first.body.status, 'cancelled');
    assert.equal((await call('DELETE', '/api/bookings/b1', { user: 'u1' })).status, 409);
    assert.equal((await call('PATCH', '/api/bookings/b1', { user: 'u1', body: { purpose: 'x' } })).status, 409);
    assert.equal((await call('DELETE', '/api/bookings/nope', { user: 'u1' })).status, 404);
  });
});
