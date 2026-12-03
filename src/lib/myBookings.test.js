import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startOfToday, upcomingBookings } from './myBookings.js';

test('startOfToday is local midnight of the same day, and the same all day long', () => {
  const morning = new Date('2026-12-07T08:15');
  const night = new Date('2026-12-07T23:59');
  assert.equal(new Date(startOfToday(morning)).getTime(), new Date('2026-12-07T00:00').getTime());
  assert.equal(startOfToday(morning), startOfToday(night));
});

test('upcomingBookings keeps confirmed bookings that have not ended, soonest first', () => {
  const now = new Date('2026-12-07T12:00');
  const bookings = [
    { id: 'later', status: 'confirmed', start: '2026-12-09T10:00', end: '2026-12-09T11:00' },
    { id: 'running', status: 'confirmed', start: '2026-12-07T11:30', end: '2026-12-07T12:30' },
    { id: 'ended', status: 'confirmed', start: '2026-12-07T09:00', end: '2026-12-07T10:00' },
    { id: 'cancelled', status: 'cancelled', start: '2026-12-08T10:00', end: '2026-12-08T11:00' },
  ];
  assert.deepEqual(upcomingBookings(bookings, now).map((b) => b.id), ['running', 'later']);
});
