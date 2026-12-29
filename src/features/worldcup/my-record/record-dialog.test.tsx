import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WorldcupApiError } from '../api/client';
import type { SixtyResult } from '../api/contracts';
import { sixtyRecord } from '../api/test-data';
import { parseSixtyResult } from '../api/validation';
import { drawShareImage } from '../results/share-image';
import { createFixtureWorldcupSource } from '../source';
import { RecordDialog } from './record-dialog';

vi.mock('../results/share-image', () => ({ drawShareImage: vi.fn() }));
const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-12-24T03:00:00Z');
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  delete dialog.showModal;
  delete dialog.close;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const pass = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const untyped = {
  representativeType: null,
  representativeLabel: null,
  strength: null,
  shareImageAvailable: false,
} satisfies Partial<SixtyResult>;
const result = (overrides: Partial<SixtyResult> = {}) =>
  parseSixtyResult(sixtyRecord({ date: '2026-12-23', ...overrides }));
async function open(answer: () => Promise<SixtyResult>) {
  const base = createFixtureWorldcupSource();
  const latestResult60 = vi.fn(answer);
  const source = { ...base, api: { ...base.api, latestResult60 } };
  const onClose = vi.fn();
  const onGone = vi.fn();
  render(
    <RecordDialog
      view="result"
      source={source}
      origin={null}
      onClose={onClose}
      onGone={onGone}
    />,
  );
  await pass();
  return { latestResult60, onClose, onGone, seen: source.seen };
}
it('shows the selection map without a way into the play', async () => {
  const onClose = vi.fn();
  render(
    <RecordDialog
      view="map"
      source={createFixtureWorldcupSource('map')}
      origin={null}
      onClose={onClose}
      onGone={() => {}}
    />,
  );
  await pass();
  expect(screen.getByRole('dialog', { name: '내 선택 지도' })).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: '비교 기록' })).getAllByRole(
      'listitem',
    ),
  ).toHaveLength(4);
  expect(screen.queryByRole('button', { name: '비교 계속하기' })).toBeNull();
  expect(document.querySelector('.wcw-rail')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '내 기록 창 닫기' }));
  expect(onClose).toHaveBeenCalledOnce();
});
it('writes a note under a window only when it gets one', async () => {
  const window = (note?: string) => (
    <RecordDialog
      view="result"
      source={createFixtureWorldcupSource('me')}
      note={note}
      origin={null}
      onClose={() => {}}
      onGone={() => {}}
    />
  );
  const { rerender } = render(window('검토용 예시'));
  await pass();
  expect(screen.getByText('검토용 예시')).toBeVisible();
  rerender(window());
  expect(document.querySelector('.worldcup-fixture-note')).toBeNull();
});
const text = () => screen.getByRole('dialog').textContent;

it.each([
  ['yesterday', '2026-12-23', '12월 23일'],
  ['today', '2026-12-24', '12월 24일'],
])('names the day of a result from %s', async (_name, date, day) => {
  const { onClose } = await open(async () => result({ date }));
  expect(screen.getByRole('dialog', { name: '내 급지 감각' })).toBeVisible();
  expect(
    screen.getByText(`${day} 1~60판에서 고른 단지를 토대로 분석했어요.`),
  ).toBeVisible();
  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
    '입지 근본파',
  );
  expect(text()).toContain('26판 중 22판에서 급지가 높은 쪽을 골랐어요.');
  expect(text()).not.toMatch(/오늘|내일/);
  fireEvent.click(screen.getByRole('button', { name: '내 기록 창 닫기' }));
  expect(onClose).toHaveBeenCalledOnce();
});
it('has only the result: no rail of rounds and no selection map', async () => {
  await open(async () => result());
  expect(document.querySelector('.wcw-rail')).toBeNull();
  expect(
    within(screen.getByRole('dialog'))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') ?? button.textContent),
  ).toEqual(['이미지 저장', '링크 복사', '내 기록 창 닫기']);
});
it('speaks of a past day when it had no type', async () => {
  await open(async () => result(untyped));
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(
    '유형을 계산할 만한\n선택이 없었어요',
  );
  expect(screen.getByText('유형을 가를 판이 모자랐어요.')).toBeVisible();
  expect(text()).not.toMatch(/오늘|내일/);
  expect(screen.queryByRole('button', { name: '이미지 저장' })).toBeNull();
  expect(screen.getByRole('button', { name: '링크 복사' })).toBeVisible();
});
it('tells for a short time how saving and copying went', async () => {
  await open(async () => result());
  vi.mocked(drawShareImage).mockRejectedValue(new Error('no canvas'));
  fireEvent.click(screen.getByRole('button', { name: '이미지 저장' }));
  await pass();
  expect(
    screen.getByText('이미지를 저장하지 못했어요. 다시 눌러 주세요'),
  ).toBeVisible();
  // A later notice takes over and gets its own full time.
  await pass(2000);
  vi.stubGlobal('navigator', { clipboard: { writeText: async () => {} } });
  fireEvent.click(screen.getByRole('button', { name: '링크 복사' }));
  await pass();
  await pass(2000);
  expect(screen.getByText('링크를 복사했어요')).toBeVisible();
  await pass(200);
  expect(screen.queryByText('링크를 복사했어요')).toBeNull();
});
it('remembers the day it showed, so the worldcup opens on that result', async () => {
  const { seen } = await open(async () => result());
  expect(seen.has('sixty', '2026-12-23')).toBe(true);
  expect(seen.has('sixty', '2026-12-24')).toBe(false);
});
it('leaves when the server has no result any more', async () => {
  const { onGone, onClose, seen } = await open(() =>
    Promise.reject(new WorldcupApiError(404, 'RESULT_NOT_FOUND')),
  );
  expect(onGone).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(seen.has('sixty', '2026-12-23')).toBe(false);
});
it('offers another try after any other failure', async () => {
  const { latestResult60, onGone } = await open(() =>
    Promise.reject(new Error('offline')),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    '결과를 불러오지 못했어요.',
  );
  expect(text()).not.toContain('분석했어요');
  latestResult60.mockResolvedValue(result());
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  await pass();
  expect(screen.getByText(/^12월 23일 1~60판/)).toBeVisible();
  expect(onGone).not.toHaveBeenCalled();
});
