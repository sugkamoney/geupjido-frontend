import { useCallback, useSyncExternalStore } from 'react';
import { currentLayout, useLayout } from '../../components/app-shell/layout';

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
