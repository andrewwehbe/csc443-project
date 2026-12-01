import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import Room from '../src/models/Room.js';
import { call, useTestApi } from './helpers.js';

useTestApi();

// Inserted out of order on purpose, so the tests prove the API sorts them.
beforeEach(async () => {
  await Room.deleteMany({});
  await Room.insertMany([
    { _id: 'r6', name: 'Study Room 210', building: 'Main Library', floor: 2, capacity: 8, amenities: ['whiteboard', 'screen', 'power'], photo: 'rooms/r6.svg' },
    { _id: 'r9', name: 'Group Room E1', building: 'Engineering Library', floor: 1, capacity: 4, amenities: ['whiteboard', 'power'], photo: 'rooms/r9.svg' },
    { _id: 'r2', name: 'Study Room 105', building: 'Main Library', floor: 1, capacity: 4, amenities: ['power'], photo: 'rooms/r2.svg' },
    { _id: 'r4', name: 'Study Room 201', building: 'Main Library', floor: 2, capacity: 2, amenities: ['power'], status: 'out-of-service', photo: 'rooms/r4.svg' },
    { _id: 'r1', name: 'Study Room 104', building: 'Main Library', floor: 1, capacity: 4, amenities: ['whiteboard', 'power'], photo: 'rooms/r1.svg' },
  ]);
});

const ids = (rooms) => rooms.map((room) => room.id);

test('GET /api/rooms: every room, sorted by building, then floor, then name', async () => {
  const { status, body } = await call('GET', '/api/rooms');
  assert.equal(status, 200);
  assert.deepEqual(ids(body), ['r9', 'r1', 'r2', 'r4', 'r6']);
});

test('GET /api/rooms: a room has the fields the screens use, and nothing internal', async () => {
  const { body } = await call('GET', '/api/rooms');
  assert.deepEqual(body.find((room) => room.id === 'r4'), {
    id: 'r4', name: 'Study Room 201', building: 'Main Library', floor: 2, capacity: 2,
    amenities: ['power'], status: 'out-of-service', photo: 'rooms/r4.svg',
  });
  assert.ok(body.every((room) => !('_id' in room) && !('lock' in room)));
});

test('GET /api/rooms?building=: only that building', async () => {
  const { status, body } = await call('GET', '/api/rooms?building=Main%20Library');
  assert.equal(status, 200);
  assert.deepEqual(ids(body), ['r1', 'r2', 'r4', 'r6']);
  assert.deepEqual((await call('GET', '/api/rooms?building=Science%20Library')).body, []);
});

test('GET /api/rooms?floor=: only that floor, alone or with a building', async () => {
  assert.deepEqual(ids((await call('GET', '/api/rooms?floor=1')).body), ['r9', 'r1', 'r2']);
  assert.deepEqual(ids((await call('GET', '/api/rooms?building=Main%20Library&floor=2')).body), ['r4', 'r6']);
  assert.deepEqual((await call('GET', '/api/rooms?building=Engineering%20Library&floor=2')).body, []);
});

test('GET /api/rooms?floor= that is not a whole number answers 400 with a sentence', async () => {
  for (const floor of ['2.5', 'two', '', '1e1']) {
    const { status, body } = await call('GET', `/api/rooms?floor=${floor}`);
    assert.equal(status, 400, `floor=${floor}`);
    assert.match(body.error, /whole number/);
  }
  assert.equal((await call('GET', '/api/rooms?floor=1&floor=2')).status, 400);
});

test('GET /api/rooms/:id: one room, 200', async () => {
  const { status, body } = await call('GET', '/api/rooms/r1');
  assert.equal(status, 200);
  assert.equal(body.id, 'r1');
  assert.equal(body.name, 'Study Room 104');
});

test('GET /api/rooms/:id: a room that does not exist answers 404 with a sentence', async () => {
  const { status, body } = await call('GET', '/api/rooms/r99');
  assert.equal(status, 404);
  assert.match(body.error, /no study room/);
});

test('rooms are read-only: there is no POST, PATCH or DELETE on /api/rooms', async () => {
  assert.equal((await call('POST', '/api/rooms', { user: 'u1', body: { name: 'Mine' } })).status, 404);
  assert.equal((await call('PATCH', '/api/rooms/r1', { user: 'u1', body: { capacity: 99 } })).status, 404);
  assert.equal((await call('DELETE', '/api/rooms/r1', { user: 'u1' })).status, 404);
  assert.equal((await Room.findById('r1')).capacity, 4);
});
