import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react';

/**
 * The one place that decides which layout a window gets. Styles follow the
 * same value on `<html data-layout>`; a `@media` width only sizes things
 * inside one layout.
 */
export type Layout = 'mobile' | 'tablet' | 'desktop';

/** Phones, also on their side: those are 293–480 tall, tablets 640 and up. */
export const MOBILE =
  '(max-width: 767px), (max-width: 1279px) and (max-height: 500px)';
/** 1280 once the tablet layout is complete. */
export const DESKTOP_MIN = 1101;
const DESKTOP = `(min-width: ${DESKTOP_MIN}px)`;
/** Figma 1209:8504, the 1440 and 1280 designs; the 1920 one starts at 1920. */
const NARROW_DESKTOP = `${DESKTOP} and (max-width: 1919px)`;

const matches = (query: string) => window.matchMedia?.(query).matches ?? false;

export function currentLayout(): Layout {
  const layout = !window.matchMedia
    ? 'desktop'
    : matches(MOBILE)
      ? 'mobile'
      : matches(DESKTOP)
        ? 'desktop'
        : 'tablet';
  // Written on every read, so the styles never disagree with the components.
  const root = document.documentElement;
  if (root.dataset.layout !== layout) root.dataset.layout = layout;
  return layout;
}

export const isNarrowDesktop = () =>
  currentLayout() === 'desktop' && matches(NARROW_DESKTOP);

const listeners = new Set<() => void>();
let stop: (() => void) | undefined;

/** One browser listener for all, so everyone hears a change before a redraw. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  stop ??= listen();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    stop?.();
    stop = undefined;
  };
}

function listen() {
  const notify = () => {
    currentLayout();
    for (const listener of [...listeners]) listener();
  };
  const queries = [MOBILE, DESKTOP, NARROW_DESKTOP].map((query) =>
    window.matchMedia?.(query),
  );
  for (const query of queries) query?.addEventListener('change', notify);
  return () => {
    for (const query of queries) query?.removeEventListener('change', notify);
  };
}

export const useLayout = () => useSyncExternalStore(subscribe, currentLayout);

export const useNarrowDesktop = () =>
  useSyncExternalStore(subscribe, isNarrowDesktop);

/** Runs on a change while the previous layout's elements are still there. */
export function useLayoutChange(
  onChange: (next: Layout, previous: Layout) => void,
) {
  const last = useRef<Layout>(undefined);
  const notify = useEffectEvent(onChange);
  useEffect(() => {
    last.current = currentLayout();
    return subscribe(() => {
      const previous = last.current!;
      const next = currentLayout();
      if (next === previous) return;
      last.current = next;
      notify(next, previous);
    });
  }, []);
}

// Before the first render, so nothing is drawn in another layout first.
currentLayout();
