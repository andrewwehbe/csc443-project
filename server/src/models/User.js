import mongoose from 'mongoose';

// passwordHash holds a bcrypt hash, never the password. select: false keeps it out of every query
// unless a route asks for it by name (only login needs it).
const userSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    studentId: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // Same trick as Room.lock: bumped in every booking transaction for this user, so the
    // one-booking-a-day rule holds even when two requests arrive at the same moment.
    lock: { type: Number, default: 0, select: false },
  },
  {
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, json) => { delete json._id; delete json.passwordHash; delete json.lock; return json; },
    },
  }
);

export default mongoose.model('User', userSchema);
