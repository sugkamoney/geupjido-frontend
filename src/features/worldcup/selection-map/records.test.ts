import { expect, it } from 'vitest';
import { recordDay } from './records';

// Korean midnight is 15:00 UTC.
it.each([
  ['2026-12-25T15:00:00Z', '2026-12-26T14:59:59Z', '오늘'],
  ['2026-12-25T14:59:59Z', '2026-12-25T15:00:00Z', '어제'],
  ['2026-12-24T15:00:00Z', '2026-12-26T14:59:59Z', '어제'],
  ['2026-12-24T14:59:59Z', '2026-12-26T14:59:59Z', '12월 24일'],
  ['2026-12-08T15:00:00Z', '2026-12-26T00:00:00Z', '12월 9일'],
])('writes the Korean day of %s seen at %s as %s', (at, now, day) => {
  expect(recordDay(at, new Date(now))).toBe(day);
});
it('crosses the year', () => {
  expect(
    recordDay('2026-12-31T14:59:59Z', new Date('2026-12-31T15:00:00Z')),
  ).toBe('어제');
  expect(
    recordDay('2026-12-31T14:59:59Z', new Date('2027-01-01T15:00:00Z')),
  ).toBe('12월 31일');
});
