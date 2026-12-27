import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { currentLayout } from '../../components/app-shell/layout';
import { stubViewport } from '../../test/viewport';
import {
  currentWorldcupSurface,
  useWorldcupSurface,
  useWorldcupWindow,
} from './use-media';

afterEach(() => vi.unstubAllGlobals());

/** Until the tablet has windows of its own (PR 7). */
it('keeps the window from 1101px, in the shell of a tablet too', () => {
  const view = stubViewport(1101, 800);
  const { result } = renderHook(useWorldcupWindow);
  expect([result.current, currentLayout()]).toEqual([true, 'tablet']);
  view.resize(1279, 800);
  expect([result.current, currentLayout()]).toEqual([true, 'tablet']);
  view.resize(1280, 800);
  expect([result.current, currentLayout()]).toEqual([true, 'desktop']);
  view.resize(1100, 800);
  expect(result.current).toBe(false);
  // Wide enough, but as low as a phone on its side.
  view.resize(1200, 450);
  expect(result.current).toBe(false);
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
  view.resize(1100, 800);
  expectBoth('legacy');
  view.resize(1101, 800);
  expectBoth('window');
  view.resize(1279, 800);
  expectBoth('window');
  view.resize(1200, 450);
  expectBoth('screen');
});
