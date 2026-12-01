import { Router } from 'express';
import Room from '../models/Room.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();

// Rooms are read-only through the API on purpose: they belong to the library and are seeded, no user owns
// a room, so there is no "is this mine?" for them and no route needs a token. The entity users own and
// fully create, change and cancel is the booking (routes/bookings.js).

// GET /api/rooms?building=Main Library&floor=2   (both optional)
// Every room, or only one building and/or floor, sorted by building, floor, then name.
router.get('/', async (req, res) => {
  const { building, floor } = req.query;
  const filter = {};
  if (building !== undefined) filter.building = String(building);
  if (floor !== undefined) {
    // Only a whole number is a floor: "2" is fine; "2.5", "two", "" or ?floor=1&floor=2 are not.
    if (!/^-?\d+$/.test(String(floor))) throw new HttpError(400, 'The floor must be a whole number, for example floor=2.');
    filter.floor = Number(floor);
  }
  res.json(await Room.find(filter).sort({ building: 1, floor: 1, name: 1 }));
});

// GET /api/rooms/:id   one room
router.get('/:id', async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) throw new HttpError(404, 'There is no study room with this id.');
  res.json(room);
});

export default router;
