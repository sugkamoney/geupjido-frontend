import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDelayedFlag } from './use-delayed-flag';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('stays false for a short load and turns true for a slow one', () => {
  const { result, rerender } = renderHook(({ on }) => useDelayedFlag(on, 400), {
    initialProps: { on: true },
  });
  expect(result.current).toBe(false);
  act(() => vi.advanceTimersByTime(399));
  expect(result.current).toBe(false);
  act(() => vi.advanceTimersByTime(1));
  expect(result.current).toBe(true);
  rerender({ on: false });
  expect(result.current).toBe(false);
});

it('restarts the wait when a load ends and a new one begins', () => {
  const { result, rerender } = renderHook(({ on }) => useDelayedFlag(on, 400), {
    initialProps: { on: true },
  });
  act(() => vi.advanceTimersByTime(300));
  rerender({ on: false });
  rerender({ on: true });
  act(() => vi.advanceTimersByTime(300));
  expect(result.current).toBe(false);
  act(() => vi.advanceTimersByTime(100));
  expect(result.current).toBe(true);
});
