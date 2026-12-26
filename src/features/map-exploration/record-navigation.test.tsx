import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
