import { after, before } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import Booking from '../src/models/Booking.js';
import Room from '../src/models/Room.js';
import User from '../src/models/User.js';

// Shared set-up for every API test file. Call useTestApi() once at the top of a test file:
//
//   import { useTestApi, call, tokenFor } from './helpers.js';
//   useTestApi();
//   test('GET /api/rooms lists the rooms', async () => {
//     const { status, body } = await call('GET', '/api/rooms');
//     ...
//   });
//
// It starts a throwaway MongoDB in memory (a one-node replica set, because the booking routes use
// transactions), runs the real app on a free port, and stops both when the file's tests are done.
// Nothing touches Atlas. Each test file gets its own database.

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

let mongo;
let server;
let base;

export function useTestApi() {
  before(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    await mongoose.connect(mongo.getUri());
    await Promise.all([Booking.init(), Room.init(), User.init()]);   // create collections before any transaction
    server = createApp().listen(0);
    base = `http://localhost:${server.address().port}`;
  });

  after(async () => {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
  });
}

// The running test app's address, for a raw fetch() when call() is not enough.
export const baseUrl = () => base;

// A valid sign-in token for a user id, signed the way the login route must sign it.
export const tokenFor = (userId, options = { expiresIn: '1h' }) => jwt.sign({ sub: userId }, process.env.JWT_SECRET, options);

// An ISO date `offset` days from today at `hh`:00 local time. day(1, 10) is tomorrow at 10:00.
export const day = (offset, hh) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hh, 0, 0, 0);
  return d.toISOString();
};

// Sends one request to the running test app and returns { status, body }.
//   user:  sign in as this user id (a token is made for it)
//   token: send this exact token instead (for forged or expired tokens)
//   body:  an object sent as JSON
//   raw:   a string sent as-is (for broken JSON)
export async function call(method, path, { user, token, body, raw } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = `Bearer ${tokenFor(user)}`;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: raw ?? (body && JSON.stringify(body)) });
  return { status: res.status, body: await res.json() };
}
