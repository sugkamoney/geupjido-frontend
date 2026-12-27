import { useCallback, useEffect, useState } from 'react';
import type { WorldcupApi } from './api/client';
import type { SixtyResult, ThirtyResult } from './api/contracts';

export type TrackResults = { thirty?: ThirtyResult; sixty?: SixtyResult };

/** One quiet read for each day: without a value the track stays grey. */
function useOnce<T>(
  read: (signal: AbortSignal) => Promise<T>,
  wanted: boolean,
  day: number,
) {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const { signal } = controller;
    read(signal).then(
      (result) => {
        if (!signal.aborted) setValue(result);
      },
      () => {},
    );
    return () => {
      controller.abort();
      setValue(undefined);
    };
  }, [read, wanted, day]);
  return wanted ? value : undefined;
}
/**
 * The results the track shows, read when the thirtieth and the sixtieth round
 * of the day are done. The play only knows `date` on its end screens.
 */
export function useTrackResults(
  api: WorldcupApi,
  done: number | undefined,
  date: string | undefined,
): TrackResults {
  const [day, setDay] = useState({ date, turns: 0 });
  if (date && date !== day.date)
    setDay({ date, turns: day.turns + (day.date ? 1 : 0) });
  const thirty = useOnce(
    useCallback((signal) => api.result30(signal), [api]),
    done !== undefined && done >= 30,
    day.turns,
  );
  const sixty = useOnce(
    useCallback((signal) => api.result60(signal), [api]),
    done !== undefined && done >= 60,
    day.turns,
  );
  return { ...(thirty && { thirty }), ...(sixty && { sixty }) };
}
