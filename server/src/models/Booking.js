import mongoose from 'mongoose';

// A booking points at one room and one user: those are the two relationships of Topic 02.
// Ids are strings ('b1', 'r3', 'u1') so the Phase 1 seed and the front end's links keep working.
const bookingSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    roomId: { type: String, ref: 'Room', required: true },
    userId: { type: String, ref: 'User', required: true },   // the owner: only this user may edit or cancel
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    attendees: { type: Number, required: true, min: 1 },
    purpose: { type: String, required: true, trim: true, maxlength: 80 },
    // 'completed' is never stored for new bookings: a confirmed booking whose end has passed counts as completed.
    status: { type: String, enum: ['confirmed', 'cancelled', 'completed'], default: 'confirmed' },
  },
  {
    timestamps: true,
    // The API sends `id` (not `_id`), the same shape the front end used in Phase 1.
    toJSON: { virtuals: true, versionKey: false, transform: (doc, json) => { delete json._id; return json; } },
  }
);

// The two questions the house rules ask: "what is booked in this room?" and "what has this user booked?"
bookingSchema.index({ roomId: 1, start: 1 });
bookingSchema.index({ userId: 1, start: 1 });

export default mongoose.model('Booking', bookingSchema);
