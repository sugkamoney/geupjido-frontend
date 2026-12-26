import type { MyRecord } from '../api/contracts';
import { koreanDate } from '../use-live-worldcup';

/** `2026-12-22` as `12월 22일`. */
export function monthDay(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}
const DAY = 24 * 60 * 60 * 1000;
/** Under the sixty-round tile. */
export function resultLabel(record: MyRecord, now: Date): string {
  const date = record.latestSixtyRoundResultDate;
  if (date === null) return `${record.todayRemainingRounds}판 후 열림`;
  if (record.todayRemainingRounds === 0) return '열기';
  // Rounds are left, so the result is from before today, even when the clock
  // of the visitor is behind the server and still calls that day today.
  const yesterday = koreanDate(new Date(now.getTime() - DAY));
  return date >= yesterday ? '어제 결과 열기' : `${monthDay(date)} 결과 열기`;
}
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});
/** Only the time in Korea, as in the design; minutes only off the hour. */
export function nextUpdateLabel(nextScheduledAt: string | null): string {
  if (nextScheduledAt === null) return '–';
  const parts = clock.formatToParts(new Date(nextScheduledAt));
  const part = (name: 'hour' | 'minute') =>
    Number(parts.find(({ type }) => type === name)!.value);
  const [hour, minute] = [part('hour'), part('minute')];
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${
    minute ? ` ${minute}분` : ''
  }`;
}
/** Every name starts with `익명의`, so the letter comes from what follows. */
export const avatarLetter = (name: string | null) =>
  name === null ? '익' : [...name.replace(/^익명의 /, '')][0]!;
