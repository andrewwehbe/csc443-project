// A screen that needs two requests (say the room and its week of bookings) shows one state for both:
//
//   const room = useApiRequest(`/api/rooms/${roomId}`, simulation);
//   const week = useApiRequest(`/api/bookings?roomId=${roomId}&from=${from}&to=${to}`, simulation);
//   const { status, error, retry } = mergeRequests(room, week);
//   // then room.data and week.data once status is 'ready'
//
// Rules: any request failed = 'error' (with that request's error); else any still loading = 'loading';
// else the FIRST request decides between 'empty' and 'ready' (a room with no bookings is still a room).
// retry() repeats every request.
export function mergeRequests(primary, ...others) {
  const all = [primary, ...others];
  const failed = all.find((r) => r.status === 'error');
  let status = primary.status;
  if (failed) status = 'error';
  else if (all.some((r) => r.status === 'loading')) status = 'loading';

  return {
    status,
    error: failed?.error ?? null,
    retry: () => all.forEach((r) => r.retry()),
  };
}
