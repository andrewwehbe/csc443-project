# Phase 2: what each of us does

This file is written so that each of us can hand it to Claude (or any coding assistant) and say:

> I am **[your name]** on team Not_vibeCoding. Read `PHASE2.md` and `README.md` in this repo, then do my section of `PHASE2.md`, step by step. Follow the ground rules. Explain each change to me as you go so I can defend it in the exam.

The deadline is **Monday 7 December 2026, 11:59 pm**: a reply in the course email thread, with the team in CC, giving the front-end link, the API link and the repo link. The team demo and the individual exams are that week. Read the Phase 2 brief (`CSC443 - Project Phase 2 - Fall 2026.pdf`) once. The exam asks you to **trace your own flow end to end** (component, state, the fetch, the route, the middleware, the authorisation check, the database query, the response, the re-render) and to **make a live change to your own code**. So build your part yourself, with Claude explaining, not for you.

## Where things stand (4 December)

| What | Where | Status |
| --- | --- | --- |
| Front end | https://andrewwehbe.github.io/csc443-project/ | Live. Every screen uses the API; the Phase 1 mock data and the demo bar are gone. |
| API | https://ghurfa-api.onrender.com | Live on Render (free, Frankfurt). Redeploys by itself on every merge into `main`. |
| Database | MongoDB Atlas, cluster `Cluster0`, database `ghurfa` | Live. Holds Phase 1's 12 rooms, 8 users and 48 bookings. |
| Bookings API | `server/src/routes/bookings.js` | Done: list, get one, create, change, cancel, house rules on the server, 401/403/409, two requests at once. |
| Users API | `server/src/routes/users.js` | Done: `{ id, name }` only. |
| Shared front-end layer | `src/lib/api.js`, `src/hooks/useApiRequest.js`, `src/lib/requestState.js` | Done. Use these, don't write your own `fetch`. |
| Test set-up | `server/test/helpers.js` | Done. Copy `server/test/users.test.js` to start your own. |

Demo accounts u1 to u8 (`lara.haddad@lau.edu` is u1; all emails are in `src/data/users.js`), password `ghurfa-demo-2026`.

The API sleeps after 15 minutes without requests. The first request then takes about 50 seconds. That is normal, not a bug.

## Who does what

| Member | Back end (new) | Front end (switch to the API) |
| --- | --- | --- |
| **Marc Hebbo** | `/api/auth`: register, login, me | Sign in, Register, History, and the signed-in user in `App.jsx` (replaces the demo bar's user menu) |
| **Elio El Koussa** | `/api/rooms`: list, one room | The floor, Room detail (including its Cancel button) |
| **Njteh Balian** | `/api/availability`: rooms that fit the filters, with that day's bookings | Today, Availability |
| **Andrew Wehbe** | (done: server, bookings, users, deployment) | Book a room, Edit, My bookings; at the end, remove the mock data and the demo bar |

Order: **Marc's login first** (target Wed 2 Dec), because every Cancel, Book and History needs a signed-in user. Elio and Njteh can start right away; their read routes need no sign-in. Everything merged by **Sat 5 Dec**, full run-through **Sun 6 Dec**, submit **Mon 7 Dec**.

## Ground rules (every member, every Claude)

1. **Only your files.** Your files are your row in the README's "Who owns what" table, plus the new files your section below lists. Shared files (`server/src/app.js`, `src/App.jsx`, `README.md`) only in the exact places your section names. Never edit or commit a teammate's file. If you need a change in someone else's file, ask them.
2. **Git, from your own GitHub account.** Check `git config user.email` matches the email on your GitHub account, or the commits don't count as yours. Then, for every change:
   ```bash
   git checkout main && git pull
   git checkout -b auth-routes          # a branch named after the change
   # ...work...
   git add <your files>                 # never `git add .` blindly; never .env
   git commit -m "Add register and login with bcrypt and JWT"
   git push -u origin auth-routes
   ```
   Open a pull request into `main`; merge it yourself once the checks in rule 4 pass. Never push straight to `main`, never force-push. If `server/src/app.js` or `README.md` conflict, keep both sides (each of us adds our own lines).
3. **Set up once.**
   ```bash
   npm install                    # front end, at the repo root
   npm install --prefix server    # API
   ```
   To run the API on your laptop you need `server/.env`: copy `server/.env.example` and paste the `MONGODB_URI` line Andrew sends you privately, pick any long `JWT_SECRET`. **Never commit `.env`, never paste the connection string in the repo, in an issue or in a group chat.** The tests don't need `.env`.
4. **Before every pull request, all three must pass:**
   ```bash
   npm test                       # front-end tests
   npm test --prefix server       # API tests (a throwaway in-memory MongoDB, never Atlas)
   npm run build                  # the site still builds
   ```
5. **Running it.**
   - Front end only, against the live API: `npm run dev`, open http://localhost:5173/csc443-project/.
   - Your own unmerged API routes: in one terminal `npm run dev --prefix server` (API on http://localhost:3000); in another, create `.env` at the repo root with `VITE_API_URL=http://localhost:3000` (copy `.env.example`), then `npm run dev`. Delete or rename that `.env` to go back to the live API.
   - If the API won't start with `querySrv EBADRESP` or `querySrv ECONNREFUSED`, your router's DNS can't do the `mongodb+srv://` lookup: set your computer's DNS to 8.8.8.8 or 1.1.1.1.
6. **Use the shared pieces, don't copy them.** Read the README's **API** section and its **Adding your part (Phase 2)** first. In short:
   - Server: a router in `server/src/routes/`, mounted with one line in `server/src/app.js`. Errors: `throw new HttpError(status, 'A sentence the screen can show.')`. Signed-in only: `requireAuth`, then the user's id is `req.userId`. Owner only: load the record, compare its owner with `req.userId`, 403 if different (see `loadOwnBooking` in `server/src/routes/bookings.js`).
   - Front end: every call goes through `api()` from `src/lib/api.js`. A screen's data comes from `useApiRequest(path, simulation)` (same `{ status, data, retry }` as `useSimulatedRequest`). Two requests on one screen: `mergeRequests(first, second)` from `src/lib/requestState.js`. Server errors into form messages: `toProblems(err)`.
   - Booking rules on the front end stay in `src/lib/bookingRules.js` (fast feedback); the server runs the same function and has the final word.
7. **Status codes.** 200 OK, 201 created, 400 the request is wrong (missing or bad field), 401 not signed in or the token is bad or expired ("who are you?" failed), 403 signed in but not allowed ("are you allowed?" failed), 404 no such record, 409 clashes with what's stored (taken email, overlap, cancelling twice). Every answer is JSON; an error is `{ "error": "...", "problems"?: [...] }`.
8. **The four states are real now.** Loading = the request is on its way, error = it failed (show `error.message` and a Retry), empty = the API returned nothing, ready = data. Every button that sends something shows in progress (disabled, "Saving…"), success, or failure with the reason.
9. **Don't break other screens.** `App.jsx` still passes `rooms`, `bookings` and `simulation` to every screen. Leave those props alone; just stop using the mock ones in your screen. Andrew removes them at the end, once every screen is switched.
10. **Document as you go, in the same pull request:**
    - Your endpoints: a table under the README's **API** section, same columns as the Bookings table (method and path, token, request, answer, status codes).
    - Your row in "Who owns what": add every new file.
    - One entry in **Problems we hit** (README): a real problem you hit and how you got past it. The brief calls this the most interesting section, so be honest.
11. **Keep the task board current.** See **Task board** below.
12. **Exam prep, before you call it done:** ask Claude to walk you through your main flow file by file (for example "I click Sign in: what runs, in which file, in what order, until the screen changes?"), and be able to answer "why a 401 here and not a 403?" for your routes.

## Task board (Notion)

https://app.notion.com/p/4126e9c213f381ae9809f71196ff3f54

**Why we have it:** it is the team's one list of what is done and what is left, by person, so nobody has to read every pull request to know where the project stands. The repo says *how* to do each part; the board says *where each part is*. One card = one branch = one pull request.

**What it holds:** a Tasks database with a card per piece of work. Each card has an Owner (Elio, Andrew, Njteh, Marc), a Status (To Do, In Progress, In Review, Done), an Epic (Phase 2 work uses **Phase 2**), a Priority, a Type (Story for a screen, Task otherwise), and for screens the Screen and Route.

**Every AI assistant working on this repo (Claude or another) keeps it current, as part of the work:**

1. Before starting, find the card for the work and move it to **In Progress**. If there is none, add one with the fields above.
2. When the pull request is open, move the card to **In Review** and write the PR number in it.
3. When the PR is merged into `main` (and its checks passed), move it to **Done**.
4. Only move the cards of the member you are working for, unless they ask otherwise. Never mark something Done that is not merged.
5. No Notion access in this session? Tell the person which cards to move, and to what, at the end of your answer.

---

## Marc Hebbo: accounts (register, login, signed-in user) and History

### Back end: `server/src/routes/auth.js` (new), mounted in `server/src/app.js`

Add `import authRouter from './routes/auth.js';` and replace the comment line for `/api/auth` with `app.use('/api/auth', authRouter);`.

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `POST /api/auth/register` | no | `{ name, email, studentId, password }` | `{ token, user }` | 201; 400 a field missing, email not an email, password under 8 characters; 409 email already registered (the error handler already turns MongoDB's duplicate-key error into this 409) |
| `POST /api/auth/login` | no | `{ email, password }` | `{ token, user }` | 200; 400 a field missing; 401 wrong email or password (the **same** message for both, so nobody can test which emails exist) |
| `GET /api/auth/me` | yes | | the signed-in user | 200; 401; 404 if the account was deleted |

- Hash with `bcryptjs` (already installed): `await bcrypt.hash(password, 10)` on register, `await bcrypt.compare(password, user.passwordHash)` on login. Never store or return the plain password. The `User` model hides `passwordHash`; login must ask for it: `User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash')`.
- The token must be signed **exactly** like this, or the bookings routes reject it: `jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })`.
- `user` in the answer is the user document as JSON (`res.json({ token, user })`): it already includes `id, name, email, studentId` and leaves out the hash.
- `/me` uses `requireAuth` from `server/src/middleware/auth.js`, then `User.findById(req.userId)`.

Tests, `server/test/auth.test.js` (start from `server/test/users.test.js`; `useTestApi()` gives you `call()`):
- register answers 201 with a token, and the stored `passwordHash` starts with `$2` and is not the password;
- registering the same email twice (different capitals too) answers 409;
- missing fields or a short password answer 400;
- login with the right password answers 200, and **its token works on `POST /api/bookings`** (proves the token format matches);
- wrong password and unknown email both answer 401 with the same message;
- `/me` answers 200 with a token, 401 without.

### Front end

- **`src/App.jsx`** (your part of the shared file): the signed-in user comes from the saved session, not the demo list.
  - `const [currentUser, setCurrentUser] = useState(() => getSession()?.user ?? null);`
  - `function signIn({ token, user }) { saveSession({ token, user }); setCurrentUser(user); }`
  - `function signOut() { clearSession(); setCurrentUser(null); }`
  - `useEffect(() => onSignedOut(() => setCurrentUser(null)), []);` (an expired token signs the user out cleanly instead of breaking the app)
  - On start, if a session was saved, check it once: `api('/api/auth/me')`. A 401 clears the session and fires the event above by itself; a 200 refreshes `currentUser` with the server's copy.
  - Give `SignInPage` and `RegisterPage` an `onSignIn={signIn}` prop instead of `users`/`onUserChange`/`onRegister`; remove `userList`/`registerUser`.
  - All from `src/lib/api.js`: `getSession, saveSession, clearSession, onSignedOut`.
- **Sign out**: Andrew agrees you edit `src/components/Layout.jsx` and `src/components/DemoBar.jsx` for this only: remove the demo bar's "Signed in as" menu (keep its Data menu), and add a "Sign out" button next to the avatar in the header that calls `onSignOut` (passed down from `App.jsx`) and goes to `/`. Show a "Sign in" link there when nobody is signed in.
- **`SignInPage.jsx`**: `const { token, user } = await api('/api/auth/login', { method: 'POST', body: { email, password } })`, then `onSignIn({ token, user })` and `navigate('/my-bookings')`. While waiting, disable the button and show "Signing in…". On failure show `err.message` (401 gives "Email or password is wrong." or whatever you wrote).
- **`RegisterPage.jsx`**: same with `POST /api/auth/register`; a 409 shows "An account with this email already exists. Sign in instead." Keep your existing field checks for fast feedback; the server re-checks.
- **`HistoryPage.jsx`**: `useApiRequest(currentUser ? \`/api/bookings?userId=${currentUser.id}\` : null, simulation)`, then your existing "past or cancelled" filtering on `data`. Keep the signed-out empty state (check `currentUser` before using the request's status, because a `null` path stays "loading").

**Done when:** you can register a new account on the live site, sign out, sign in again, reload the page and still be signed in, and an expired or garbage token (edit `ghurfa.session` in the browser's Local Storage) just shows you signed out. Tests, build and README updated (auth table, your row, one problem).

---

## Elio El Koussa: rooms, The floor, Room detail

### Back end: `server/src/routes/rooms.js` (new), mounted in `server/src/app.js`

Add `import roomsRouter from './routes/rooms.js';` and replace the comment line for `/api/rooms` with `app.use('/api/rooms', roomsRouter);`.

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/rooms` | no | optional `?building=Main Library&floor=2` | rooms, sorted by building, floor, name | 200; 400 if `floor` is not a whole number |
| `GET /api/rooms/:id` | no | | one room | 200; 404 |

- The `Room` model is in `server/src/models/Room.js` (`name, building, floor, capacity, amenities, status, photo`). `res.json(rooms)` already turns `_id` into `id`.
- Rooms are read-only through the API on purpose: they belong to the library and are seeded, no user owns a room, so there is no "is this mine?" for them. The entity users own and fully create, change and delete is the booking. Write that one sentence in the README under your table; it's a decision you may be asked to justify.

Tests, `server/test/rooms.test.js`: the list and its sort, the `building` and `floor` filters, a bad floor answers 400, one room 200, a missing room 404.

### Front end

- **`FloorPage.jsx`**: rooms from `useApiRequest('/api/rooms', simulation)`, today's bookings from `useApiRequest(\`/api/bookings?from=${startOfToday}&to=${endOfToday}\`, simulation)` (ISO strings), one state with `mergeRequests(rooms, bookings)`. Your `floorsOf`, `readFloor` and `roomsOnFloor` work on `rooms.data` unchanged. Stop using the `rooms` and `bookings` props.
- **`RoomPage.jsx`**: the room from `useApiRequest(\`/api/rooms/${roomId}\`, simulation)` (a 404 comes back as status `'empty'`, which is your "room not found" state), the week's bookings from `useApiRequest(\`/api/bookings?roomId=${roomId}&from=${weekStart}&to=${weekEnd}\`, simulation)` using your `weekDays()` for the range, merged with `mergeRequests`.
- **Cancel on Room detail** (your ActionBand): instead of the `cancelBooking` prop, call `await api(\`/api/bookings/${mine.id}\`, { method: 'DELETE' })`. While waiting show "Cancelling…" and disable the button; on success call the bookings request's `retry()` so the timeline redraws; on failure show `toProblems(err)[0].message` (a 403 or 409 explains itself). "Is this mine?" still uses `isOwner` for showing the button; the server checks again and answers 403 if someone fakes it.

**Done when:** The floor and Room detail load from the live API (watch the Network tab: requests go to `ghurfa-api.onrender.com`), a wrong room id shows your not-found state, the API being asleep shows your loading state, and cancelling your own booking (signed in as its owner) works and redraws. Tests, build and README updated (rooms table plus the read-only sentence, your row, one problem).

---

## Njteh Balian: availability, Today, Availability

### Back end: `server/src/routes/availability.js` (new), mounted in `server/src/app.js`

Add `import availabilityRouter from './routes/availability.js';` and `app.use('/api/availability', availabilityRouter);` next to the other mounts.

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/availability` | no | `?date=2026-12-03` (required), optional `capacity=4`, `match=exact`, `amenity=whiteboard&amenity=screen` (the same query your Availability screen already puts in its address, from `filtersToParams`) | `{ date, rooms, bookings }`: the rooms that fit the filters, and every booking of those rooms that overlaps that day | 200; 400 bad or missing date, bad capacity |

- Reuse your own filter logic instead of rewriting it: import `filterRooms` (and `parseCapacity` if useful) from `src/lib/availabilityFilters.js`, the way `bookings.js` imports `../../../src/lib/bookingRules.js`.
- The day runs midnight to midnight **Beirut** time. The server already sets `process.env.TZ = 'Asia/Beirut'`, so `new Date(\`${date}T00:00:00\`)` is Beirut midnight. Bookings that overlap the day: `start < dayEnd` and `end > dayStart`, any status (your timeline already skips cancelled ones).
- Room and Booking models: `server/src/models/`.

Tests, `server/test/availability.test.js`: a date with bookings returns them; capacity as a minimum and with `match=exact`; every ticked amenity required; a booking from 11:00 pm to midnight the day before is not included; a missing or malformed date answers 400.

### Front end

- **`AvailabilityPage.jsx`**: `useApiRequest(\`/api/availability?${filtersToParams(filters)}\`, simulation)`. `data` is `{ date, rooms, bookings }`: show the empty state when `data.rooms` is empty (the hook only sees an object, so it reports `'ready'`; check the list yourself). Stop using the `rooms` and `bookings` props. Changing a filter changes the path, which reloads by itself.
- **`HomePage.jsx` (Today)**: the same endpoint with today's date, `useApiRequest(\`/api/availability?date=${todayKey}\`, simulation)`, then your `roomsToShow`, `isFreeNow` and `headline` on `data.rooms` and `data.bookings`. Note that "free right now" depends on the clock, so recompute it on render, not on the server.

**Done when:** Today and Availability load from the live API, filters change the request (Network tab), a filter nobody matches shows your empty state, and the API being asleep shows your loading state. Tests, build and README updated (availability table, your row, one problem).

---

## Andrew Wehbe: booking screens, then the final clean-up

1. **Book a room and Edit** (`NewBookingPage.jsx`, `EditBookingPage.jsx`, `BookingForm.jsx`): rooms from `/api/rooms` (after Elio's merge); the chosen room's bookings from `/api/bookings?roomId=&from=&to=` for the instant house-rule check; save with `POST /api/bookings` / `PATCH /api/bookings/:id`, showing "Saving…", then the server's `problems` through `toProblems` on a 400 or 409.
2. **My bookings** (`MyBookingsPage.jsx`): `/api/bookings?userId=<me>`; Cancel with `DELETE /api/bookings/:id`, then retry.
3. **Clean-up once every screen is switched**: remove `useBookings`, `useSimulatedRequest`, the mock `rooms`/`bookings` props in `App.jsx`, and the demo bar (the four states are real now).
4. **Submission**: README final pass (API complete, schema, run both halves, member-to-files table, Problems we hit), wake the API, send the three links in the course email thread with the team in CC.

---

## The team demo (rehearse Sun 6 Dec)

Wake the API first (open https://ghurfa-api.onrender.com/api/health and wait for `{"ok":true}`).

1. A new user **registers** (Marc), lands signed in.
2. They check **Today** and **Availability** (Njteh), open a room on **The floor** and **Room detail** (Elio).
3. They **book** it (Andrew); it appears in **My bookings** and on the room's timeline.
4. **The house rule**: a second user tries the same room at an overlapping time: refused with the clash explained (409). The same user tries a second booking that day: refused (one a day).
5. **Breaking it**: user A's token on user B's booking (`PATCH /api/bookings/<B's id>` from the browser console or Postman) answers **403**, and nothing changes.
6. **Cancel** (Room detail or My bookings); it moves to **History** (Marc).
7. Sign out; a protected action now asks to sign in.
