import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// Loads data from the API when a screen opens, and again whenever the path changes:
//
//   const { status, data, error, retry } = useApiRequest('/api/rooms');
//
// status is one of the four states, and each one is now real:
//   'loading' while the request is on its way (the free Render server can take a minute to wake up),
//   'error'   when it failed (no connection, or the server answered an error); error.message says why,
//   'empty'   when the answer is an empty list, or a 404 (nothing at that id),
//   'ready'   when data holds the answer.
// retry() sends the request again. Pass path = null to wait (for example until someone signs in).
export function useApiRequest(path) {
  const [result, setResult] = useState({ phase: 'loading', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return undefined;
    const controller = new AbortController();
    setResult({ phase: 'loading', data: null, error: null });

    (async () => {
      try {
        const data = await api(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ phase: 'done', data, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ phase: 'failed', data: null, error });
      }
    })();

    return () => controller.abort();   // leaving the screen early cancels the request
  }, [path, attempt]);

  const { data } = result;
  const isEmpty = Array.isArray(data) ? data.length === 0 : data == null;

  let status = 'ready';
  if (path === null || result.phase === 'loading') status = 'loading';
  else if (result.phase === 'failed') status = result.error?.status === 404 ? 'empty' : 'error';
  else if (isEmpty) status = 'empty';

  return { status, data, error: result.error, retry: () => setAttempt((n) => n + 1) };
}
