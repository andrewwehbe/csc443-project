import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import Booking from '../src/models/Booking.js';
import Room from '../src/models/Room.js';
import { call, useTestApi } from './helpers.js';

useTestApi();

const DAY = '2026-12-03';
// A Beirut time on a day. Beirut is UTC+2 in December.
const at = (day, hhmm) => new Date(`${day}T${hhmm}:00+02:00`);

beforeEach(async () => {
  await Promise.all([Room.deleteMany({}), Booking.deleteMany({})]);
  await Room.insertMany([
    { _id: 'r1', name: 'Study Room 104', building: 'Main Library', floor: 1, capacity: 4, amenities: ['whiteboard', 'power'] },
    { _id: 'r3', name: 'Study Room 112', building: 'Main Library', floor: 1, capacity: 6, amenities: ['whiteboard', 'screen', 'power'] },
    { _id: 'r4', name: 'Study Room 201', building: 'Main Library', floor: 2, capacity: 2, amenities: ['power'], status: 'out-of-service' },
    { _id: 'r5', name: 'Study Room 202', building: 'Main Library', floor: 2, capacity: 2, amenities: [] },
    { _id: 'r9', name: 'Group Room E1', building: 'Engineering Library', floor: 1, capacity: 4, amenities: ['whiteboard', 'power'] },
  ]);
  const booking = (id, roomId, start, end, status = 'confirmed') =>
    ({ _id: id, roomId, userId: 'u1', start, end, attendees: 2, purpose: 'Revision', status });
  await Booking.insertMany([
    booking('b3', 'r1', at(DAY, '16:00'), at(DAY, '17:00'), 'cancelled'),
    booking('b1', 'r1', at(DAY, '10:00'), at(DAY, '12:00')),
    booking('b2', 'r3', at(DAY, '14:00'), at(DAY, '15:30')),
    booking('b4', 'r5', at('2026-12-02', '23:00'), at(DAY, '00:00')),          // ends at this day's midnight
    booking('b5', 'r5', at('2026-12-04', '00:00'), at('2026-12-04', '01:00')), // still 3 December in UTC
    booking('b6', 'r9', at('2026-12-04', '10:00'), at('2026-12-04', '11:00')),
  ]);
});

const ids = (list) => list.map((item) => item.id);
const availability = async (query) => (await call('GET', `/api/availability?${query}`)).body;

test('GET /api/availability?date=: every room, and the bookings of that day, cancelled ones too, no token', async () => {
  const { status, body } = await call('GET', `/api/availability?date=${DAY}`);
  assert.equal(status, 200);
  assert.equal(body.date, DAY);
  // Sorted like /api/rooms; the room out of service is still listed (its timeline says so).
  assert.deepEqual(ids(body.rooms), ['r9', 'r1', 'r3', 'r4', 'r5']);
  assert.deepEqual(ids(body.bookings), ['b1', 'b2', 'b3']);
  assert.equal(body.bookings[0].start, at(DAY, '10:00').toISOString());
});

test('the day runs from midnight to midnight, Beirut time', async () => {
  // b4 ends exactly at midnight: it belongs to the day before, not to this one.
  assert.deepEqual(ids((await availability('date=2026-12-02')).bookings), ['b4']);
  // b5 starts at midnight on the 4th, which is still the 3rd in UTC: it is not part of the 3rd.
  assert.ok(!ids((await availability(`date=${DAY}`)).bookings).includes('b5'));
  assert.deepEqual(ids((await availability('date=2026-12-04')).bookings), ['b5', 'b6']);
});

test('capacity is a minimum, or the exact size with match=exact', async () => {
  assert.deepEqual(ids((await availability(`date=${DAY}&capacity=4`)).rooms), ['r9', 'r1', 'r3']);
  assert.deepEqual(ids((await availability(`date=${DAY}&capacity=4&match=exact`)).rooms), ['r9', 'r1']);
  assert.deepEqual(ids((await availability(`date=${DAY}&capacity=5&match=exact`)).rooms), []);
});

test('every ticked amenity is required', async () => {
  assert.deepEqual(ids((await availability(`date=${DAY}&amenity=whiteboard`)).rooms), ['r9', 'r1', 'r3']);
  assert.deepEqual(ids((await availability(`date=${DAY}&amenity=whiteboard&amenity=screen`)).rooms), ['r3']);
});

test('only the bookings of the rooms that fit come back', async () => {
  const body = await availability(`date=${DAY}&amenity=screen`);
  assert.deepEqual(ids(body.rooms), ['r3']);
  assert.deepEqual(ids(body.bookings), ['b2']);
});

test('no room fits: 200 with empty lists, not an error', async () => {
  const { status, body } = await call('GET', `/api/availability?date=${DAY}&capacity=50`);
  assert.equal(status, 200);
  assert.deepEqual(body, { date: DAY, rooms: [], bookings: [] });
});

test('a missing or malformed date answers 400 with a sentence', async () => {
  for (const query of ['', 'date=', 'date=tomorrow', 'date=2026-12-3', 'date=03/12/2026', 'date=2026-02-30', 'date=2026-13-01', `date=${DAY}&date=2026-12-04`]) {
    const { status, body } = await call('GET', `/api/availability?${query}`);
    assert.equal(status, 400, query);
    assert.match(body.error, /date=YYYY-MM-DD/);
  }
});

test('a capacity that is not a whole number of people answers 400', async () => {
  for (const capacity of ['abc', '0', '-1', '2.5', '', '04']) {
    const { status, body } = await call('GET', `/api/availability?date=${DAY}&capacity=${capacity}`);
    assert.equal(status, 400, `capacity=${capacity}`);
    assert.match(body.error, /whole number/);
  }
  assert.equal((await call('GET', `/api/availability?date=${DAY}&capacity=2&capacity=4`)).status, 400);
});
