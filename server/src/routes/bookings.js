import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
// The same house rules the front end checks, so both sides always agree. The server is the authority.
import { checkHouseRules } from '../../../src/lib/bookingRules.js';

const router = Router();

// Breaking these rules clashes with a booking that already exists, so the answer is 409 Conflict.
// The only other rule, max-length, is wrong on its own, so it is a 400 like any bad field.
const CONFLICT_RULES = ['overlap', 'one-per-day', 'out-of-service'];

// GET /api/bookings?roomId=r3&userId=u1&from=<ISO>&to=<ISO>   (no token: timelines show everyone's bookings)
router.get('/', async (req, res) => {
  const { roomId, userId, from, to } = req.query;
  const filter = {};
  if (roomId) filter.roomId = String(roomId);
  if (userId) filter.userId = String(userId);
  if (from) filter.end = { $gt: toDate(from, 'from') };     // still running after `from`
  if (to) filter.start = { $lt: toDate(to, 'to') };         // starting before `to`
  res.json(await Booking.find(filter).sort({ start: 1 }));
});

// GET /api/bookings/:id
router.get('/:id', async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new HttpError(404, 'This booking no longer exists.');
  res.json(booking);
});

// POST /api/bookings   body { roomId, start, end, attendees, purpose }
router.post('/', requireAuth, async (req, res) => {
  res.status(201).json(await saveBooking(req, null));
});

// PATCH /api/bookings/:id   body: any of { roomId, start, end, attendees, purpose }
router.patch('/:id', requireAuth, async (req, res) => {
  const booking = await loadOwnBooking(req);
  if (booking.status !== 'confirmed' || booking.start <= new Date()) {
    throw new HttpError(409, 'This booking has already started, ended or been cancelled, so it can no longer be changed.');
  }
  res.json(await saveBooking(req, booking));
});

// DELETE /api/bookings/:id   cancels the booking. It stays in the database so History can still show it.
router.delete('/:id', requireAuth, async (req, res) => {
  const booking = await loadOwnBooking(req);
  if (booking.status === 'cancelled') throw new HttpError(409, 'This booking is already cancelled.');
  if (booking.end <= new Date()) throw new HttpError(409, 'This booking has already ended, so it cannot be cancelled.');
  booking.status = 'cancelled';
  res.json(await booking.save());
});

// Authorisation: load the record and compare ITS owner with the user in the token.
// The id in the token was signed by the server, so the client cannot fake it; an id in the body could be faked.
async function loadOwnBooking(req) {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new HttpError(404, 'This booking no longer exists.');
  if (booking.userId !== req.userId) throw new HttpError(403, 'You can only change your own bookings.');
  return booking;
}

// Creates a booking (existing = null) or changes one, after checking the fields and the house rules.
async function saveBooking(req, existing) {
  const body = req.body ?? {};
  const now = new Date();
  // Only these five fields come from the client. The id, the owner and the status never do.
  const draft = {
    id: existing?.id,
    userId: req.userId,
    roomId: body.roomId ?? existing?.roomId,
    start: body.start ?? existing?.start,
    end: body.end ?? existing?.end,
    attendees: body.attendees ?? existing?.attendees,
    purpose: body.purpose ?? existing?.purpose,
  };
  const room = typeof draft.roomId === 'string' ? await Room.findById(draft.roomId) : null;
  checkFields(draft, room, now);

  const session = await mongoose.startSession();
  try {
    let saved;
    // Everything inside runs as one transaction. Two requests for the same room (or the same user) at the
    // same moment both bump that room's (or user's) lock; MongoDB lets one commit and makes the other retry,
    // and on the retry it sees the first booking, so the house rules refuse it.
    await session.withTransaction(async () => {
      await Room.updateOne({ _id: room.id }, { $inc: { lock: 1 } }, { session });
      await User.updateOne({ _id: req.userId }, { $inc: { lock: 1 } }, { session });

      const nearby = await Booking.find({ status: 'confirmed', $or: [{ roomId: room.id }, { userId: req.userId }] }, null, { session });
      const problems = checkHouseRules(draft, nearby.map((b) => b.toJSON()), now, room.toJSON());
      if (problems.length > 0) {
        const status = problems.some((p) => CONFLICT_RULES.includes(p.rule)) ? 409 : 400;
        throw new HttpError(status, problems[0].message, problems);
      }

      const fields = { roomId: room.id, start: draft.start, end: draft.end, attendees: draft.attendees, purpose: draft.purpose.trim() };
      if (existing) {
        existing.set(fields);
        saved = await existing.save({ session });
      } else {
        [saved] = await Booking.create([{ ...fields, userId: req.userId }], { session });
      }
    });
    return saved;
  } finally {
    await session.endSession();
  }
}

// The field checks of the front end's validateForm, on the shape the API receives. 400 on the first problem.
function checkFields(draft, room, now) {
  const start = new Date(draft.start);
  const end = new Date(draft.end);
  const fail = (field, message) => { throw new HttpError(400, message, [{ rule: 'field', field, message }]); };

  if (!room) fail('roomId', 'Choose a room that exists.');
  if (isNaN(start)) fail('start', 'Send start as a date and time, for example 2026-12-03T14:00:00.000Z.');
  if (isNaN(end)) fail('end', 'Send end as a date and time, for example 2026-12-03T15:30:00.000Z.');
  if (start <= now) fail('start', 'This time has already passed. Choose a later one.');
  if (end <= start) fail('end', 'The end must be after the start.');
  if (!Number.isInteger(draft.attendees) || draft.attendees < 1) fail('attendees', 'Enter how many people are coming, 1 or more.');
  if (draft.attendees > room.capacity) fail('attendees', `${room.name} seats ${room.capacity}. Pick a bigger room or bring fewer people.`);
  if (typeof draft.purpose !== 'string' || draft.purpose.trim() === '') fail('purpose', 'Say what the room is for.');
  if (draft.purpose.trim().length > 80) fail('purpose', 'Keep it to 80 characters.');
}

function toDate(value, name) {
  const date = new Date(String(value));
  if (isNaN(date)) throw new HttpError(400, `${name} must be a date, for example 2026-12-03T00:00:00.000Z.`);
  return date;
}

export default router;
