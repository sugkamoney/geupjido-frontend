import { expect, it } from 'vitest';
import { firstVisitRecord, myRecordRecord } from '../api/test-data';
import { avatarLetter, monthDay, nextUpdateLabel, resultLabel } from './labels';

const label = (
  latestSixtyRoundResultDate: string | null,
  now: string,
  todayRemainingRounds = 48,
) =>
  resultLabel(
    { ...myRecordRecord, latestSixtyRoundResultDate, todayRemainingRounds },
    new Date(now),
  );

it('counts down to the first result', () => {
  expect(resultLabel(firstVisitRecord, new Date())).toBe('60판 후 열림');
  expect(label(null, '2026-12-26T03:00:00Z')).toBe('48판 후 열림');
});
it('opens the result of today without naming the day', () => {
  expect(label('2026-12-26', '2026-12-26T03:00:00Z', 0)).toBe('열기');
});
it.each([
  ['yesterday', '2026-12-25', '2026-12-26T03:00:00Z', '어제 결과 열기'],
  [
    // 00:10 in Korea is still the day before in UTC.
    'yesterday right after the Korean midnight',
    '2026-12-25',
    '2026-12-25T15:10:00Z',
    '어제 결과 열기',
  ],
  ['two days ago', '2026-12-22', '2026-12-24T03:00:00Z', '12월 22일 결과 열기'],
  [
    'yesterday across the year',
    '2026-12-31',
    '2027-01-01T03:00:00Z',
    '어제 결과 열기',
  ],
  ['last year', '2026-12-31', '2027-01-02T03:00:00Z', '12월 31일 결과 열기'],
  [
    // The server is past midnight already, the clock of the visitor is not.
    'a day that this clock still calls today',
    '2026-12-26',
    '2026-12-26T14:59:50Z',
    '어제 결과 열기',
  ],
])('names the day of a result from %s', (_name, date, now, text) => {
  expect(label(date, now)).toBe(text);
});
it('writes a day without zeros in front', () => {
  expect(monthDay('2026-01-05')).toBe('1월 5일');
});
it.each([
  ['2026-12-26T18:00:00Z', '오전 3시'],
  ['2026-12-26T15:00:00Z', '오전 12시'],
  ['2026-12-26T03:00:00Z', '오후 12시'],
  ['2026-12-26T09:00:00Z', '오후 6시'],
  ['2026-12-26T09:30:00Z', '오후 6시 30분'],
  [null, '–'],
])('shows the next update %s as %s in Korea', (at, text) => {
  expect(nextUpdateLabel(at)).toBe(text);
});
it.each([
  ['익명의 벚나무', '벚'],
  ['다정한 밤바다거북', '다'],
  [null, '익'],
])('takes the letter of %s', (name, letter) => {
  expect(avatarLetter(name)).toBe(letter);
});
