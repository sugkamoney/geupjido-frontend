import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeTopLayer } from '../../../components/app-shell/back-layer';
import { stubViewport } from '../../../test/viewport';
import { WorldcupApiError } from '../api/client';
import type { FixtureScenario } from '../fixture-api';
import { createFixtureWorldcupSource, type WorldcupSource } from '../source';
import { RecordScreen } from './record-screens';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
beforeEach(() => {
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  stubViewport(390, 844);
});
afterEach(async () => {
  cleanup();
  // The layers of the browser history settle after the screen is gone.
  await act(() => new Promise<void>((done) => setTimeout(done, 30)));
  delete dialog.showModal;
  delete dialog.close;
  vi.unstubAllGlobals();
});
async function open(
  scenario: FixtureScenario = 'me',
  api: Partial<WorldcupSource['api']> = {},
) {
  const base = createFixtureWorldcupSource(scenario);
  const on = { onContinue: vi.fn(), onGone: vi.fn() };
  render(
    <RecordScreen
      source={{ ...base, api: { ...base.api, ...api } }}
      revision={0}
      {...on}
    />,
  );
  await screen.findByText('/ 60판', { exact: false, selector: 'strong' });
  return on;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const sheet = () => screen.queryByRole('dialog');
const map = () => screen.queryByRole('heading', { name: '내 선택 지도' });

it('is the panel without its close button', async () => {
  const { onContinue } = await open();
  expect(screen.getByText('12 / 60판')).toBeVisible();
  expect(screen.queryByRole('button', { name: /닫기/ })).toBeNull();
  fireEvent.click(button('비교 계속하기'));
  expect(onContinue).toHaveBeenCalledExactlyOnceWith(button('비교 계속하기'));
});
it('opens the last result in a sheet with the day it is from', async () => {
  vi.stubGlobal('navigator', { share: vi.fn() });
  await open();
  const tile = button(/^60판 결과/);
  tile.focus();
  fireEvent.click(tile);
  const { getByRole, findByText } = within(sheet()!);
  expect(await findByText(/^11월 19일 1~60판/)).toBeVisible();
  expect(sheet()).toHaveAccessibleName('내 급지 감각');
  expect(
    within(sheet()!)
      .getAllByRole('button')
      .map((item) => item.getAttribute('aria-label') ?? item.textContent),
  ).toEqual(['60판 결과 닫기', '공유하기']);
  fireEvent.click(getByRole('button', { name: '60판 결과 닫기' }));
  expect(sheet()).toBeNull();
  expect(tile).toHaveFocus();
});
it('says in the sheet of the result that the link is copied', async () => {
  vi.stubGlobal('navigator', { clipboard: { writeText: async () => {} } });
  await open();
  fireEvent.click(button(/^60판 결과/));
  fireEvent.click(await screen.findByRole('button', { name: '공유하기' }));
  fireEvent.click(button('링크 복사'));
  // Nothing outside the sheet can be seen or read.
  expect(await within(sheet()!).findByText('링크를 복사했어요')).toBeVisible();
});
it('closes the sheet and reads the record again when the result is gone', async () => {
  const { onGone } = await open('me', {
    latestResult60: () =>
      Promise.reject(new WorldcupApiError(404, 'RESULT_NOT_FOUND')),
  });
  fireEvent.click(button(/^60판 결과/));
  await waitFor(() => expect(sheet()).toBeNull());
  expect(onGone).toHaveBeenCalledOnce();
});
it('opens the selection map in the tab and returns to its tile', async () => {
  await open();
  button('내 선택 지도 열기').focus();
  fireEvent.click(button('내 선택 지도 열기'));
  expect(map()).toBeVisible();
  expect(sheet()).toBeNull();
  expect(screen.getByText('12 / 60판')).not.toBeVisible();
  expect(
    screen.queryByRole('button', { name: /비교 계속하기|내일 다시/ }),
  ).toBeNull();
  fireEvent.click(button('내 기록으로 돌아가기'));
  expect(map()).toBeNull();
  expect(button('내 선택 지도 열기')).toHaveFocus();
});
it.each([
  ['the back button of the phone', () => history.back()],
  ['its own tab', () => act(() => void closeTopLayer())],
])('closes the map and the sheet with %s', async (_, leave) => {
  await open();
  for (const [name, shown] of [
    [/^내 선택 지도/, map],
    [/^60판 결과/, sheet],
  ] as const) {
    fireEvent.click(await screen.findByRole('button', { name }));
    expect(shown()).toBeVisible();
    // The layer takes its entry after the effects.
    await act(async () => {});
    leave();
    await waitFor(() => expect(shown()).toBeNull());
    expect(await screen.findByText('12 / 60판')).toBeVisible();
  }
});
it('closes only the ways to share above the result with the back button', async () => {
  vi.stubGlobal('navigator', {});
  await open();
  fireEvent.click(button(/^60판 결과/));
  fireEvent.click(await screen.findByRole('button', { name: '공유하기' }));
  const ways = () => screen.queryByRole('dialog', { name: '공유하기' });
  expect(ways()).toBeVisible();
  await act(async () => void closeTopLayer());
  expect(ways()).toBeNull();
  expect(screen.getByRole('dialog', { name: '내 급지 감각' })).toBeVisible();
  expect(button('공유하기')).toHaveFocus();
  await act(async () => void closeTopLayer());
  expect(sheet()).toBeNull();
});
