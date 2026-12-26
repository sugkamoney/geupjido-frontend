const DAY_MS = 86_400_000;
const korean = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
function dayOf(at: Date) {
  const parts = korean.formatToParts(at);
  const [year, month, day] = (['year', 'month', 'day'] as const).map((type) =>
    Number(parts.find((part) => part.type === type)!.value),
  ) as [number, number, number];
  return { month, day, index: Date.UTC(year, month - 1, day) / DAY_MS };
}
/** The Korean day of a round: `오늘`, `어제` or `12월 22일`. */
export function recordDay(selectedAt: string, now: Date) {
  const { month, day, index } = dayOf(new Date(selectedAt));
  const ago = dayOf(now).index - index;
  if (ago === 0) return '오늘';
  return ago === 1 ? '어제' : `${month}월 ${day}일`;
}
