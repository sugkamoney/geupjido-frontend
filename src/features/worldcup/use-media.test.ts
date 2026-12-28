import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { currentWorldcupSurface, useWorldcupSurface } from './use-media';

afterEach(() => vi.unstubAllGlobals());

it('plays on the screen of a phone and in a window on all the others', () => {
  const view = stubViewport(390, 844);
  const { result } = renderHook(useWorldcupSurface);
  const expectBoth = (surface: string) =>
    expect([result.current, currentWorldcupSurface()]).toEqual([
      surface,
      surface,
    ]);
  expectBoth('screen');
  view.resize(863, 360);
  expectBoth('screen');
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
    [1279, 800],
    [1280, 800],
  ] as const) {
    view.resize(width, height);
    expectBoth('window');
  }
  // Wide enough, but as low as a phone on its side.
  view.resize(1200, 450);
  expectBoth('screen');
});
