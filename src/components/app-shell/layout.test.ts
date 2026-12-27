import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import {
  currentLayout,
  useLayout,
  useLayoutChange,
  useNarrowDesktop,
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
    [1100, 800, 'tablet'],
    [1101, 800, 'desktop'],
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
    view.resize(1200, 800);
    expect(calls).toEqual([]);
    view.resize(390, 844);
    expect(calls).toEqual(['desktop>mobile', 'draw mobile']);
  });

  it('is a narrow desktop up to 1919px', () => {
    const view = stubViewport(1920, 1080);
    const { result } = renderHook(useNarrowDesktop);
    expect(result.current).toBe(false);
    view.resize(1919, 1080);
    expect(result.current).toBe(true);
    view.resize(1101, 800);
    expect(result.current).toBe(true);
    view.resize(1100, 800);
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
