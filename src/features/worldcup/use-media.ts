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
/** Whether the desktop window fits; other layouts keep the compact play. */
export const useWorldcupWindow = () => useLayout() === 'desktop';
export const hasWorldcupWindow = () => currentLayout() === 'desktop';
/**
 * `screen` fills a phone above its tab bar and `window` floats over the map.
 * `legacy` is the compact play, left from 768 to 1100px until the tablet.
 */
export type Surface = 'screen' | 'window' | 'legacy';
const SURFACE: Record<Layout, Surface> = {
  mobile: 'screen',
  tablet: 'legacy',
  desktop: 'window',
};
export const useWorldcupSurface = () => SURFACE[useLayout()];
export const currentWorldcupSurface = () => SURFACE[currentLayout()];
