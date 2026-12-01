import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import bookingsRouter from './routes/bookings.js';
import usersRouter from './routes/users.js';
import roomsRouter from './routes/rooms.js';
import availabilityRouter from './routes/availability.js';
import { errorHandler, notFound } from './middleware/errors.js';

// The library's opening hours and the house-rule messages ("booked from 10:00 to 12:00") are Beirut time,
// whatever time zone the server machine runs in (Render runs in UTC).
process.env.TZ = 'Asia/Beirut';

// Builds the Express app without starting it, so the tests can run it against a test database.
export function createApp() {
  const app = express();

  // CORS: the browser only lets these origins read our answers: the deployed front end, and Vite on this
  // computer on any port (Vite moves to 5174 and up when 5173 is busy).
  const origins = (process.env.CLIENT_ORIGIN ?? 'https://andrewwehbe.github.io,http://localhost:5173').split(',');
  const localVite = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
  app.use(cors({ origin: (origin, done) => done(null, !origin || origins.includes(origin) || localVite.test(origin)) }));
  app.use(express.json());                                     // parses JSON bodies into req.body
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev')); // logs every request: method, path, status, time

  app.get('/', (req, res) => res.json({ name: 'Ghurfa API', docs: 'https://github.com/andrewwehbe/csc443-project#api' }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/users', usersRouter);
  // Teammates mount their routers here, one line each, for example:
  //   app.use('/api/auth', authRouter);    // Marc: POST /register, POST /login
  app.use('/api/rooms', roomsRouter);
  app.use('/api/availability', availabilityRouter);

  app.use(notFound);       // nothing above answered: 404 as JSON
  app.use(errorHandler);   // every error ends here
  return app;
}
