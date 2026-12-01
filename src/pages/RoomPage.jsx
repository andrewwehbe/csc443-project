import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useApiRequest } from '../hooks/useApiRequest.js';
import { mergeRequests } from '../lib/requestState.js';
import { api, toProblems } from '../lib/api.js';
import { AMENITIES } from '../data/rooms.js';
import { dayRange } from '../lib/floor.js';
import { dayLabel, floorName, nextOwnBooking, parseWeek, weekDays, weekRange, weekTitle, whenPhrase } from '../lib/roomDetail.js';
import { roomStatus, statusChipClass } from '../lib/roomStatus.js';
import { dateKey, formatTime } from '../lib/time.js';
import { buttonClass } from '../lib/buttons.js';
import DayTimeline from '../components/DayTimeline.jsx';
import LoadingState from '../components/states/LoadingState.jsx';
import EmptyState from '../components/states/EmptyState.jsx';
import ErrorState from '../components/states/ErrorState.jsx';

// Surface: Room detail, at /rooms/:roomId (design pack 03-room.html). Owner: Elio El Koussa.
// One room, its week as day timelines, and an action band that depends on who is looking.
// The week shown lives in the address (?week=1), so it can be shared and survives a reload.
//
// Data (Phase 2): three requests to the API.
//   GET /api/rooms/:roomId                                  the room (a 404 is the "Room not found" state)
//   GET /api/bookings?roomId=...&from=<today 00:00>          this room's bookings from today on, for the action
//                                                           band: today's status, and your next booking here,
//                                                           whichever week is on screen
//   GET /api/bookings?roomId=...&from=<Monday>&to=<Monday>  the week on screen, for its timelines
// The room and the band load as one state (mergeRequests). The week has its own, so changing week only
// reloads the timelines, not the whole page.

const primary = buttonClass('primary', 'small');
const secondary = buttonClass('secondary', 'small');
const quiet = buttonClass('quiet', 'small');
// The shared buttons have no destructive kind, so this one keeps the pack's red button here.
const destructive = 'inline-flex items-center justify-center gap-2 rounded px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 bg-red-800 text-white hover:bg-red-900';
const HOURS = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'];

export default function RoomPage({ currentUser, simulation }) {
  const { roomId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  // What the last cancel did. Kept here, not in the band, because after a cancel the page reloads its
  // bookings and the band is drawn again; the message must survive that.
  const [notice, setNotice] = useState(null);

  const week = parseWeek(searchParams.get('week'));
  const days = weekDays(week);
  const roomRequest = useApiRequest(`/api/rooms/${encodeURIComponent(roomId)}`, simulation);
  const aheadRequest = useApiRequest(`/api/bookings?${new URLSearchParams({ roomId, from: dayRange().from })}`, simulation);
  const weekRequest = useApiRequest(`/api/bookings?${new URLSearchParams({ roomId, ...weekRange(days) })}`, simulation);
  // Room failed or band failed: error. Either still loading: loading. Else the room decides: a 404 comes
  // back from useApiRequest as 'empty', which is "Room not found".
  const { status, error, retry } = mergeRequests(roomRequest, aheadRequest);
  const data = roomRequest.data;

  if (status === 'loading') return <LoadingState label="Loading the room" />;
  if (status === 'error') return <ErrorState title="We could not load this room" message={error?.message} onRetry={retry} />;
  if (status === 'empty') {
    return (
      <EmptyState
        title="Room not found"
        message="There is no study room at this address."
        action={<Link to="/rooms" className={secondary}>See all rooms</Link>}
      />
    );
  }

  const showWeek = (offset) => setSearchParams(offset === 0 ? {} : { week: String(offset) });
  // After a cancel: fetch the band's bookings and the week again, so the band and the timeline redraw.
  const reloadBookings = () => {
    aheadRequest.retry();
    weekRequest.retry();
  };

  return (
    <article>
      <nav className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Ghurfa</Link> <span className="text-accent-600" aria-hidden="true">/</span>{' '}
        <span aria-current="page">{data.name}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">{data.name}</h1>
          <p className="mt-2 text-sm text-muted">
            {data.building}, {floorName(data.floor)} · seats {data.capacity} · {data.amenities.length > 0 ? data.amenities.join(', ') : 'no amenities'}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Amenities">
            {AMENITIES.map((amenity) => {
              const has = data.amenities.includes(amenity);
              const name = amenity[0].toUpperCase() + amenity.slice(1);
              return (
                <li key={amenity} className={statusChipClass(has ? 'free' : 'off')}>
                  {has ? name : `No ${amenity}`}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="w-full max-w-sm border border-line bg-surface p-1 sm:w-auto sm:min-w-72">
          <img
            src={`${import.meta.env.BASE_URL}${data.photo}`}
            alt={`Floor plan of ${data.name}: a table for ${data.capacity}`}
            className="aspect-[16/9] w-full bg-line/30 object-contain"
          />
        </div>
      </div>

      <ActionBand
        room={data}
        bookings={aheadRequest.data ?? []}
        currentUser={currentUser}
        notice={notice}
        onNotice={setNotice}
        onCancelled={reloadBookings}
      />

      <section className="mt-8" aria-labelledby="week-title">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="week-title" className="font-display text-2xl font-semibold tracking-tight text-ink">{weekTitle(week, days)}</h2>
          <span className="flex-1" />
          <button type="button" className={secondary} onClick={() => showWeek(week - 1)}>Previous week</button>
          {week !== 0 && <button type="button" className={quiet} onClick={() => showWeek(0)}>This week</button>}
          <button type="button" className={secondary} onClick={() => showWeek(week + 1)}>Next week</button>
        </div>

        {weekRequest.status === 'loading' && <div className="mt-4"><LoadingState label="Loading this week's bookings" rows={2} /></div>}
        {weekRequest.status === 'error' && (
          <div className="mt-4">
            <ErrorState title="We could not load this week" message={weekRequest.error?.message} onRetry={weekRequest.retry} />
          </div>
        )}
        {/* 'empty' is a week with no bookings: every day is simply free, so it draws like 'ready'. */}
        {(weekRequest.status === 'ready' || weekRequest.status === 'empty') && (
          <WeekTimelines days={days} bookings={weekRequest.data ?? []} currentUser={currentUser} roomName={data.name} />
        )}
      </section>
    </article>
  );
}

// The week on screen: one compact day timeline per day, under a shared hour scale.
function WeekTimelines({ days, bookings, currentUser, roomName }) {
  return (
    <div className="mt-4 border border-line bg-surface p-5">
      <div className="flex items-center gap-2 md:gap-3" aria-hidden="true">
        <span className="w-12 flex-none md:w-14" />
        <div className="flex min-w-0 flex-1">
          {HOURS.map((hour) => (
            <div key={hour} className="flex-1 border-l border-line pl-1 font-mono text-[10px] tabular-nums text-muted/70">{hour}</div>
          ))}
        </div>
      </div>
      <div className="mt-1 space-y-2">
        {days.map((day, i) => (
          <div key={day} className="flex items-start gap-2 md:gap-3">
            {/* Lined up with the bar (h-8), not centred on the whole block: the last day also holds the legend. */}
            <span className="flex h-8 w-12 flex-none items-center font-mono text-xs tabular-nums text-muted md:w-14" aria-hidden="true">{dayLabel(day)}</span>
            <div className="min-w-0 flex-1">
              <DayTimeline
                bookings={bookings}
                date={day}
                currentUser={currentUser}
                hours={false}
                compact
                legend={i === days.length - 1}
                label={`${roomName} · ${dayLabel(day)}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The band under the room's header. What it offers depends on who is looking, asked per booking with isOwner.
function ActionBand({ room, bookings, currentUser, notice, onNotice, onCancelled }) {
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const band = 'mt-6 flex flex-wrap items-center gap-3 border border-ink/20 bg-brand-50 px-5 py-4';
  const now = new Date();
  // The result of the last cancel: done (role=status, read out politely) or failed (role=alert, read out now).
  const shown = notice && (
    <span role={notice.ok ? 'status' : 'alert'} className={`mb-1 block ${notice.ok ? 'font-semibold' : 'font-semibold text-red-800'}`}>
      {notice.text}
    </span>
  );

  if (room.status === 'out-of-service') {
    return (
      <div className={band}>
        <span className="text-sm text-ink">This room is out of service and cannot be booked.</span>
      </div>
    );
  }

  if (currentUser === null) {
    return (
      <div className={band}>
        <span className="text-sm text-ink">{shown}Sign in to book a room.</span>
        <span className="flex-1" />
        <Link to="/sign-in" className={secondary}>Sign in</Link>
      </div>
    );
  }

  // "Is this mine?" decides whether Cancel is offered at all. The server asks again on DELETE and answers
  // 403 if the booking is someone else's, so a faked button changes nothing.
  const mine = nextOwnBooking(room.id, bookings, currentUser, now);
  if (mine) {
    const when = `${whenPhrase(mine.start, now)}, ${formatTime(mine.start)} to ${formatTime(mine.end)}`;
    async function cancel() {
      setCancelling(true);
      try {
        // DELETE /api/bookings/:id with the sign-in token (api() adds it). The server checks the token (401),
        // that the booking is yours (403), and that it is not already cancelled or over (409).
        await api(`/api/bookings/${encodeURIComponent(mine.id)}`, { method: 'DELETE' });
        onNotice({ ok: true, text: `Your booking ${when} was cancelled.` });
        onCancelled();   // reload the band's bookings and the week, so the timeline redraws without it
      } catch (err) {
        // A 401, 403 or 409 comes back as a sentence that explains itself; nothing changed on the server.
        onNotice({ ok: false, text: toProblems(err)[0].message });
      } finally {
        setCancelling(false);
        setConfirming(false);
      }
    }
    return (
      <div className={band}>
        {confirming ? (
          <>
            <span className="text-sm text-ink" role="alert">Cancel your booking {when}? This cannot be undone.</span>
            <span className="flex-1" />
            {/* Focus moves here so a keyboard user lands on the safe choice, not the destructive one. */}
            <button type="button" className={quiet} onClick={() => setConfirming(false)} disabled={cancelling} autoFocus>Keep it</button>
            <button type="button" className={`${destructive} disabled:opacity-60`} onClick={cancel} disabled={cancelling}>
              {cancelling ? 'Cancelling…' : 'Yes, cancel it'}
            </button>
          </>
        ) : (
          <>
            <span className="text-sm text-ink">
              {shown}
              <strong className="font-semibold">You have this room {when}.</strong>
            </span>
            <span className="flex-1" />
            <Link to={`/bookings/${mine.id}/edit`} className={secondary}>Change the time</Link>
            <button type="button" className={destructive} onClick={() => { onNotice(null); setConfirming(true); }}>Cancel booking</button>
          </>
        )}
      </div>
    );
  }

  const today = roomStatus(room, bookings, dateKey(now.toISOString()), currentUser, now);
  return (
    <div className={band}>
      <span className="text-sm text-ink">
        {shown}
        {today ? `${today.word} today.` : 'Closed for the rest of today.'}
      </span>
      <span className="flex-1" />
      <Link to={`/bookings/new?room=${room.id}`} className={primary}>Book this room</Link>
    </div>
  );
}
