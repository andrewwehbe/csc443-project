import { Router } from 'express';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import { HttpError } from '../middleware/errors.js';
// The Availability screen's own filters, so the screen and the API always agree on which rooms fit.
import { filterRooms, isDay, shiftDay } from '../../../src/lib/availabilityFilters.js';

const router = Router();

// GET /api/availability?date=2026-12-03&capacity=4&match=exact&amenity=whiteboard&amenity=screen
// Only date is required. No token, like GET /api/bookings: anyone may see what is free before signing in.
// Answers { date, rooms, bookings }: the rooms that fit the filters, and every booking of those rooms
// that overlaps that day, cancelled ones included (the timeline skips them itself).
router.get('/', async (req, res) => {
  const { date, capacity, match, amenity } = req.query;
  // typeof: ?date= given twice arrives as a list.
  if (typeof date !== 'string' || !isDay(date)) {
    throw new HttpError(400, 'Send the day as date=YYYY-MM-DD, for example date=2026-12-03.');
  }
  if (capacity !== undefined && !/^[1-9]\d*$/.test(capacity)) {
    throw new HttpError(400, 'The capacity must be a whole number of people, 1 or more, for example capacity=4.');
  }
  const filters = {
    capacity: Number(capacity ?? 0),                          // 0 = any size
    exact: match === 'exact',                                 // otherwise capacity is a minimum
    amenities: amenity === undefined ? [] : [].concat(amenity), // one ?amenity= is a string, several a list
  };

  // The day runs from midnight to the next midnight, Beirut time (app.js sets the server's time zone).
  // The next day's midnight, not start + 24 hours, so a day with a clock change still ends at midnight.
  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(`${shiftDay(date, 1)}T00:00:00`);

  const rooms = filterRooms(await Room.find().sort({ building: 1, floor: 1, name: 1 }), filters);
  const bookings = await Booking.find({
    roomId: { $in: rooms.map((room) => room.id) },
    start: { $lt: dayEnd },   // starts before the day is over
    end: { $gt: dayStart },   // and ends after it began: one ending at midnight belongs to the day before
  }).sort({ start: 1 });

  res.json({ date, rooms, bookings });
});

export default router;
