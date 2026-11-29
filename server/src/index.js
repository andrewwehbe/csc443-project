import mongoose from 'mongoose';
import { createApp } from './app.js';

// Starts the API: connect to MongoDB Atlas first, then accept requests. Render sets PORT.
const { MONGODB_URI, JWT_SECRET, PORT = 3000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET) {
  console.error('Set MONGODB_URI and JWT_SECRET first (names and meaning in server/.env.example).');
  process.exit(1);
}

await mongoose.connect(MONGODB_URI);
console.log('Connected to MongoDB');
createApp().listen(PORT, () => console.log(`Ghurfa API listening on port ${PORT}`));
