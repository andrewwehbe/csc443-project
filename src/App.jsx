import { useEffect, useRef, useState } from 'react';
import { Routes, Route } from 'react-router';
import Layout from './components/Layout.jsx';
import HomePage from './pages/HomePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import NewBookingPage from './pages/NewBookingPage.jsx';
import EditBookingPage from './pages/EditBookingPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import RoomPage from './pages/RoomPage.jsx';
import FloorPage from './pages/FloorPage.jsx';
import AvailabilityPage from './pages/AvailabilityPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SignInPage from './pages/SignInPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import { rooms } from './data/rooms.js';
import { users } from './data/users.js';
import { useBookings } from './hooks/useBookings.js';
import { api, clearSession, getSession, onSignedOut, saveSession } from './lib/api.js';

// App owns the state that several screens share: who is signed in, the bookings, and the demo data mode.
// Each screen receives what it needs as props. One <Route> per surface; Layout wraps them all.
export default function App() {
  const [currentUser, setCurrentUser] = useState(() => getSession()?.user ?? null);
  const sessionCheck = useRef(null);
  const [simulation, setSimulation] = useState('normal');
  const { bookings, addBooking, updateBooking, cancelBooking } = useBookings(currentUser);

  const shared = { rooms, users, bookings, currentUser, simulation };

  useEffect(() => onSignedOut(() => setCurrentUser(null)), []);

  useEffect(() => {
    const session = getSession();
    if (!session) return undefined;
    const controller = new AbortController();
    sessionCheck.current = controller;
    api('/api/auth/me', { signal: controller.signal }).then((user) => {
      if (!controller.signal.aborted && getSession()?.token === session.token) {
        saveSession({ token: session.token, user });
        setCurrentUser(user);
      }
    }).catch((error) => {
      if (!controller.signal.aborted && error.status === 404 && getSession()?.token === session.token) {
        clearSession();
        setCurrentUser(null);
      }
    });
    return () => controller.abort();
  }, []);

  function signIn({ token, user }) {
    sessionCheck.current?.abort();
    saveSession({ token, user });
    setCurrentUser(user);
  }

  function signOut() {
    sessionCheck.current?.abort();
    clearSession();
    setCurrentUser(null);
  }

  return (
    <Routes>
      <Route
        element={
          <Layout
            currentUser={currentUser}
            onSignOut={signOut}
            simulation={simulation}
            onSimulationChange={setSimulation}
          />
        }
      >
        <Route index element={<HomePage {...shared} />} />
        {/* Andrew: 05 Book a room (new and edit) and 06 My bookings */}
        <Route path="bookings/new" element={<NewBookingPage {...shared} addBooking={addBooking} />} />
        <Route path="bookings/:bookingId/edit" element={<EditBookingPage {...shared} updateBooking={updateBooking} />} />
        <Route path="my-bookings" element={<MyBookingsPage {...shared} cancelBooking={cancelBooking} />} />
        {/* 07 History and 08 Sign in / register */}
        <Route path="my-bookings/history" element={<HistoryPage {...shared} />} />
        <Route path="sign-in" element={<SignInPage onSignIn={signIn} />} />
        <Route path="register" element={<RegisterPage onSignIn={signIn} />} />
        {/* Elio: Room detail and The floor */}
        <Route path="rooms" element={<FloorPage {...shared} />} />
        <Route path="rooms/:roomId" element={<RoomPage {...shared} cancelBooking={cancelBooking} />} />
        {/* Njteh: Availability */}
        <Route path="availability" element={<AvailabilityPage {...shared} />} />
        {/* The other surfaces go here, on the paths in the README's route table.
            cancelBooking goes to the screens that have a Cancel button. */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
