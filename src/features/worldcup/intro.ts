/** The window from 1101px has its own explanation, so each is shown once. */
const KEYS = {
  v1: 'geupjido.worldcup.intro.v1',
  v2: 'geupjido.worldcup.intro.v2',
};
/** `v1` up to 1100px, `v2` in the desktop window. */
export type IntroVersion = keyof typeof KEYS;
/** Stands in for localStorage when the browser blocks it. */
const page = new Set<IntroVersion>();
export function hasSeenIntroduction(version: IntroVersion) {
  if (page.has(version)) return true;
  try {
    return window.localStorage.getItem(KEYS[version]) === '1';
  } catch {
    return false;
  }
}
/** Call on display, so closing without starting counts as well. */
export function markIntroduction(version: IntroVersion) {
  try {
    window.localStorage.setItem(KEYS[version], '1');
    if (hasSeenIntroduction(version)) return;
  } catch {
    /* Page memory remains available when storage is blocked. */
  }
  page.add(version);
}
