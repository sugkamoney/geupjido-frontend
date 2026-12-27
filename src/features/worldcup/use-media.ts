import { useCallback, useSyncExternalStore } from 'react';
import {
  currentLayout,
  useLayout,
  type Layout,
} from '../../components/app-shell/layout';

export function useMedia(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
  );
}
export const useReducedMotion = () =>
  useMedia('(prefers-reduced-motion: reduce)');
/**
 * `screen` fills a phone above its tab bar and `window` floats over the map.
 * `legacy` is the compact play, left from 768 to 1100px until the tablet has
 * windows of its own (PR 7).
 */
export type Surface = 'screen' | 'window' | 'legacy';
/** Not the edge of the shell: the 1048 window also fits a wide tablet. */
const WINDOW = '(min-width: 1101px)';
const surfaceOf = (layout: Layout, fits: boolean): Surface =>
  layout === 'mobile'
    ? 'screen'
    : layout === 'desktop' || fits
      ? 'window'
      : 'legacy';
export const useWorldcupSurface = () =>
  surfaceOf(useLayout(), useMedia(WINDOW));
export const currentWorldcupSurface = () =>
  surfaceOf(currentLayout(), window.matchMedia?.(WINDOW).matches ?? false);
/** Whether the window fits, and with it those of my record. */
export const useWorldcupWindow = () => useWorldcupSurface() === 'window';
