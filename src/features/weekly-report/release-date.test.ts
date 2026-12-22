import { expect, it } from 'vitest';
import { daysUntil, formatRelease } from './release-date';

it('formats the release time in Korean time and adds minutes only when needed', () => {
  expect(formatRelease('2026-12-27T12:00:00Z')).toBe('12월 27일 (일) 오후 9시');
  expect(formatRelease('2026-12-27T12:30:00Z')).toBe(
    '12월 27일 (일) 오후 9시 30분',
  );
});

it.each([
  ['2026-12-22T12:00:00Z', '5일 뒤'],
  // 23:59 and 00:00 in Korea fall on different calendar days.
  ['2026-12-25T14:59:00Z', '2일 뒤'],
  ['2026-12-25T15:00:00Z', '1일 뒤'],
  ['2026-12-27T00:00:00Z', '오늘'],
  ['2026-12-27T12:00:01Z', null],
])('counts Korean calendar days from %s', (now, expected) => {
  expect(daysUntil('2026-12-27T12:00:00Z', Date.parse(now))).toBe(expected);
});
