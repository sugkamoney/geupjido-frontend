import { useEffect, useRef, useState } from 'react';
import type { WorldcupApi } from './api/client';
/**
 * Read models own their cancellation and never display stale data for a new
 * scope. A refresh of the same scope (a new `refresh` token: a revision after
 * a pick, the minute clock, window focus) keeps the current data on screen
 * until the answer arrives, so the view does not blink back to its loading
 * text; a failed refresh keeps the last good data too.
 */
export function useRead<T>(
  load: ((signal: AbortSignal) => Promise<T>) | undefined,
  scope: string,
  refresh: string | number = '',
) {
  const key = `${scope}|${refresh}`;
  const [attempt, setAttempt] = useState(0),
    [state, setState] = useState<{
      scope: string;
      data?: T;
      failed?: boolean;
    }>({ scope: '' });
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    const load = latest.current;
    if (!load) return;
    const controller = new AbortController();
    let alive = true;
    const settled = () => alive && !controller.signal.aborted;
    load(controller.signal).then(
      (data) => {
        if (settled()) setState({ scope, data });
      },
      () => {
        if (settled())
          setState((previous) =>
            previous.scope === scope && previous.data !== undefined
              ? previous
              : { scope, failed: true },
          );
      },
    );
    return () => {
      alive = false;
      controller.abort();
    };
    // `key` covers scope and refresh; `scope` is read from the same render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return {
    ...(state.scope === scope ? state : {}),
    retry: () => {
      setState({ scope });
      setAttempt((a) => a + 1);
    },
  };
}
export function useReadClock() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const update = () => setTick((t) => t + 1);
    const timer = setInterval(update, 60000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  return tick;
}
export function useLiveTimeline(
  api: WorldcupApi | undefined,
  zoneId: string | undefined,
  revision: number,
) {
  const tick = useReadClock();
  const all = useRead(
    api ? (signal) => api.timeline(undefined, signal) : undefined,
    'all',
    `${revision}:${tick}`,
  );
  const scoped = useRead(
    api && zoneId ? (signal) => api.timeline(zoneId, signal) : undefined,
    `scope:${zoneId ?? 'all'}`,
    `${revision}:${tick}`,
  );
  const read = zoneId ? scoped : all;
  return {
    all,
    read,
    zoneId,
    visible: !all.data || all.data.items.length >= 5,
  };
}
