import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Booking from './models/Booking.js';
import Room from './models/Room.js';
import User from './models/User.js';
// Phase 1's seed data moves into the database: the same 12 rooms, 8 users and 48 bookings.
import { rooms } from '../../src/data/rooms.js';
import { users } from '../../src/data/users.js';
import { makeSeedBookings } from '../../src/data/bookings.js';

process.env.TZ = 'Asia/Beirut';   // the seed's 09:00 means 09:00 in Beirut

// Wipes the three collections and writes the seed again. Booking days count from today, so re-running it
// moves the bookings to this week.   Run: npm run seed   (needs MONGODB_URI and SEED_PASSWORD)
const { MONGODB_URI, SEED_PASSWORD } = process.env;
if (!MONGODB_URI || !SEED_PASSWORD) {
  console.error('Set MONGODB_URI and SEED_PASSWORD first (see server/.env.example).');
  process.exit(1);
}

await mongoose.connect(MONGODB_URI);
// Every demo account gets the same password, stored only as a bcrypt hash (10 salt rounds).
const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
const withId = ({ id, ...rest }) => ({ _id: id, ...rest });

await Promise.all([Booking.deleteMany({}), Room.deleteMany({}), User.deleteMany({})]);
await Room.insertMany(rooms.map(withId));
await User.insertMany(users.map((user) => ({ ...withId(user), passwordHash })));
await Booking.insertMany(makeSeedBookings().map(withId));
await Promise.all([Booking.syncIndexes(), Room.syncIndexes(), User.syncIndexes()]);

console.log(`Seeded ${rooms.length} rooms, ${users.length} users and ${makeSeedBookings().length} bookings.`);
await mongoose.disconnect();
