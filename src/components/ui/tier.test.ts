import { describe, expect, it } from 'vitest';
import { formatTier, tierGrade, truncateTier } from './tier';

describe('tier display', () => {
  it('drops the second decimal instead of rounding', () => {
    expect(formatTier(1.97)).toBe('1.9');
    expect(formatTier(2.05)).toBe('2.0');
    expect(formatTier(3)).toBe('3.0');
    expect(formatTier(5.99)).toBe('5.9');
  });

  it('keeps exact one-decimal values despite float error', () => {
    for (const value of [1.1, 1.2, 2.3, 2.9, 4.1, 4.6, 5.7, 0.7])
      expect(formatTier(value)).toBe(value.toFixed(1));
  });

  it('truncates to the same number used for comparison', () => {
    expect(truncateTier(1.97)).toBe(1.9);
    expect(truncateTier(0.15)).toBe(0.1);
  });

  it('picks the color band from the displayed value', () => {
    expect(tierGrade(1.97)).toBe(1);
    expect(tierGrade(2.0)).toBe(2);
    expect(tierGrade(5.99)).toBe(5);
    expect(tierGrade(0.5)).toBeUndefined();
    expect(tierGrade(6)).toBeUndefined();
    expect(tierGrade(null)).toBeUndefined();
  });
});
