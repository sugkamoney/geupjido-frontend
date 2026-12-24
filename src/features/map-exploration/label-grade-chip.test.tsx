import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MapBasis } from '../map-basis/model';
import { LabelGradeChip } from './label-grade-chip';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const chip = (basis: MapBasis, value: string) => (
  <LabelGradeChip basis={basis} value={value} aria-label="급지" />
);
const shown = () => screen.getByLabelText('급지').textContent;
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it('counts from the old value to the new one in 0.45s when the basis changes', () => {
  const { rerender } = render(chip('initial', '5.0'));
  rerender(chip('vote', '1.0'));
  expect(shown()).toBe('5.0');
  advance(225);
  // Ease-out: well past the midpoint at half time.
  expect(Number(shown())).toBeGreaterThan(1);
  expect(Number(shown())).toBeLessThan(2);
  advance(250);
  expect(shown()).toBe('1.0');
});

it('turns around from the number on screen when the basis changes back', () => {
  const { rerender } = render(chip('initial', '5.0'));
  rerender(chip('vote', '1.0'));
  advance(100);
  const middle = shown();
  expect(middle).not.toBe('5.0');
  rerender(chip('initial', '5.0'));
  expect(shown()).toBe(middle);
  advance(500);
  expect(shown()).toBe('5.0');
});

it.each([
  ['5.0', '—'],
  ['—', '5.0'],
])('swaps %s and %s at once because a missing grade has no number', (a, b) => {
  const { rerender } = render(chip('initial', a));
  rerender(chip('vote', b));
  expect(shown()).toBe(b);
});

it('swaps at once when only the data changes', () => {
  const { rerender } = render(chip('vote', '5.0'));
  rerender(chip('vote', '1.0'));
  expect(shown()).toBe('1.0');
});

it('swaps at once with reduced motion', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
  }));
  const { rerender } = render(chip('initial', '5.0'));
  rerender(chip('vote', '1.0'));
  expect(shown()).toBe('1.0');
});
