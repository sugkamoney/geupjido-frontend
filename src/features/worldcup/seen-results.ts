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
export type SeenResults = {
  has: (end: Result, date: string) => boolean;
  mark: (end: Result, date: string) => void;
};
/** What this browser has seen on the real map. */
export const browserSeen: SeenResults = { has: hasSeen, mark: markSeen };
/**
 * For the example routes: every load starts over with `opened` as already seen
 * on any day, and nothing touches the record of the real map.
 */
export function createPageSeen(...opened: Result[]): SeenResults {
  const marked = new Map<Result, Set<string>>();
  return {
    has: (end, date) => opened.includes(end) || !!marked.get(end)?.has(date),
    mark: (end, date) =>
      void marked.set(end, new Set(marked.get(end)).add(date)),
  };
}
