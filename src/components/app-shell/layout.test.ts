import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import {
  currentLayout,
  useLayout,
  useLayoutChange,
  usePortraitTablet,
  useStatusChip,
} from './layout';

afterEach(() => vi.unstubAllGlobals());

describe('the layout of a window', () => {
  it.each([
    [390, 844, 'mobile'],
    [767, 900, 'mobile'],
    // Phones on their side.
    [863, 360, 'mobile'],
    [1040, 480, 'mobile'],
    [768, 1024, 'tablet'],
    [1024, 640, 'tablet'],
    [1101, 800, 'tablet'],
    [1279, 800, 'tablet'],
    [1280, 800, 'desktop'],
    [1280, 480, 'desktop'],
  ] as const)('%i×%i is %s', (width, height, layout) => {
    stubViewport(width, height);
    expect(currentLayout()).toBe(layout);
  });

  it('is the desktop one where the browser cannot tell', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(currentLayout()).toBe('desktop');
  });

  it('is on <html>, where the styles read it, and follows the window', () => {
    const view = stubViewport(1280, 800);
    const { result } = renderHook(useLayout);
    expect(result.current).toBe('desktop');
    expect(document.documentElement.dataset.layout).toBe('desktop');
    view.resize(1024, 768);
    expect(result.current).toBe('tablet');
    expect(document.documentElement.dataset.layout).toBe('tablet');
    view.resize(390, 844);
    expect(result.current).toBe('mobile');
    expect(document.documentElement.dataset.layout).toBe('mobile');
  });

  it('tells a change once, before the screen is drawn again', () => {
    const view = stubViewport(1280, 800);
    const calls: string[] = [];
    renderHook(() => {
      useLayoutChange((next, previous) => calls.push(`${previous}>${next}`));
      calls.push(`draw ${useLayout()}`);
    });
    calls.length = 0;
    view.resize(1300, 800);
    expect(calls).toEqual([]);
    view.resize(390, 844);
    expect(calls).toEqual(['desktop>mobile', 'draw mobile']);
  });

  it('has the status chip from a tablet up to 1919px', () => {
    const view = stubViewport(1920, 1080);
    const { result } = renderHook(useStatusChip);
    expect(result.current).toBe(false);
    for (const width of [1919, 1280, 1279, 768]) {
      view.resize(width, 1024);
      expect(result.current, `${width}`).toBe(true);
    }
    // A phone has a chip of its own, above the tab bar.
    view.resize(767, 1024);
    expect(result.current).toBe(false);
  });

  it('stands a tablet upright from 768 to 1023px', () => {
    const view = stubViewport(768, 1024);
    const { result } = renderHook(usePortraitTablet);
    expect(result.current).toBe(true);
    view.resize(1023, 1024);
    expect(result.current).toBe(true);
    view.resize(1024, 768);
    expect(result.current).toBe(false);
    // A phone on its side.
    view.resize(863, 360);
    expect(result.current).toBe(false);
  });

  it('stops listening when nothing reads it', () => {
    const removed: string[] = [];
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener: (type: string) => removed.push(type),
    }));
    const { unmount } = renderHook(useLayout);
    act(() => unmount());
    expect(removed.length).toBeGreaterThan(0);
  });
});

describe('the keyboard of a tablet', () => {
  const field = () => {
    const input = document.body.appendChild(document.createElement('input'));
    input.focus();
    return input;
  };
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });
  const start = () => {
    vi.useFakeTimers();
    const view = stubViewport(1024, 768);
    const { result } = renderHook(useLayout);
    return { view, result };
  };

  it('keeps the tablet layout while it takes the height', () => {
    const { view, result } = start();
    const input = field();
    view.resize(1024, 420);
    expect(result.current).toBe('tablet');
    expect(document.documentElement.dataset.layout).toBe('tablet');
    // It grows for its suggestions, and still is the same keyboard.
    view.resize(1024, 380);
    expect(result.current).toBe('tablet');
    act(() => {
      input.blur();
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe('mobile');
    expect(document.documentElement.dataset.layout).toBe('mobile');
  });

  it('does not flash the mobile layout while it closes', () => {
    const { view, result } = start();
    const seen: string[] = [];
    renderHook(() => useLayoutChange((next) => seen.push(next)));
    const input = field();
    view.resize(1024, 420);
    // The focus leaves first, and the height comes back a moment later.
    act(() => {
      input.blur();
      vi.advanceTimersByTime(200);
    });
    view.resize(1024, 768);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe('tablet');
    expect(seen).toEqual([]);
  });

  it('follows a new width at once', () => {
    const { view, result } = start();
    field();
    view.resize(1024, 420);
    view.resize(700, 420);
    expect(result.current).toBe('mobile');
  });

  it('knows the size from before the keyboard, not from the first screen', () => {
    const { view, result } = start();
    view.resize(944, 656);
    field();
    view.resize(944, 420);
    expect(result.current).toBe('tablet');
  });

  it('is not held by a control that opens no keyboard', () => {
    const { view, result } = start();
    field().type = 'checkbox';
    view.resize(1024, 420);
    expect(result.current).toBe('mobile');
  });
});

describe('the styles', () => {
  const files = import.meta.glob<string>('/src/**/*.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  // The old worldcup screen keeps its own rules until it is deleted (PR 7).
  it.each(Object.keys(files).filter((name) => !name.endsWith('/worldcup.css')))(
    '%s picks a layout by <html data-layout>, not by a width',
    (name) => {
      const queries = files[name]!.match(/@media[^{]*/g) ?? [];
      expect(
        queries.filter((query) => /\b(767|768|1100|1101)px/.test(query)),
      ).toEqual([]);
    },
  );
});
