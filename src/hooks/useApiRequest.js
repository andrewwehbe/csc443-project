import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// Loads data from the API when a screen opens. It returns the same { status, data, retry } as
// useSimulatedRequest, so switching a screen over is a one-line change:
//
//   before (Phase 1):  const { status, data, retry } = useSimulatedRequest(rooms, simulation);
//   after  (Phase 2):  const { status, data, retry } = useApiRequest('/api/rooms', simulation);
//
// status is 'loading', 'error', 'empty' (an empty list, or nothing found) or 'ready'. error holds the
// ApiError when status is 'error', so the screen can show error.message.
//
// The demo bar still works: 'empty' and 'error' force those states, 'slow' adds two seconds, so all four
// states stay reachable for the demo. Pass path = null to wait (for example until a filter is chosen).
export function useApiRequest(path, mode = 'normal') {
  const [result, setResult] = useState({ phase: 'loading', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return undefined;
    const controller = new AbortController();
    setResult({ phase: 'loading', data: null, error: null });

    (async () => {
      try {
        if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 2000));
        if (mode === 'error') throw new Error('The demo bar is set to Error.');
        const data = await api(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ phase: 'done', data, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ phase: 'failed', data: null, error });
      }
    })();

    return () => controller.abort();   // leaving the screen early cancels the request
  }, [path, mode, attempt]);

  const shown = mode === 'empty' ? (Array.isArray(result.data) ? [] : null) : result.data;
  const isEmpty = Array.isArray(shown) ? shown.length === 0 : shown == null;

  let status = 'ready';
  if (path === null || result.phase === 'loading') status = 'loading';
  else if (result.phase === 'failed') status = result.error?.status === 404 ? 'empty' : 'error';
  else if (isEmpty) status = 'empty';

  return { status, data: shown, error: result.error, retry: () => setAttempt((n) => n + 1) };
}
