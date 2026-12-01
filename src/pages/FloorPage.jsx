import { Link, useSearchParams } from 'react-router';
import { useApiRequest } from '../hooks/useApiRequest.js';
import { mergeRequests } from '../lib/requestState.js';
import { dayRange, floorParams, floorsOf, floorTitle, readFloor, roomCount, roomsOnFloor } from '../lib/floor.js';
import { floorName } from '../lib/roomDetail.js';
import { roomStatus, statusChipClass } from '../lib/roomStatus.js';
import { dateKey } from '../lib/time.js';
import { buttonClass } from '../lib/buttons.js';
import DayTimeline from '../components/DayTimeline.jsx';
import LoadingState from '../components/states/LoadingState.jsx';
import EmptyState from '../components/states/EmptyState.jsx';
import ErrorState from '../components/states/ErrorState.jsx';

// Surface: The floor, at /rooms (design pack 04-building.html). Owner: Elio El Koussa.
// One floor at a time: every room on it, with today's status and timeline. Each card opens the room.
// The chosen floor lives in the address (?building=main&floor=2), so it can be shared and survives a reload.
//
// Data (Phase 2): two requests to the API, shown as one state.
//   GET /api/rooms                        every room, so the picker can list every floor
//   GET /api/bookings?from=...&to=...     every booking that touches today, for the status chips and timelines
// The floor itself is chosen here, from the address, by the same floor.js helpers as in Phase 1.

export default function FloorPage({ currentUser, simulation }) {
  const [searchParams] = useSearchParams();
  const today = new URLSearchParams(dayRange());
  const roomsRequest = useApiRequest('/api/rooms', simulation);
  const todayRequest = useApiRequest(`/api/bookings?${today}`, simulation);
  // Any request failed: error. Else any still loading: loading. Else the rooms decide empty or ready
  // (a day with no bookings is still a floor of rooms).
  const { status, error, retry } = mergeRequests(roomsRequest, todayRequest);

  const rooms = roomsRequest.data ?? [];
  const bookings = todayRequest.data ?? [];
  const chosen = readFloor(searchParams, rooms);   // undefined until the rooms have arrived
  const data = chosen ? roomsOnFloor(rooms, chosen) : [];
  const title = chosen ? floorTitle(chosen) : 'Study rooms';

  return (
    <div>
      <nav className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Ghurfa</Link> <span className="text-accent-600" aria-hidden="true">/</span>{' '}
        <span aria-current="page">{title}</span>
      </nav>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink">{title}</h1>

      {chosen && <FloorPicker rooms={rooms} chosen={chosen} />}

      <div className="mt-7">
        {status === 'loading' && <LoadingState label="Loading the rooms on this floor" />}
        {status === 'error' && (
          <ErrorState title="We could not load the rooms on this floor" message={error?.message} onRetry={retry} />
        )}
        {/* Empty: the API answered with no rooms at all, so there is no floor to pick either. */}
        {status === 'empty' && (
          <EmptyState
            title="No rooms to show"
            message="The library has no study rooms listed right now. Try again later, or check today's availability."
            action={<Link to="/availability" className={buttonClass('secondary', 'small')}>See availability</Link>}
          />
        )}
        {status === 'ready' && (
          <>
            <p className="max-w-prose text-sm text-muted">
              {roomCount(data.length)}. Capacity and equipment are fixed by the library; pick a room to see its week and book it.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((room) => (
                <RoomCard key={room.id} room={room} bookings={bookings} currentUser={currentUser} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Every floor of every building, as links, so changing floor is a change of address the back button undoes.
function FloorPicker({ rooms, chosen }) {
  const floors = floorsOf(rooms);
  const buildings = [...new Set(floors.map((f) => f.building))];
  return (
    <nav className="mt-5 flex flex-wrap gap-x-8 gap-y-3" aria-label="Floors">
      {buildings.map((building) => (
        <div key={building} className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{building}</span>
          {floors.filter((f) => f.building === building).map((f) => {
            const current = f.building === chosen.building && f.floor === chosen.floor;
            return (
              <Link
                key={f.floor}
                to={`/rooms?${floorParams(f)}`}
                aria-current={current ? 'page' : undefined}
                className={`pb-1 text-sm ${current ? 'border-b-2 border-accent-500 font-semibold text-ink' : 'text-muted hover:text-ink'}`}
              >
                {floorName(f.floor).replace(/^./, (c) => c.toUpperCase())}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function RoomCard({ room, bookings, currentUser }) {
  const now = new Date();
  const today = dateKey(now.toISOString());
  const outOfService = room.status === 'out-of-service';
  // After 22:00 the day has no status left; the room is simply closed until tomorrow.
  const status = roomStatus(room, bookings, today, currentUser, now) ?? { word: 'Closed', tone: 'off' };

  return (
    <Link to={`/rooms/${room.id}`} className="block border border-line bg-surface p-5 transition hover:border-brand-400">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink">{room.name}</h2>
        <span className={statusChipClass(status.tone)}>{status.word}</span>
      </div>
      <p className="mt-1.5 text-sm text-muted">Seats {room.capacity}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Amenities">
        {room.amenities.length === 0 && <li className={statusChipClass('off')}>No amenities</li>}
        {room.amenities.map((amenity) => (
          <li key={amenity} className={statusChipClass('free')}>{amenity}</li>
        ))}
      </ul>
      <div className="mt-4">
        {outOfService ? (
          // A room out of service still appears, but its whole day is closed: it accepts nothing.
          <div className="h-8 overflow-hidden rounded-[2px] border border-line bg-paper p-0.5">
            <div className="flex h-full gap-px">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[1px] px-1 text-[11px] font-medium leading-none bg-brand-200 text-brand-900" title="08:00–22:00">
                Closed all day
              </div>
            </div>
          </div>
        ) : (
          <DayTimeline bookings={bookings.filter((b) => b.roomId === room.id)} date={today} currentUser={currentUser} hours={false} label="Today" compact />
        )}
      </div>
    </Link>
  );
}
