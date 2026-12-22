const seoul = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DAY_MS = 86_400_000;

function seoulTime(time: number) {
  const parts = Object.fromEntries(
    seoul.formatToParts(time).map(({ type, value }) => [type, Number(value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute', number>;
  return { ...parts, date: Date.UTC(parts.year, parts.month - 1, parts.day) };
}

/** "12월 27일". */
export function formatReleaseDay(iso: string): string {
  const { month, day } = seoulTime(Date.parse(iso));
  return `${month}월 ${day}일`;
}

/**
 * "12월 27일 (일) 오후 9시". Built by hand because `Intl` prints the Korean day
 * period as "PM" or "오후" depending on the runtime's locale data.
 */
export function formatRelease(iso: string): string {
  const { date, hour, minute } = seoulTime(Date.parse(iso));
  const weekday = '일월화수목금토'[new Date(date).getUTCDay()];
  const clock = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시`;
  return `${formatReleaseDay(iso)} (${weekday}) ${clock}${minute ? ` ${minute}분` : ''}`;
}

/** Korean calendar days left, or null once the time has passed. */
export function daysUntil(iso: string, now: number): string | null {
  const release = Date.parse(iso);
  if (release < now) return null;
  const days = (seoulTime(release).date - seoulTime(now).date) / DAY_MS;
  return days === 0 ? '오늘' : `${days}일 뒤`;
}
