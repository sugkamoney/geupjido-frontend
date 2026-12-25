/** The window from 1101px has its own explanation, so each is shown once. */
const KEYS = {
  v1: 'geupjido.worldcup.intro.v1',
  v2: 'geupjido.worldcup.intro.v2',
};
/** `v1` up to 1100px, `v2` in the desktop window. */
export type IntroVersion = keyof typeof KEYS;
const shownInPage = new Set<IntroVersion>();
/** Mark on display, including closing the explanation without starting. */
export function claimIntroduction(
  version: IntroVersion,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = null,
) {
  if (shownInPage.has(version)) return false;
  shownInPage.add(version);
  try {
    const target = storage ?? window.localStorage;
    if (target.getItem(KEYS[version]) === '1') return false;
    target.setItem(KEYS[version], '1');
  } catch {
    /* Page memory remains available when storage is blocked. */
  }
  return true;
}
