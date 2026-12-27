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

function layoutOfWindow(): Layout {
  if (!window.matchMedia || (!matches(MOBILE) && matches(DESKTOP)))
    return 'desktop';
  return matches(MOBILE) ? 'mobile' : 'tablet';
}

/** Inputs that open no keyboard. */
const PRESSED = /^(button|checkbox|color|file|image|radio|range|reset|submit)$/;
function isTyping() {
  const node = document.activeElement;
  return node instanceof HTMLInputElement
    ? !PRESSED.test(node.type)
    : node instanceof HTMLTextAreaElement ||
        (node instanceof HTMLElement && node.isContentEditable);
}

/** The layout in use, and the window that it was chosen for. */
let used: { layout: Layout; width: number; height: number } | undefined;
/** The keyboard of a tablet has made the window as low as a phone. */
let held = false;
/** The focus leaves before the keyboard gives the height back. */
const KEYBOARD_CLOSES_MS = 300;

/**
 * Most browsers keep the window as it is under a keyboard (`index.html` asks
 * for that); in the others only the height shrinks while a field is edited.
 */
export function currentLayout(): Layout {
  const { innerWidth: width, innerHeight: height } = window;
  const layout = layoutOfWindow();
  held =
    !!used &&
    used.layout !== layout &&
    used.width === width &&
    used.height > height &&
    (held || isTyping());
  if (used && held) return used.layout;
  used = { layout, width, height };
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
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    if (!held) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (isTyping()) return;
      held = false;
      notify();
    }, KEYBOARD_CLOSES_MS);
  };
  for (const query of queries) query?.addEventListener('change', notify);
  // Also between the layouts: the keyboard is told apart by the last size.
  window.addEventListener('resize', notify);
  document.addEventListener('focusout', release);
  return () => {
    clearTimeout(timer);
    for (const query of queries) query?.removeEventListener('change', notify);
    window.removeEventListener('resize', notify);
    document.removeEventListener('focusout', release);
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
