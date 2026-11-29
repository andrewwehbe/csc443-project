// The one place the front end talks to the API. Every screen calls api() instead of fetch(), so the
// address, the sign-in token and the error shape are handled the same way everywhere.
//
//   import { api } from '../lib/api.js';
//   const rooms = await api('/api/rooms');
//   const booking = await api('/api/bookings', { method: 'POST', body: draft });   // sends the token
//
// On success api() returns the parsed JSON. On failure it throws an ApiError with
// { status, message, problems }: message is a sentence the screen can show as it is, and problems is
// the same [{ rule, message }] list checkHouseRules returns, so forms show server errors like local ones.
//
// Screens that load data on open use the useApiRequest hook (src/hooks/useApiRequest.js), which wraps
// api() in the loading / empty / error / ready states.

// The API address. `npm run dev` and the GitHub Pages build both use the live API on Render.
// To use an API running on this computer, put VITE_API_URL=http://localhost:3000 in a .env file at the
// repository root (see .env.example) and restart `npm run dev`.
export const API_URL = (import.meta.env?.VITE_API_URL ?? 'https://ghurfa-api.onrender.com').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message, problems = []) {
    super(message);
    this.status = status;     // the HTTP status, or 0 when the server could not be reached
    this.problems = problems;
  }
}

// ---- Session: the sign-in token and the signed-in user, kept across page reloads ----
// The login route answers { token, user }. Save it with saveSession, read it with getSession, and
// clearSession on sign-out. Browser storage can be missing or blocked, so every access is guarded.

const SESSION_KEY = 'ghurfa.session';

export function getSession() {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(SESSION_KEY) ?? 'null');
    return saved?.token ? saved : null;
  } catch {
    return null;
  }
}

export function saveSession({ token, user }) {
  try {
    globalThis.localStorage?.setItem(SESSION_KEY, JSON.stringify({ token, user }));
  } catch {
    // storage blocked: the session lasts until the tab closes, through the in-memory state in App
  }
}

export function clearSession() {
  try {
    globalThis.localStorage?.removeItem(SESSION_KEY);
  } catch {
    // nothing saved, nothing to clear
  }
}

// Fired when the API refuses the saved token (expired or invalid). Returns a function that stops listening,
// so it fits straight into useEffect.
const SIGNED_OUT_EVENT = 'ghurfa:signed-out';

export function onSignedOut(callback) {
  globalThis.addEventListener?.(SIGNED_OUT_EVENT, callback);
  return () => globalThis.removeEventListener?.(SIGNED_OUT_EVENT, callback);
}

// ---- Requests ----

// The free Render plan sleeps after 15 idle minutes and takes about 50 seconds to wake, so the wait is long.
const TIMEOUT_MS = 70_000;

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err.name === 'AbortError' && signal?.aborted) throw err;   // the screen closed: not an error to show
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  // A token the server refuses (expired, or signed with another secret) is useless: forget it, and tell
  // the app so it can show the signed-out view. App listens with:
  //   useEffect(() => onSignedOut(() => setCurrentUser(null)), []);
  if (res.status === 401 && token) {
    clearSession();
    globalThis.dispatchEvent?.(new Event(SIGNED_OUT_EVENT));
  }
  throw new ApiError(res.status, data?.error ?? `The server answered ${res.status}.`, data?.problems ?? []);
}

// Turns any error from api() into the [{ rule, message }] list the forms already show.
export function toProblems(err) {
  if (err instanceof ApiError && err.problems.length > 0) return err.problems;
  return [{ rule: 'server', message: err?.message ?? 'Something went wrong. Try again.' }];
}
