import { useCallback, useEffect, useState } from 'react';
import { WorldcupApiError } from '../api/client';

export type ResultRead<T> =
  | { status: 'loading' | 'failed'; value?: undefined }
  | { status: 'ready'; value: T };
/** The day the result belonged to is over, or its rounds are not done. */
const isOver = (e: unknown) =>
  e instanceof WorldcupApiError &&
  (e.code === 'RESULT_NOT_FOUND' || e.code === 'RESULT_NOT_READY');
/**
 * Reads a result once. When the server no longer has it, `expire` leaves for
 * the match of today; it answers `false` when the day did not turn over.
 * A new `revision` reads again behind the value, which stays if that fails.
 */
export function useResult<T>(
  read: (signal: AbortSignal) => Promise<T>,
  expire: () => Promise<boolean>,
  revision?: string,
): [ResultRead<T>, retry: () => void] {
  const [result, setResult] = useState<ResultRead<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const value = await read(signal);
        if (!signal.aborted) setResult({ status: 'ready', value });
      } catch (e) {
        if (signal.aborted) return;
        const left = isOver(e) && (await expire());
        if (!left && !signal.aborted)
          setResult((now) =>
            now.status === 'ready' ? now : { status: 'failed' },
          );
      }
    })();
    return () => controller.abort();
  }, [read, expire, attempt, revision]);
  const retry = useCallback(() => {
    setResult({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);
  return [result, retry];
}
