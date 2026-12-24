import { useEffect, useEffectEvent, useState } from 'react';
import type { WeeklyReportList } from './contracts';

/** 디자인 12/24: 예정보다 30분 넘게 늦을 때만 지연을 알린다. */
const DELAY_GRACE_MS = 30 * 60_000;

/**
 * The server answers DELAYED as soon as the release time passes. Until the
 * grace period ends the panel treats that as still preparing. When it ends in
 * an open panel the list is read again first, so a report that came out in the
 * meantime is shown instead of a delay notice.
 */
export function useReleaseDelay(
  list: WeeklyReportList | undefined,
  readAt: number,
  refetch: () => Promise<unknown>,
): boolean {
  const [now, setNow] = useState(() => Date.now());
  const graceEnd = list && Date.parse(list.expectedReleaseAt) + DELAY_GRACE_MS;
  const check = useEffectEvent(async () => {
    await refetch();
    setNow(Date.now());
  });
  useEffect(() => {
    if (graceEnd === undefined) return;
    const wait = graceEnd - Date.now();
    if (wait < 0) return;
    const timer = setTimeout(() => void check(), wait + 1);
    return () => clearTimeout(timer);
  }, [graceEnd]);
  return (
    list?.state === 'DELAYED' &&
    graceEnd !== undefined &&
    Math.max(now, readAt) > graceEnd
  );
}
