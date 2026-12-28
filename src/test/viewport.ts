import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * A browser window of this size: `matchMedia` answers size queries, and
 * `resize` tells the listeners as a browser does. Undo with
 * `vi.unstubAllGlobals()`. It has a mouse, or with `touch` only fingers.
 */
export function stubViewport(width: number, height: number, touch = false) {
  const size = { width, height };
  const listeners = new Set<() => void>();
  const matches = (query: string) =>
    query.split(',').some((part) =>
      part.split(' and ').every((condition) => {
        if (condition.trim() === '(pointer: coarse)') return touch;
        const [, limit, side, value] =
          /\((min|max)-(width|height): (\d+)px\)/.exec(condition) ?? [];
        if (!limit) return false;
        const actual = size[side as 'width' | 'height'];
        return limit === 'min'
          ? actual >= Number(value)
          : actual <= Number(value);
      }),
    );
  const place = () => {
    vi.stubGlobal('innerWidth', size.width);
    vi.stubGlobal('innerHeight', size.height);
  };
  place();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matches(query);
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  }));
  return {
    resize(nextWidth: number, nextHeight: number) {
      size.width = nextWidth;
      size.height = nextHeight;
      place();
      act(() => {
        window.dispatchEvent(new Event('resize'));
        listeners.forEach((listener) => listener());
      });
    },
  };
}
