import { dateKey } from './time.js';

// Helpers for Andrew's booking screens (Book a room, Edit booking, My bookings).

// Local midnight today, as an ISO date. The booking form loads every booking from this moment on
// (GET /api/bookings?from=...), which is all it needs to show clashes and the one-per-day rule while
// the time is chosen. It changes only once a day, so the request is not repeated on every render.
export function startOfToday(now = new Date()) {
  return new Date(`${dateKey(now)}T00:00`).toISOString();
}

// The bookings My bookings lists: confirmed and not ended yet, soonest first.
export function upcomingBookings(bookings, now = new Date()) {
  return bookings
    .filter((b) => b.status === 'confirmed' && new Date(b.end) > now)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
}
