import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MyRecord } from '../api/contracts';
import { firstVisitRecord, myRecordRecord } from '../api/test-data';
import { createFixtureWorldcupApi } from '../fixture-api';
import { RecordPanel } from './record-panel';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-12-26T03:00:00Z');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const pass = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
async function open(
  answer: () => Promise<MyRecord>,
  { map = false }: { map?: boolean } = {},
) {
  const myRecord = vi.fn(answer);
  const api = { ...createFixtureWorldcupApi(), myRecord };
  const on = {
    onClose: vi.fn(),
    onContinue: vi.fn(),
    onResult: vi.fn(),
    onMap: vi.fn(),
  };
  const { onMap, ...rest } = on;
  const panel = (revision: number) => (
    <RecordPanel
      api={api}
      revision={revision}
      {...rest}
      {...(map ? { onMap } : {})}
    />
  );
  const { rerender } = render(panel(0));
  await pass();
  return { ...on, myRecord, revise: () => rerender(panel(1)) };
}
const past: MyRecord = {
  ...myRecordRecord,
  totalCompletedRounds: 72,
  todayCompletedRounds: 12,
  todayRemainingRounds: 48,
  nextScheduledAt: '2026-12-26T18:00:00Z',
};
/** The value beside its name in the summary. */
const stat = (name: string) =>
  screen.getByText(name, { selector: 'dt' }).nextElementSibling;
const result = () => screen.getByRole('button', { name: /^60판 결과/ });
const go = (name = '비교 계속하기') => screen.getByRole('button', { name });

it('has no close button where it is the screen of a tab', async () => {
  render(
    <RecordPanel
      api={{ ...createFixtureWorldcupApi(), myRecord: async () => past }}
      revision={0}
      onContinue={vi.fn()}
      onResult={vi.fn()}
    />,
  );
  await pass();
  expect(go()).toBeVisible();
  expect(screen.queryByRole('button', { name: '내 기록 닫기' })).toBeNull();
});
it('shows who the visitor is and how far the day is', async () => {
  const { onResult, onContinue, onClose } = await open(async () => past);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
    '익명의 벚나무',
  );
  expect(screen.getByText('#0234, 익명 참여 중')).toBeVisible();
  expect(screen.getByText('벚')).toBeVisible();
  expect(stat('누적 비교')).toHaveTextContent('72판');
  expect(stat('오늘 남은 판')).toHaveTextContent('48판');
  expect(stat('다음 반영')).toHaveTextContent('오전 3시');
  expect(screen.getByRole('heading', { name: '최근 월드컵' })).toBeVisible();
  expect(screen.getByText('12 / 60판')).toBeVisible();
  expect(document.querySelector('.record-bar > b')).toHaveStyle({
    width: '20%',
  });
  expect(result()).toHaveTextContent('어제 결과 열기');
  expect(
    screen.getByText(
      '이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요.',
    ),
  ).toBeVisible();
  expect(document.body).not.toHaveTextContent('리포트');
  fireEvent.click(result());
  expect(onResult).toHaveBeenCalledExactlyOnceWith(result());
  fireEvent.click(go());
  expect(onContinue).toHaveBeenCalledExactlyOnceWith(go());
  fireEvent.click(screen.getByRole('button', { name: '내 기록 닫기' }));
  expect(onClose).toHaveBeenCalledOnce();
});
it('welcomes a first visitor, who can start but has no result', async () => {
  const { onResult, onContinue } = await open(async () => firstVisitRecord);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
    '익명 방문자',
  );
  expect(screen.getByText('월드컵을 시작하면 이름이 생겨요')).toBeVisible();
  expect(screen.getByText('익')).toBeVisible();
  expect(stat('누적 비교')).toHaveTextContent('0판');
  expect(stat('다음 반영')).toHaveTextContent('오전 12시');
  expect(screen.getByText('0 / 60판')).toBeVisible();
  expect(result()).toHaveTextContent('60판 후 열림');
  expect(result()).toHaveAttribute('aria-disabled', 'true');
  expect(result().querySelector('img')?.src).toContain('record-locked.svg');
  fireEvent.click(result());
  expect(onResult).not.toHaveBeenCalled();
  fireEvent.click(go());
  expect(onContinue).toHaveBeenCalledOnce();
});
it('keeps the result open but stops the play after sixty rounds', async () => {
  const { onContinue } = await open(async () => ({
    ...past,
    totalCompletedRounds: 60,
    todayCompletedRounds: 60,
    todayRemainingRounds: 0,
    latestSixtyRoundResultDate: '2026-12-26',
  }));
  expect(result()).toHaveTextContent(/열기$/);
  expect(result()).not.toHaveTextContent('어제');
  expect(result().querySelector('img')?.src).toContain('record-open.svg');
  const done = go('내일 다시 할 수 있어요');
  expect(done).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(done);
  expect(onContinue).not.toHaveBeenCalled();
});
it('offers the selection map only when there is one to open', async () => {
  await open(async () => past);
  expect(screen.queryByRole('button', { name: /내 선택 지도/ })).toBeNull();
  cleanup();
  // Open from the first round on, so also before it.
  const { onMap } = await open(async () => firstVisitRecord, { map: true });
  const map = screen.getByRole('button', { name: '내 선택 지도 열기' });
  fireEvent.click(map);
  expect(onMap).toHaveBeenCalledExactlyOnceWith(map);
});
it('turns with the day within a minute and keeps the old values meanwhile', async () => {
  let record: MyRecord = { ...past, latestSixtyRoundResultDate: null };
  const { myRecord } = await open(async () => record);
  expect(result()).toHaveTextContent('48판 후 열림');
  record = { ...past, todayCompletedRounds: 0, todayRemainingRounds: 60 };
  await pass(30_000);
  expect(myRecord).toHaveBeenCalledTimes(1);
  await pass(30_000);
  expect(myRecord).toHaveBeenCalledTimes(2);
  expect(screen.getByText('0 / 60판')).toBeVisible();
  // Coming back to the window reads at once.
  let answer: (value: MyRecord) => void = () => {};
  myRecord.mockImplementation(
    () => new Promise((resolve) => (answer = resolve)),
  );
  await act(async () => void window.dispatchEvent(new Event('focus')));
  expect(screen.getByText('0 / 60판')).toBeVisible();
  await act(async () => answer(past));
  expect(screen.getByText('12 / 60판')).toBeVisible();
});
it('keeps the last values when a later read fails', async () => {
  const { myRecord } = await open(async () => past);
  myRecord.mockRejectedValue(new Error('offline'));
  await pass(60_000);
  expect(screen.getByText('12 / 60판')).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
});
it('reads again after a worldcup', async () => {
  let record = past;
  const { revise } = await open(async () => record);
  record = { ...past, todayCompletedRounds: 13, todayRemainingRounds: 47 };
  revise();
  await pass();
  expect(screen.getByText('13 / 60판')).toBeVisible();
});
it('offers another try and the worldcup when the first read fails', async () => {
  const { myRecord, onContinue } = await open(() =>
    Promise.reject(new Error('offline')),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    '내 기록을 불러오지 못했어요.',
  );
  expect(screen.queryByText(/누적 비교/)).toBeNull();
  fireEvent.click(go());
  expect(onContinue).toHaveBeenCalledOnce();
  myRecord.mockResolvedValue(past);
  const retry = screen.getByRole('button', { name: '다시 시도' });
  retry.focus();
  fireEvent.click(retry);
  // The pressed button is gone; Escape must still reach the panel.
  expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
  await pass();
  expect(screen.getByText('12 / 60판')).toBeVisible();
});
it('says that it is loading only when that takes a while', async () => {
  await open(() => new Promise(() => {}));
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await pass(1000);
  expect(screen.getByRole('status')).toHaveTextContent(
    '내 기록을 불러오고 있어요.',
  );
});
