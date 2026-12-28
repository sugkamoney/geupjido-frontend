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
import { stubViewport } from '../../test/viewport';
import { WorldcupApiError } from '../worldcup/api/client';
import { createFixtureWorldcupSource } from '../worldcup/source';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
let view: ReturnType<typeof stubViewport>;
beforeEach(() => {
  // jsdom has neither element scrolling nor modal dialogs.
  Element.prototype.scrollTo = () => {};
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  view = stubViewport(390, 844);
  localStorage.setItem('geupjido.worldcup.intro.v2', '1');
});
afterEach(async () => {
  cleanup();
  await act(() => new Promise<void>((done) => setTimeout(done, 30)));
  delete (Element.prototype as Partial<Element>).scrollTo;
  delete dialog.showModal;
  delete dialog.close;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});
const menu = () => screen.getByRole('navigation', { name: '주 메뉴' });
const tab = (name: string) => within(menu()).getByRole('button', { name });
const map = () => screen.queryByRole('heading', { name: '내 선택 지도' });
const start = (source = createFixtureWorldcupSource('me')) =>
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={source}
    />,
  );
async function open() {
  fireEvent.click(tab('내 기록'));
  expect(await screen.findByText('12 / 60판')).toBeVisible();
}

it('is the last tab and covers the map', async () => {
  start();
  expect(within(menu()).getAllByRole('button').at(-1)).toBe(tab('내 기록'));
  await open();
  expect(tab('내 기록')).toHaveAttribute('aria-current', 'page');
  expect(
    document.querySelector('.shell-search-row')!.closest('[inert]'),
  ).not.toBeNull();
  // The data are examples here as well.
  expect(screen.getByText(/^검토용 예시/)).toBeVisible();
  fireEvent.click(tab('지도'));
  expect(screen.queryByText('12 / 60판')).toBeNull();
  expect(tab('지도')).toHaveAttribute('aria-current', 'page');
});
it('goes on with the play in the tab of the worldcup', async () => {
  start();
  await open();
  fireEvent.click(screen.getByRole('button', { name: '비교 계속하기' }));
  expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
  fireEvent.click(
    await screen.findByRole('button', { name: '둘 다 잘 모르겠어요' }),
  );
  await screen.findByText('13 / 60판');
  // The record counts the round that was played in between.
  fireEvent.click(tab('내 기록'));
  expect(tab('내 기록')).toHaveAttribute('aria-current', 'page');
  await waitFor(() =>
    expect(document.querySelector('.record-today strong')).toHaveTextContent(
      '13 / 60판',
    ),
  );
});
it('leaves the map of picks with its own tab, and starts over after another', async () => {
  start();
  await open();
  fireEvent.click(screen.getByRole('button', { name: '내 선택 지도 열기' }));
  expect(map()).toBeVisible();
  expect(tab('내 기록')).toHaveAttribute('aria-current', 'page');
  await act(async () => {});
  fireEvent.click(tab('내 기록'));
  expect(map()).toBeNull();
  expect(await screen.findByText('12 / 60판')).toBeVisible();
  fireEvent.click(
    await screen.findByRole('button', { name: '내 선택 지도 열기' }),
  );
  fireEvent.click(tab('지도'));
  expect(map()).toBeNull();
  await open();
  expect(map()).toBeNull();
});
it('reads the record again when the result is gone', async () => {
  const source = createFixtureWorldcupSource('me');
  const myRecord = vi.fn(source.api.myRecord);
  start({
    ...source,
    api: {
      ...source.api,
      myRecord,
      latestResult60: () =>
        Promise.reject(new WorldcupApiError(404, 'RESULT_NOT_FOUND')),
    },
  });
  await open();
  const reads = myRecord.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: /^60판 결과/ }));
  await waitFor(() => expect(myRecord.mock.calls.length).toBe(reads + 1));
  expect(screen.queryByRole('dialog')).toBeNull();
});
it.each([
  ['a tablet', 900],
  ['a desktop', 1280],
])('closes with everything above it on the width of %s', async (_, width) => {
  start();
  await open();
  const tile = screen.getByRole('button', { name: /^60판 결과/ });
  tile.focus();
  fireEvent.click(tile);
  await screen.findByText(/^11월 19일 1~60판/);
  view.resize(width, 800);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText('12 / 60판')).toBeNull();
  await waitFor(() => expect(tab('내 기록')).toHaveFocus());
  view.resize(390, 844);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(tab('지도')).toHaveAttribute('aria-current', 'page');
});
/** jsdom has no layout: whatever is in the document counts as visible. */
const everythingShows = () =>
  vi
    .spyOn(Element.prototype, 'getClientRects')
    .mockReturnValue([{}] as unknown as DOMRectList);
it.each([
  ['the result', /^60판 결과/, '내 급지 감각'],
  ['the map', '내 선택 지도 열기', '내 선택 지도'],
])(
  'takes the focus of the window of %s to its tab when the width becomes a phone',
  async (_, name, title) => {
    everythingShows();
    view.resize(1024, 768);
    start();
    await open();
    const tile = screen.getByRole('button', { name });
    tile.focus();
    fireEvent.click(tile);
    await screen.findByRole('heading', { name: title });
    screen.getByRole('button', { name: '내 기록 창 닫기' }).focus();
    view.resize(390, 844);
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => {});
    expect(tab('내 기록')).toHaveFocus();
  },
);
it('keeps the focus on the explanation when the width becomes a phone', async () => {
  everythingShows();
  localStorage.clear();
  view.resize(1024, 768);
  start();
  fireEvent.click(tab('월드컵'));
  const opener = await screen.findByRole('button', { name: '월드컵 시작' });
  opener.focus();
  fireEvent.click(opener);
  (await screen.findByRole('button', { name: '다음' })).focus();
  view.resize(390, 844);
  await act(async () => {});
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: '다음' })).toHaveFocus();
});
