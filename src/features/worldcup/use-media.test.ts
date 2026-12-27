import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import {
  currentWorldcupSurface,
  hasWorldcupWindow,
  useWorldcupSurface,
  useWorldcupWindow,
} from './use-media';

afterEach(() => vi.unstubAllGlobals());

it('has the window only in the desktop layout', () => {
  const view = stubViewport(1101, 800);
  const { result } = renderHook(useWorldcupWindow);
  expect([result.current, hasWorldcupWindow()]).toEqual([true, true]);
  view.resize(1100, 800);
  expect([result.current, hasWorldcupWindow()]).toEqual([false, false]);
  // Wide enough, but as low as a phone on its side.
  view.resize(1200, 450);
  expect([result.current, hasWorldcupWindow()]).toEqual([false, false]);
});
it('plays on a screen, in a window, or as before between the two', () => {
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
  view.resize(768, 1024);
  expectBoth('legacy');
  view.resize(1101, 800);
  expectBoth('window');
});
