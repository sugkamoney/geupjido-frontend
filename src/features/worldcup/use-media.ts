import { useCallback, useSyncExternalStore } from 'react';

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
const WINDOW = '(min-width: 1101px)';
/** Whether the desktop window fits; narrower screens keep the compact play. */
export const useWorldcupWindow = () => useMedia(WINDOW);
export const hasWorldcupWindow = () =>
  window.matchMedia?.(WINDOW).matches ?? false;
