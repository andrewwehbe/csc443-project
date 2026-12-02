import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApiRequest } from '../hooks/useApiRequest.js';
import { api } from '../lib/api.js';
import { mergeRequests } from '../lib/requestState.js';
import { bookingToForm } from '../lib/bookingForm.js';
import { startOfToday } from '../lib/myBookings.js';
import { isOwner } from '../lib/ownership.js';
import { formatTime } from '../lib/time.js';
import { buttonClass } from '../lib/buttons.js';
import LoadingState from '../components/states/LoadingState.jsx';
import EmptyState from '../components/states/EmptyState.jsx';
import ErrorState from '../components/states/ErrorState.jsx';
import BookingForm from '../components/BookingForm.jsx';

// Surface: Edit booking, at /bookings/:bookingId/edit, the 05 form for a saved booking. Owner: Andrew Wehbe.
// Loads the booking (GET /api/bookings/:id, a 404 shows "Booking not found"), the rooms, and every booking
// from today on for the checks. The owner gets the form; another student and someone signed out get a
// message. isOwner only decides what to show: the server checks the owner again on PATCH and answers 403.
export default function EditBookingPage({ currentUser }) {
  const { bookingId } = useParams();
  const bookingRequest = useApiRequest(`/api/bookings/${encodeURIComponent(bookingId)}`);
  const roomsRequest = useApiRequest('/api/rooms');
  const bookingsRequest = useApiRequest(`/api/bookings?from=${encodeURIComponent(startOfToday())}`);
  const { status, error, retry } = mergeRequests(bookingRequest, roomsRequest, bookingsRequest);
  const data = bookingRequest.data;
  const mine = status === 'ready' && isOwner(data, currentUser);
  // Someone else's booking: load only the owner's name (GET /api/users/:id answers { id, name }).
  const ownerRequest = useApiRequest(status === 'ready' && currentUser && !mine ? `/api/users/${encodeURIComponent(data.userId)}` : null);
  const [savedAt, setSavedAt] = useState(null);   // when the last save happened

  // PATCH /api/bookings/:id with the token. 200 = the changed booking; 403 = not the owner; 409 = a house rule.
  const updateBooking = (draft) => api(`/api/bookings/${encodeURIComponent(bookingId)}`, { method: 'PATCH', body: draft });

  function handleSaved() {
    setSavedAt(new Date().toISOString());
    bookingRequest.retry();    // show what the server saved
    bookingsRequest.retry();
  }

  let content;
  if (status === 'loading') {
    content = <LoadingState label="Loading the booking" rows={1} />;
  } else if (status === 'error') {
    content = <ErrorState title="The booking would not load" message={error?.message} onRetry={retry} />;
  } else if (status === 'empty') {
    content = <EmptyState title="Booking not found" message="There is no booking at this address." action={<Link to="/my-bookings" className={buttonClass('secondary', 'small')}>My bookings</Link>} />;
  } else if (currentUser === null) {
    content = <EmptyState title="Sign in to change this booking" message="Only the student who made it can change it." action={<Link to="/sign-in" className={buttonClass('primary', 'small')}>Sign in</Link>} />;
  } else if (!mine) {
    const owner = ownerRequest.data?.name ?? 'another student';
    content = <EmptyState title="This is not your booking" message={`It belongs to ${owner}. Only they can change it.`} />;
  } else if (data.status !== 'confirmed' || new Date(data.start) <= new Date()) {
    content = <EmptyState title="This booking can no longer change" message="Cancelled, past and started bookings stay as they are." />;
  } else {
    content = (
      <>
        {savedAt && <p role="status" className="mb-6 max-w-3xl border-l-4 border-brand-700 bg-brand-50 p-4 text-sm font-semibold text-brand-900">Changes saved at {formatTime(savedAt)}.</p>}
        <BookingForm key={savedAt} rooms={roomsRequest.data} bookings={bookingsRequest.data} currentUser={currentUser} initialForm={bookingToForm(data)}
          bookingId={data.id} submitLabel="Save changes" onSave={updateBooking} onSaved={handleSaved} />
      </>
    );
  }

  return (
    <section>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Ghurfa <span className="text-accent-600">/</span> My bookings <span className="text-accent-600">/</span> Change</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink">Change a booking</h1>
      <div className="mt-10">{content}</div>
    </section>
  );
}
