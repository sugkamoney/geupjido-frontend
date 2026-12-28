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
const surfaceOf = (layout: Layout): Surface =>
  layout === 'mobile' ? 'screen' : 'window';
export const useWorldcupSurface = () => surfaceOf(useLayout());
export const currentWorldcupSurface = () => surfaceOf(currentLayout());
