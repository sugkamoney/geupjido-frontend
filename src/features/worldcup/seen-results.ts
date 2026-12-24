type Result = 'thirty' | 'sixty';
const key = (end: Result) => `geupjido.worldcup.seen.v1.${end}`;
/** Stands in for localStorage when the browser blocks it. */
const page = new Map<Result, string>();
/** `date` is the Korean date the server counts today's rounds by. */
export function hasSeen(end: Result, date: string) {
  if (page.get(end) === date) return true;
  try {
    return window.localStorage.getItem(key(end)) === date;
  } catch {
    return false;
  }
}
export function markSeen(end: Result, date: string) {
  page.set(end, date);
  try {
    window.localStorage.setItem(key(end), date);
  } catch {
    /* Page memory remains available when storage is blocked. */
  }
}
