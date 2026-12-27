import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { hasWorldcupWindow, useWorldcupWindow } from './use-media';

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
