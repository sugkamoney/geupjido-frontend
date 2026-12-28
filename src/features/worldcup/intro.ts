/** `v1` was the explanation of an earlier screen, which said something else. */
const KEY = 'geupjido.worldcup.intro.v2';
/** Stands in for localStorage when the browser blocks it. */
let seenOnPage = false;
export function hasSeenIntroduction() {
  if (seenOnPage) return true;
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
/** Call on display, so closing without starting counts as well. */
export function markIntroduction() {
  try {
    window.localStorage.setItem(KEY, '1');
    if (hasSeenIntroduction()) return;
  } catch {
    /* Page memory remains available when storage is blocked. */
  }
  seenOnPage = true;
}
