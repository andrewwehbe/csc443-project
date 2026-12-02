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
import { useApiRequest } from './hooks/useApiRequest.js';
import { api, clearSession, getSession, onSignedOut, saveSession } from './lib/api.js';

// App owns the state that several screens share: who is signed in. Every screen loads its own data from
// the API (useApiRequest) and saves through api(); nothing is mock data any more.
// One <Route> per surface; Layout wraps them all.
export default function App() {
  const [currentUser, setCurrentUser] = useState(() => getSession()?.user ?? null);
  const sessionCheck = useRef(null);
  // History shows room names; the rooms come from the API, like everywhere else (an empty list until they arrive).
  const roomsRequest = useApiRequest('/api/rooms');
  const rooms = roomsRequest.data ?? [];

  const shared = { currentUser };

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
          />
        }
      >
        <Route index element={<HomePage {...shared} />} />
        {/* Andrew: 05 Book a room (new and edit) and 06 My bookings */}
        <Route path="bookings/new" element={<NewBookingPage {...shared} />} />
        <Route path="bookings/:bookingId/edit" element={<EditBookingPage {...shared} />} />
        <Route path="my-bookings" element={<MyBookingsPage {...shared} />} />
        {/* 07 History and 08 Sign in / register */}
        <Route path="my-bookings/history" element={<HistoryPage {...shared} rooms={rooms} />} />
        <Route path="sign-in" element={<SignInPage onSignIn={signIn} />} />
        <Route path="register" element={<RegisterPage onSignIn={signIn} />} />
        {/* Elio: Room detail and The floor */}
        <Route path="rooms" element={<FloorPage {...shared} />} />
        <Route path="rooms/:roomId" element={<RoomPage {...shared} />} />
        {/* Njteh: Availability */}
        <Route path="availability" element={<AvailabilityPage {...shared} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
