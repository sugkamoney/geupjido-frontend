import { useCallback, useSyncExternalStore } from 'react';
import { useLayout } from '../../components/app-shell/layout';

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
/** `screen` fills a phone above its tab bar; `window` floats over the map. */
export type Surface = 'screen' | 'window';
export const useWorldcupSurface = (): Surface =>
  useLayout() === 'mobile' ? 'screen' : 'window';
