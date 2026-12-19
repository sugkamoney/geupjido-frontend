import { useEffect, useMemo, useState } from 'react';

/** How long a load may take before its loading text appears. */
export const LOADING_TEXT_DELAY_MS = 400;

/**
 * True only after `flag` has stayed true for `delay` ms. A fast load never
 * shows its loading text, so the screen does not flash text that is gone a
 * moment later; a slow load still says it is loading.
 */
export function useDelayedFlag(flag: boolean, delay = LOADING_TEXT_DELAY_MS) {
  // A new token per true-run; the timer marks only the run that started it.
  const run = useMemo(() => (flag ? {} : null), [flag]);
  const [elapsed, setElapsed] = useState<object | null>(null);
  useEffect(() => {
    if (!run) return;
    const timer = setTimeout(() => setElapsed(run), delay);
    return () => clearTimeout(timer);
  }, [run, delay]);
  return run !== null && elapsed === run;
}
