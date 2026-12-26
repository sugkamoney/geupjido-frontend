import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WorldcupApiError } from '../worldcup/api/client';
import { createFixtureWorldcupSource } from '../worldcup/source';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
let wide = true;
let listeners: (() => void)[] = [];
beforeEach(() => {
  wide = true;
  listeners = [];
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(min-width: 1101px)' && wide;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      listeners = listeners.filter((item) => item !== listener);
    },
  }));
  localStorage.setItem('geupjido.worldcup.intro.v2', '1');
});
afterEach(() => {
  cleanup();
  delete dialog.showModal;
  delete dialog.close;
  localStorage.clear();
  vi.unstubAllGlobals();
});
const resize = (value: boolean) =>
  act(async () => {
    wide = value;
    listeners.forEach((listener) => listener());
  });
const menu = () => screen.queryByRole('button', { name: '내 기록' });
const panel = () => screen.queryByRole('region', { name: '내 기록 패널' });

it('opens my record on the example routes without the server', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={createFixtureWorldcupSource('me')}
    />,
  );
  fireEvent.click(menu()!);
  expect(await screen.findByText('12 / 60판')).toBeVisible();
  const go = screen.getByRole('button', { name: '비교 계속하기' });
  fireEvent.click(go);
  fireEvent.click(
    await screen.findByRole('button', { name: '둘 다 잘 모르겠어요' }),
  );
  await screen.findByText('3 / 10');
  fireEvent.click(screen.getByRole('button', { name: '월드컵 닫기' }));
  // The panel stayed open behind the window and counts the new round.
  expect(await screen.findByText('13 / 60판')).toBeVisible();
  expect(fetcher).not.toHaveBeenCalled();
});
it('closes with the width that has no window for it', async () => {
  render(<ExplorationPage adapter={new FixtureMapAdapter()} />);
  fireEvent.click(menu()!);
  await screen.findByText('0 / 60판');
  await resize(false);
  expect(panel()).toBeNull();
  expect(menu()).toBeNull();
  expect(screen.getByRole('button', { name: '지도' })).toHaveFocus();
});
const tile = () => screen.findByRole('button', { name: /^60판 결과/ });
it('opens the last result over the panel and returns to its tile', async () => {
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={createFixtureWorldcupSource('me')}
    />,
  );
  fireEvent.click(menu()!);
  fireEvent.click(await tile());
  expect(await screen.findByText(/^11월 19일 1~60판/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '내 기록 창 닫기' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(panel()).toBeVisible();
});
it('closes the result with the width and does not open it again', async () => {
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={createFixtureWorldcupSource('me')}
    />,
  );
  fireEvent.click(menu()!);
  fireEvent.click(await tile());
  await screen.findByText(/^11월 19일 1~60판/);
  await resize(false);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  await resize(true);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(panel()).toBeNull();
});
it('reads the panel again when the result is gone', async () => {
  const source = createFixtureWorldcupSource('me');
  const myRecord = vi.fn(source.api.myRecord);
  const latestResult60 = () =>
    Promise.reject(new WorldcupApiError(404, 'RESULT_NOT_FOUND'));
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={{
        ...source,
        api: { ...source.api, myRecord, latestResult60 },
      }}
    />,
  );
  fireEvent.click(menu()!);
  const target = await tile();
  const reads = myRecord.mock.calls.length;
  fireEvent.click(target);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(myRecord.mock.calls.length).toBe(reads + 1));
  expect(panel()).toBeVisible();
});
it('keeps my record off the real map for now', () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExplorationPage live adapter={new FixtureMapAdapter()} />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('button', { name: '리포트' })).toBeVisible();
  expect(menu()).toBeNull();
});
