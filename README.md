# Study Room Booking

CSC443 Web Programming, Fall 2026, Section 31. Phase 1 (front end) is submitted by Sunday 22 November 2026 at 23:59. Phase 2 (MongoDB Atlas with Mongoose, API on Render) is due Monday 7 December 2026 at 23:59.

**Live site:** https://andrewwehbe.github.io/csc443-project/

**Task board:** [CSC443 Study Room Booking – Project board](https://app.notion.com/p/4126e9c213f381ae9809f71196ff3f54) (Notion). One card = one branch = one pull request. Every AI assistant working on the repo keeps it current (see **Task board** in `PHASE2.md`, and `CLAUDE.md`).

## Team

Team name: **Not_vibeCoding**

| Member | Student ID |
| --- | --- |
| Elio El Koussa | 202400659 |
| Njteh Balian | 202402285 |
| Marc Hebbo | 202307801 |
| Andrew Wehbe | 202202056 |

## Topic

Topic 02, Study Room Booking. Brief reference code: `CSC443-F26 · T02 · rev A`.

The library's group study rooms are claimed by whoever gets there first. This application lets students see which rooms are free and book one for a time slot.

## Entities and fields

These are the minimum fields from the topic spec. Fields we add are listed here as we add them.

- **User**: name, email, student ID, password hash (Phase 2).
- **Room** (reference data, nobody creates or edits it): name, building, floor, capacity, amenities (whiteboard, screen, power), status (`open` or `out-of-service`), photo. Study Room 201 is out of service: it still appears everywhere, but no booking of it is accepted.
- **Booking** (owned by the user who made it): room, user, start time, end time, purpose, expected attendees, status (`confirmed`, `cancelled`, `completed`).
  - Stored as `{ id, roomId, userId, start, end, purpose, attendees, status }`; `start` and `end` are ISO date strings.
  - The booking form adds these limits: the start must still be in the future, the end comes after the start on the same day, attendees is a whole number from 1 to the room's capacity, and the purpose is required and at most 80 characters.
  - A confirmed booking whose end has passed is shown as `completed`.

**Ownership rule.** A user changes or cancels only their own bookings.

**House rule.** A booking attempt fails, with a message naming the broken rule and why, when:

1. it overlaps another confirmed booking of the same room, even by one minute;
2. it is longer than two hours;
3. the user already holds a confirmed future booking on that day (one per user per day).

The booking form warns about a conflict before the user submits, not only after. An availability view shows every room on a chosen day as a timeline of booked and free blocks.

## Design

The professor's design pack for Topic 02 is the spec: 8 screens in plain HTML and Tailwind (`index.html`, `01-today.html` … `08-auth.html`, plus `components.html` for the shared pieces). It is not copied into this repository. We rebuild each screen as React components with our own state and data, and keep the pack's Tailwind classes as they are. The pack's HTML comments (`VARIANT`, `STATE`, `NOTE`, `RULE`, `RESPONSIVE`) are rules we follow. Its dark top strip and grey annotation bands are notes, not interface.

**The Ghurfa look.** We use the pack's own identity, called Ghurfa: its palette and its two fonts, Fraunces for headings and IBM Plex Sans for everything else. The fonts are stored in `src/assets/fonts/` (SIL Open Font License), so the app makes no external font request. Corners are square: `rounded` on buttons, `rounded-[2px]` on bars, none on cards.

**The token rule.** `src/index.css` defines the colours under the same names the pack uses (`paper`, `surface`, `ink`, `muted`, `line`, `brand-*`, `accent-*`), so a pack class like `bg-paper` or `text-brand-800` works unchanged. New code uses only these names, never fixed colours like `blue-800`. Tailwind's `red-*` is the one exception, used for errors and clashes as in the pack.

## Who is looking, and the four data states

Every screen that shows data handles **loading, empty, error and data**. None is ever a blank screen. Since Phase 2 every state is real: **loading** is the request on its way (the free Render server can take about a minute to wake up), **error** is a failed request with the server's sentence and a Try again button, **empty** is an empty answer or a 404, and **data** is the answer. Every action that sends something (book, change, cancel, sign in) says it is in progress ("Saving…", "Cancelling…"), then that it worked, or why it failed. (Phase 1 faked these states with a demo bar; it is gone.)

**Who you are changes what you see.** Register an account (or sign in with one of the seeded demo accounts), or stay signed out. Screens ask `isOwner(booking, currentUser)` for each booking, so all three variants are reachable (and the server asks the same question again before any change, answering 403 to anyone but the owner):

- **the owner** of a booking sees it as "yours", with Change the time and Cancel;
- **another signed-in student** sees the same time as booked, with no name, and can book a free slot;
- **someone signed out** sees what is free and is asked to sign in before booking.

## Who owns what

Each member owns two surfaces (a surface is a screen with its own route). We follow the design pack's own pairing: 01 + 02, 03 + 04, 05 + 06, 07 + 08. This table is what the individual examination is built from, so it must stay accurate: when you add a file to your screens, add it to your row.

| Member | Surfaces (routes) | Files |
| --- | --- | --- |
| Njteh Balian | 01 Today (`/`), 02 Availability (`/availability`) | `src/pages/HomePage.jsx`, `src/lib/today.js` and its test, `src/pages/AvailabilityPage.jsx`, `src/lib/availabilityFilters.js` and its test. Phase 2: the availability API, `server/src/routes/availability.js` and `server/test/availability.test.js` |
| Elio El Koussa | 03 Room detail (`/rooms/:roomId`), 04 The floor (`/rooms`) | `src/pages/RoomPage.jsx`, `src/lib/roomDetail.js` and its test, `src/pages/FloorPage.jsx`, `src/lib/floor.js` and its test. Also the shared day timeline and room status words (see Shared code). Phase 2: the rooms API, `server/src/routes/rooms.js` and `server/test/rooms.test.js` |
| Andrew Wehbe | 05 Book a room (`/bookings/new`, and `/bookings/:bookingId/edit` to change a saved booking), 06 My bookings (`/my-bookings`). Phase 2: the API server and the bookings API | `src/pages/NewBookingPage.jsx`, `src/pages/EditBookingPage.jsx`, `src/pages/MyBookingsPage.jsx`, `src/components/BookingForm.jsx`, `src/components/Field.jsx`, `src/lib/bookingForm.js` and its test, `src/lib/buttons.js`, `src/hooks/useUnsavedChangesWarning.js`. Phase 2: `server/src/app.js`, `server/src/index.js`, `server/src/middleware/errors.js`, `server/src/middleware/auth.js`, `server/src/models/` (Booking, Room, User), `server/src/routes/bookings.js`, `server/src/routes/users.js`, `server/src/seed.js`, `server/test/` (helpers, bookings, users), `render.yaml`, `src/lib/api.js` and its test, `src/hooks/useApiRequest.js`, `src/lib/requestState.js` and its test, `src/lib/myBookings.js` and its test, `PHASE2.md` |
| Marc Hebbo | 07 History (`/my-bookings/history`), 08 Sign in and register (`/sign-in`, `/register`) | `src/pages/HistoryPage.jsx`, `src/pages/SignInPage.jsx`, `src/pages/RegisterPage.jsx`, `src/components/AuthStage.jsx`. Phase 2: `server/src/routes/auth.js`, `server/test/auth.test.js` |

Shared files: `src/main.jsx` (router), `src/App.jsx` (routes), `src/components/Layout.jsx` (the Ghurfa header and footer around every screen; as in the pack, Today and Book a room light the Availability link, History lights My bookings, and below `md` the links hide). Andrew also wrote the shared code listed below.

### Routes

Use these paths so the screens can link to each other (a booking links to its room, a room to its bookings, and so on). If you give your screen a different path, change it here in the same pull request, because other screens already link to these.

| Path | Surface (design pack file) | Owner |
| --- | --- | --- |
| `/` | 01 Today: what is free now, and the three rules (`01-today.html`) | Njteh |
| `/availability` | 02 Availability: every room across a day (`02-availability.html`) | Njteh |
| `/rooms/:roomId` | 03 Room detail: one room and its week (`03-room.html`) | Elio |
| `/rooms` | 04 The floor: every room, including the one out of service (`04-building.html`) | Elio |
| `/bookings/new` | 05 Book a room (`05-book.html`) | Andrew |
| `/bookings/:bookingId/edit` | 05 Book a room, changing a saved booking | Andrew |
| `/my-bookings` | 06 My bookings, the Upcoming tab (`06-bookings.html`) | Andrew |
| `/my-bookings/history` | 07 History, the History tab of My bookings (`07-history.html`) | Marc |
| `/sign-in`, `/register` | 08 Sign in and register (`08-auth.html`) | Marc |

**Opening the booking form already filled in.** Add any of `room`, `date`, `start` and `end` to the address, for example `/bookings/new?room=r3&date=2026-11-12&start=14:00&end=15:30`. Use this for "Book this room" on a room page and for a free slot on the availability timeline. A value that does not fit shows up as an error in the form.

**Change links.** An owner's Change button (as on My bookings and Room detail) goes to `/bookings/<id>/edit`. That page asks `isOwner` itself, so another student or someone signed out who opens the link sees a message instead of the form.

## Seed data

Since Phase 2 every screen reads from and writes to the API, and the data lives in MongoDB Atlas. The Phase 1 mock data in `src/data/` is now only the **seed**: `npm run seed --prefix server` empties the database and loads it from these files (see Run the API). No screen imports it any more.

- `src/data/users.js`: 8 demo accounts. The seed gives each the password in `SEED_PASSWORD`, hashed with bcrypt.
- `src/data/rooms.js`: 12 rooms in two buildings. Rooms are reference data: nobody creates or edits them. `AMENITIES` (the amenity filter's choices) also lives here.
- `src/data/bookings.js`: 48 bookings, the main entity. Their days are counted from the day the seed runs, so re-seed shortly before a demo. `npm test` checks that every seed booking obeys the house rules.
- `public/rooms/*.svg`: the room pictures are drawn floor plans, not real photographs.

## Shared code (use it, don't copy it)

Everything below is used by several surfaces. Change it only after telling the team.

| What | File | How to use it |
| --- | --- | --- |
| Shared state | `src/App.jsx` | App holds `currentUser` (restored from the saved session and checked with `GET /api/auth/me`) and passes it to each route as a prop. Each screen loads its own data with `useApiRequest` and saves with `api()` (see API). |
| House rules | `src/lib/bookingRules.js` | `checkHouseRules(draft, bookings, now, room)` returns a list of `{ rule, message }` (empty = allowed). Call it while the user types to warn about a conflict before submit. The API runs the same function, so the rules live in one place. `effectiveStatus(booking)` turns a confirmed booking that has ended into `completed`. |
| "Is this mine?" | `src/lib/ownership.js` | `isOwner(booking, currentUser)`. Ask it before showing Edit or Cancel. |
| Dates | `src/lib/time.js` | `formatTime`, `formatDate`, `formatDuration`, `dateKey`, `atTime`, plus `timeKey` and `toISO` for date and time inputs. |
| Router | `src/main.jsx` | A data router (`createBrowserRouter`), because only a data router can hold back a route change; the booking form needs that for its unsaved-changes warning. Its single route hands every address to `App`, so pages are still added as `<Route>`s in `src/App.jsx`. |
| The four data states | `src/hooks/useApiRequest.js` + `src/components/states/` | `const { status, data, error, retry } = useApiRequest('/api/rooms')`, then render `LoadingState`, `ErrorState` (with `message={error.message}` and `onRetry={retry}`), `EmptyState` or your data. Two requests on one screen: `mergeRequests(first, second)` from `src/lib/requestState.js`. The three boxes are styled like the pack's states in `02-availability.html`. |
| Day timeline (Elio) | `src/components/DayTimeline.jsx`, geometry in `src/lib/timeline.js` | `<DayTimeline bookings={roomBookings} date="2026-11-12" currentUser={currentUser} />` draws one room's day, 08:00 to 22:00. `bookings`: that room's bookings (only `date`'s are drawn, cancelled ones skipped; leave out the booking being edited). `currentUser`: their bookings show as "yours", nobody else's name is shown. `chosen={{ start, end }}`: a time being picked, drawn on top. `clash`: draw `chosen` in red over the booking it hits. `hours` (default on): the 08 … 21 header. `legend`: the colour key under this bar; a list with one bar per room puts `<TimelineLegend />` (also exported) once under the list instead. `label`: a name like "B-204 · Thursday" for the phone list and screen readers. Below `md` it is a list of hours; `compact` keeps the bar on phones instead, for a screen that stacks one timeline per room (Today). |
| Buttons (Andrew) | `src/lib/buttons.js` | The pack's buttons from `components.html`: `buttonClass('primary')`, `buttonClass('secondary', 'small')`, `buttonClass('quiet')`. One primary per screen. |
| Room status words (Elio) | `src/lib/roomStatus.js` | `roomStatus(room, bookings, date, currentUser)` returns `{ word, tone }` for a chip, e.g. `Free all day`, `Free from 15:00`, `Free until 17:00`, `Two gaps`, `Fully booked`, `Yours until 16:00`, `Out of service`; `null` for a day that is over. Only what is ahead of now counts. Draw it as `<span className={statusChipClass(status.tone)}>{status.word}</span>`. |
| Ghurfa colours and fonts | `src/index.css`, fonts in `src/assets/fonts/` | The design pack's skin, as given. Colours: `paper` (page), `surface` (cards and fields), `ink`, `muted`, `line`, `brand-50` to `brand-900` (navy) and `accent-50` to `accent-900` (ochre), so `bg-paper`, `text-muted`, `border-line`, `bg-brand-800` and so on. Fonts: `font-display` (Fraunces, for headings and room names) and `font-body` (IBM Plex Sans, the default). Use these names instead of fixed colours, so the skin changes in one place. |

## Tests

`npm test` runs every `src/**/*.test.js` file with Node's built-in test runner (`npm run test:server` runs the API tests in `server/test/`):

- `src/lib/bookingRules.test.js`: overlaps (touching ends allowed, one minute refused), the 2-hour limit, one booking per day, an out-of-service room, editing a booking without clashing with itself, and the seed data.
- `src/lib/bookingForm.test.js`: the booking form's field checks (missing fields, a time that has passed, end before start, capacity), filling the form from the address, and turning a booking into form values and back, and the nearest free stretch offered when a time clashes.
- `src/lib/timeline.js`'s test: segment and gap widths (matching the design pack), clipping to 08:00-22:00, the overlay position of a chosen time or clash, and the hour-by-hour list used on phones.
- `src/lib/roomStatus.test.js`: each status word (the pack's rooms B-204, B-206 and C-101), bookings that are over or cancelled, who is looking, a later day, out of service, and a day that is over.
- `src/lib/roomDetail.test.js`: the Room detail week (Monday to Sunday, `?week=` read safely), the signed-in user's next booking of a room, and how its day is written.
- `src/lib/availabilityFilters.test.js`: Availability's filters read from and written to the address (date, capacity, amenities; a bad value falls back), capacity as a minimum or exact, every ticked amenity required, and days moving across month and year ends.
- `src/lib/today.test.js`: Today's opening hours, which rooms are free right now (a booking ending this minute no longer counts), the two-hour and whole-day windows cut to 08:00-22:00, which rooms each list shows (your own booking keeps a room on your list only), and the headline in words.
- `src/lib/floor.test.js`: The floor's list of floors, the floor read from the address (a missing or bad one opens the first floor), the rooms on a floor, and its title and room count.
- `src/lib/requestState.test.js`: one state for a screen with two requests (any failure wins, then any loading, then the first request decides empty or ready).
- `src/lib/api.test.js`: the API helper sends the token only when signed in, sends bodies as JSON, turns an error answer into an `ApiError` with the server's sentence and house-rule problems, forgets the session on a 401, and reports a lost connection as status 0.
- `server/test/bookings.test.js` and `server/test/users.test.js` (`npm run test:server`): the API on a throwaway MongoDB, sharing the set-up in `server/test/helpers.js`. They cover 401 and 403, every house rule with its status code, two requests at the same moment, private user fields, and 409 for an email already registered.

## Run it locally

You need Git and Node.js 24 (22.22 or newer also works; React Router refuses older versions). Check with `node -v`.

```bash
git clone https://github.com/andrewwehbe/csc443-project.git
cd csc443-project
npm install
npm run dev
```

Then open the address Vite prints (http://localhost:5173/csc443-project/).

`npm run build` makes the production files in `dist/`. `npm run preview` serves that build locally.

### Run the API

Copy `server/.env.example` to `server/.env` and fill it in. `MONGODB_URI` is the Atlas connection string, `JWT_SECRET` any long random string that signs sign-in tokens, `SEED_PASSWORD` the demo accounts' password (seed only). `CLIENT_ORIGIN` (the front-end origins CORS allows) and `PORT` are optional.

```bash
cd server
npm install
npm run seed   # fills the database with the Phase 1 data
npm run dev    # http://localhost:3000, restarts when a file changes
npm test       # the API tests, on a throwaway in-memory MongoDB
```

Render deploys the API from `render.yaml` (Render > New > Blueprint); `MONGODB_URI` is pasted in Render's dashboard. Every merge into `main` redeploys it. The Atlas cluster and the Render service are both in Frankfurt (AWS `eu-central-1`).

If `npm run seed` or `npm run dev` stops with `querySrv EBADRESP` or `querySrv ECONNREFUSED`, the router's DNS cannot answer the SRV lookup that `mongodb+srv://` needs. Switch the computer's DNS to 8.8.8.8 or 1.1.1.1, or ask a teammate for the connection string's `mongodb://` (non-SRV) form in Atlas > Connect > Drivers.

## How we work with Git

- `main` always runs. Nobody pushes broken code to it.
- Work on a branch named after the change, for example `rooms-list` or `booking-detail`.
- Commit messages say what changed and why, for example `Add building and floor filters kept in the URL`. Never just `fix` or `update`.
- Open a pull request into `main`; merge it once it runs.
- Each member commits their own work from their own GitHub account. Never commit a teammate's work for them. `git config user.email` must match the email on your GitHub account, or the commits do not show under your name.

```bash
git checkout main
git pull
git checkout -b rooms-list
# ...work, then:
git add src/pages/RoomsPage.jsx src/App.jsx
git commit -m "Add the rooms list with its search kept in the URL"
git push -u origin rooms-list
```

## API

Phase 2 puts an Express API with MongoDB Atlas (through Mongoose) under the same front end. It lives in `server/`.

**Base URL:** https://ghurfa-api.onrender.com (Render, free plan, Frankfurt). Try https://ghurfa-api.onrender.com/api/bookings. Locally: `http://localhost:3000`.

The free plan sleeps after 15 minutes without requests, so the first request after a pause takes about 50 seconds. Open `/api/health` once before a demo.

Every answer is JSON. An error is `{ "error": "a sentence the screen can show", "problems": [{ "rule", "message" }] }`; `problems` is there when a field or a house rule failed, with the same `rule` names as `checkHouseRules` on the front end (`overlap`, `max-length`, `one-per-day`, `out-of-service`, or `field` with a `field` name).

**Tokens.** Routes marked "token" need the header `Authorization: Bearer <token>`. The token is a JWT signed with `JWT_SECRET`, with the user's id in `sub`: `jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })`. `server/src/middleware/auth.js` (`requireAuth`) checks it and puts the id on `req.userId`.

**Status codes we use.** 200 OK; 201 created; 400 the request itself is wrong (a missing or bad field, a booking over 2 hours, invalid JSON); 401 no token, or a token that is forged or expired ("who are you?" failed); 403 a valid token, but the record belongs to someone else ("are you allowed?" failed); 404 no such record or path; 409 the request clashes with what is already stored (overlap, one booking a day, a room out of service, cancelling twice).

### Bookings (Andrew)

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/bookings` | no | Optional query: `roomId`, `userId`, `from` and `to` (ISO dates; keeps bookings that overlap that window) | Array of bookings, earliest first | 200, 400 (bad date) |
| `GET /api/bookings/:id` | no | | One booking | 200, 404 |
| `POST /api/bookings` | yes | `{ roomId, start, end, attendees, purpose }`; `start` and `end` are ISO dates. The owner is always the user in the token; a `userId` or `status` in the body is ignored | The new booking | 201, 400, 401, 409 |
| `PATCH /api/bookings/:id` | yes, owner | Any of `{ roomId, start, end, attendees, purpose }` | The changed booking | 200, 400, 401, 403, 404, 409 (already started, ended or cancelled, or a house rule) |
| `DELETE /api/bookings/:id` | yes, owner | | The booking with `status: "cancelled"` (kept, so History can show it) | 200, 401, 403, 404, 409 (already cancelled or ended) |

A booking: `{ id, roomId, userId, start, end, attendees, purpose, status, createdAt, updatedAt }`, `status` being `confirmed`, `cancelled` or `completed`.

### Rooms (Elio)

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/rooms` | no | Optional query: `building` (for example `Main Library`) and `floor` (a whole number) | Array of rooms, sorted by building, then floor, then name | 200, 400 (`floor` is not a whole number) |
| `GET /api/rooms/:id` | no | | One room | 200, 404 |

A room: `{ id, name, building, floor, capacity, amenities, status, photo }`, `status` being `open` or `out-of-service`.

**Rooms are read-only through the API on purpose.** They belong to the library and are seeded, no user owns a room, so there is no "is this mine?" for them; the entity users own and fully create, change and cancel is the booking. That is why neither route needs a token, and why there is no POST, PATCH or DELETE on `/api/rooms`.

### Availability (Njteh)

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/availability` | no | Query: `date` (required, `YYYY-MM-DD`); optional `capacity` (a whole number of people), `match=exact` (that size exactly, instead of at least), `amenity` (repeat it: `amenity=whiteboard&amenity=screen`, a room needs every one). The same query the Availability screen keeps in its address | `{ date, rooms, bookings }`: the rooms that fit the filters, sorted like `/api/rooms`, and every booking of those rooms that overlaps that day, earliest first, cancelled ones included | 200 (also when no room fits: empty lists), 400 (date missing or not a real day, capacity not a whole number from 1) |

The day runs from midnight to midnight, Beirut time. The filters are the screen's own `filterRooms` from `src/lib/availabilityFilters.js`, so the screen and the API always agree on which rooms fit. Today asks the same route for today's date. No token, like `GET /api/bookings`: anyone may see what is free before signing in, and the screens ask `isOwner` to mark the signed-in user's own bookings.

### Accounts (Marc)

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `POST /api/auth/register` | no | `{ name, email, studentId, password }` | `{ token, user }` | 201, 400 (invalid or missing field), 409 (email already registered) |
| `POST /api/auth/login` | no | `{ email, password }` | `{ token, user }` | 200, 400 (missing field), 401 (wrong email or password) |
| `GET /api/auth/me` | yes | | Signed-in user | 200, 401 (missing or invalid token), 404 (account deleted) |

### Users (shared)

| Method and path | Token | Request | Answer | Status codes |
| --- | --- | --- | --- | --- |
| `GET /api/users` | no | | Array of `{ id, name }`, sorted by name. Email, student ID and the password hash stay private | 200 |
| `GET /api/users/:id` | no | | One `{ id, name }` | 200, 404 |

Screens use these to show who holds a booking. Registering an email that already has an account answers 409 "An account with this email already exists." (the error handler turns MongoDB's duplicate-key error into it).

`GET /api/health` answers `{ "ok": true }` (Render uses it to check the service is up).

**The house rules run on the server.** POST and PATCH call the same `checkHouseRules` from `src/lib/bookingRules.js` that the form uses, with the room loaded from MongoDB, so the browser warns early and the API has the final word. **Two requests at the same moment** (two people, the last free slot) run inside a MongoDB transaction that first bumps a `lock` counter on the room and on the user. MongoDB lets only one of two transactions that write the same document commit; the other retries, sees the new booking and gets a 409. `server/test/bookings.test.js` sends both requests at once and expects exactly one 201 and one 409.

### Adding your part (Phase 2)

Each member builds their own routes and switches their own screens to the API. **Who does what, step by step: [PHASE2.md](PHASE2.md).** The shared pieces are ready:

**On the server**
1. Write your router in `server/src/routes/` (copy the shape of `bookings.js` or `users.js`) and mount it with one line in `server/src/app.js`, where the comment shows `/api/auth` and `/api/rooms`.
2. Models: `User`, `Room` and `Booking` are in `server/src/models/`. `User.passwordHash` is hidden from every query; login asks for it with `User.findOne({ email }).select('+passwordHash')`.
3. Protect a route with `requireAuth` from `server/src/middleware/auth.js`; the signed-in user's id is then `req.userId`. Login must sign the token exactly as in **Tokens** above.
4. Errors: `throw new HttpError(404, 'A sentence the screen can show.')` from `server/src/middleware/errors.js`. Express 5 sends it to the error handler, which answers `{ error }` as JSON.
5. Tests: add `server/test/<yours>.test.js`. Call `useTestApi()` from `server/test/helpers.js` at the top, then `call('GET', '/api/rooms')` or `call('POST', '/api/bookings', { user: 'u1', body })`. It runs on a throwaway in-memory MongoDB, never Atlas. `npm test` in `server/` runs every test file.

**On the front end**
1. Call the API only through `api()` from `src/lib/api.js`. It adds the address and the sign-in token, and throws an `ApiError` whose `message` you can show and whose `problems` are the same `[{ rule, message }]` list the forms already display (`toProblems(err)`).
2. A screen that loads data on open calls `useApiRequest('/api/rooms')` from `src/hooks/useApiRequest.js` and gets `{ status, data, error, retry }`. A screen with two requests shows one state with `mergeRequests(first, second)` from `src/lib/requestState.js`. (The Phase 1 demo bar and its `simulation` modes are gone: every state is now real.)
3. Sign-in: the login route answers `{ token, user }`; the sign-in screen stores it with `saveSession({ token, user })` and sign-out calls `clearSession()`. `getSession()` reads it back after a page reload. A 401 on a saved token clears it by itself and fires `onSignedOut(callback)`, so `App.jsx` can show the signed-out view instead of breaking.
4. By default the front end talks to the live API on Render. To use your own API on `localhost:3000`, copy `.env.example` to `.env` at the repository root and restart `npm run dev`.

Until a screen is switched over it keeps the Phase 1 data from `src/data/`, so the app works the whole time.

## Database schema

MongoDB Atlas, three collections, defined with Mongoose in `server/src/models/`. Ids are strings (`u1`, `r3`, `b12`, or a generated id for new records), so the Phase 1 seed and every link in the front end keep working.

| Collection | Fields | Relationships |
| --- | --- | --- |
| `users` | `name`, `email` (unique, lower case), `studentId`, `passwordHash` (bcrypt, never sent out), `lock` | a user has many bookings |
| `rooms` | `name`, `building`, `floor`, `capacity`, `amenities`, `status` (`open` or `out-of-service`), `photo`, `lock` | a room has many bookings |
| `bookings` | `roomId` (ref `Room`), `userId` (ref `User`, the owner), `start`, `end`, `attendees`, `purpose`, `status`, timestamps | a booking points at one room and one user |

Indexes on `bookings`: `{ roomId, start }` and `{ userId, start }`, the two lookups the house rules make. `npm run seed --prefix server` empties the three collections and writes Phase 1's 12 rooms, 8 users (one shared demo password, hashed) and 48 bookings, with days counted from the day it runs.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the app and publishes it to GitHub Pages.

Two settings make the app work on GitHub Pages:

1. `base: '/csc443-project/'` in `vite.config.js`, because the site lives under the repository name and not at the root of the domain. The router in `src/main.jsx` uses the same value as its `basename`.
2. A `404.html` that is a copy of `index.html`. GitHub Pages has no file for a route like `/csc443-project/rooms/r3`, so it serves `404.html`. Because that file is the app, React loads, React Router reads the URL and shows the right page. Without it, refreshing any page other than the home page shows GitHub's own 404 page.

## Problems we hit and how we got past them

Each member adds the real problems they hit in Phase 2, with what fixed them.

- **A real account alongside the demo user menu (Marc).** The old menu could switch the displayed user while a different user's real token remained saved. Fix: remove the demo user menu, keep its Data control, and use a header sign-out button to clear the session.

- **Two requests for the last slot at the same moment (Andrew).** Checking the house rules and then saving leaves a gap: two requests can both pass the check before either saves. A MongoDB transaction around check and save does not close it on its own, because the two transactions insert different new documents and never collide. Fix: each booking transaction first bumps a `lock` counter on the room and on the user, so two requests for the same room (or the same person) write the same document; MongoDB commits one and makes the other retry, and the retry sees the first booking and answers 409. The test fires both requests together and expects exactly one 201 and one 409.
- **The server's clock is not Beirut's (Andrew).** Render runs in UTC, so "booked from 10:00 to 12:00" messages and the seed's 09:00 would come out two hours off. Fix: the API sets `process.env.TZ = 'Asia/Beirut'` before anything else.
- **`querySrv EBADRESP` when seeding Atlas from home (Andrew).** Node could not resolve the `mongodb+srv://` address through the home router's DNS, though the browser worked. Fix: use a public DNS (8.8.8.8 or 1.1.1.1) on the computer. Render was never affected.
- **CORS from another local port (Andrew).** Testing the front end on a port other than 5173, every request failed with "Cannot reach the server": the API only allowed 5173, so the browser blocked its answers. Vite does the same thing on its own when 5173 is busy (it moves to 5174). Fix: the API allows the GitHub Pages origin and `localhost` on any port.
- **Room detail's band lost its data when it stopped getting every booking (Elio).** In Phase 1 every screen had all the bookings, so the band under the room ("You have this room tomorrow, 10:00 to 12:00", "Free from 15:00 today") could look anywhere. Switching to the API, the obvious request was only the week on screen (`?roomId=r3&from=Monday&to=next Monday`), and that broke the band: on "Next week" it no longer knew today's status, and a booking you hold next week vanished from it while you looked at this week, so you could not cancel it from here. Fix: a third request for the band alone, this room's bookings from today on (`?roomId=r3&from=<today 00:00>`), separate from the week's. The room and the band load as one state with `mergeRequests`; the week has its own, so changing week only reloads the timelines. After a cancel only the two booking requests run again. A second catch on the way: the request addresses use whole midnights (`dayRange`, `weekRange`), not the current time, because `useApiRequest` fetches again whenever the address changes, and an address with the current second in it would refetch on every render.
- **The screen forgives a bad filter; the API must not (Njteh).** `/api/availability` reuses Availability's own filter code, and the obvious pieces to reuse were `readFilters` and `parseCapacity`. But those are built for a link a person typed: a bad `?date=` falls back to today and `capacity=abc` becomes 0, meaning any size, so a broken link still opens a useful page. On the server the same leniency would answer a wrong request with 200 and the wrong rooms, and a bug in whatever sent it would never show. Fix: the API checks those two values strictly and answers 400 with a sentence. The date goes through the screen's own `isDay` (now exported), so both sides agree on what a real day is, 30 February included; the capacity must be a whole number from 1. The checked filters then go to the same `filterRooms` the screen used, so the screen and the API still agree on which rooms fit.
- **Render's free plan sleeps (Andrew).** The first request after 15 idle minutes takes about 50 seconds. Fix: the front end waits up to 70 seconds before calling it a failure, and we open `/api/health` before every demo.

## Screenshots

Taken at 1440 px wide on 1 December 2026, signed in as the demo user Lara Haddad. They still show the Phase 1 demo bar at the top, which Phase 2 removed; to retake them (headless Chrome: `chrome --headless=new --window-size=1440,1000 --virtual-time-budget=15000 --screenshot=docs/screenshots/<name>.png <url>` with `npm run dev` running).

**01 Today**

![01 Today](docs/screenshots/01-today.png)

**02 Availability**

![02 Availability](docs/screenshots/02-availability.png)

**03 Room detail**

![03 Room detail](docs/screenshots/03-room-detail.png)

**04 The floor**

![04 The floor](docs/screenshots/04-the-floor.png)

**05 Book a room**

![05 Book a room](docs/screenshots/05-book-a-room.png)

**Edit booking**

![Edit booking](docs/screenshots/05b-edit-booking.png)

**06 My bookings**

![06 My bookings](docs/screenshots/06-my-bookings.png)

**07 History**

![07 History](docs/screenshots/07-history.png)

**08 Sign in**

![08 Sign in](docs/screenshots/08-sign-in.png)

**08 Register**

![08 Register](docs/screenshots/08b-register.png)
