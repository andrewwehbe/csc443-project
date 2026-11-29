import mongoose from 'mongoose';

// Rooms are reference data: the seed script writes them and nobody edits them through the app.
const roomSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    name: { type: String, required: true },
    building: { type: String, required: true },
    floor: { type: Number, required: true },
    capacity: { type: Number, required: true, min: 1 },
    amenities: { type: [String], default: [] },
    status: { type: String, enum: ['open', 'out-of-service'], default: 'open' },
    photo: String,
    // Bumped inside every booking transaction for this room. Two transactions that both bump it
    // conflict, so MongoDB makes the second one retry and it then sees the first one's booking.
    lock: { type: Number, default: 0, select: false },
  },
  { toJSON: { virtuals: true, versionKey: false, transform: (doc, json) => { delete json._id; delete json.lock; return json; } } }
);

export default mongoose.model('Room', roomSchema);
