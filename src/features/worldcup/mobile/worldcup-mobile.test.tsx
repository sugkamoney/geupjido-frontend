import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../../test/viewport';
import { fixtures } from '../../map-exploration/fixtures';
import type { FixtureScenario } from '../fixture-api';
import { createFixtureWorldcupSource } from '../source';
import { WorldcupDialog } from '../worldcup-dialog';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
let view: ReturnType<typeof stubViewport>;
beforeEach(() => {
  vi.useFakeTimers();
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  view = stubViewport(390, 844);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  delete dialog.showModal;
  delete dialog.close;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
async function open(
  scenario: FixtureScenario = 'mixed',
  { introduction = false, zoned = false } = {},
) {
  if (!introduction) localStorage.setItem('geupjido.worldcup.intro.v2', '1');
  const onClose = vi.fn();
  const origin = document.body.appendChild(document.createElement('button'));
  const { unmount } = render(
    <WorldcupDialog
      source={createFixtureWorldcupSource(scenario)}
      zone={zoned ? fixtures.zones[0] : undefined}
      count={0}
      origin={origin}
      onClose={onClose}
      onSuccess={vi.fn()}
    />,
    { wrapper: StrictMode },
  );
  await pass(100);
  return { onClose, origin, unmount };
}
const cards = () =>
  document.querySelectorAll<HTMLElement>('.wcm-card[aria-disabled="false"]');
async function pick() {
  fireEvent.click(cards()[0]!);
  await pass(140);
  await pass(700);
}
const button = (name: string) => screen.getByRole('button', { name });

it('fills the tab instead of opening a window', async () => {
  await open();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  expect(cards()).toHaveLength(2);
  expect(screen.getByText('0 / 60판')).toBeVisible();
});
it('explains itself in the three steps of the window, once', async () => {
  localStorage.setItem('geupjido.worldcup.intro.v1', '1');
  await open('mixed', { introduction: true });
  fireEvent.click(button('다음'));
  fireEvent.click(button('다음'));
  fireEvent.click(button('10판 시작하기'));
  await pass(100);
  expect(cards()).toHaveLength(2);
  cleanup();
  await open('mixed', { introduction: true });
  expect(cards()).toHaveLength(2);
});
it('shows every step from its title', async () => {
  await open('mixed', { introduction: true });
  const page = document.querySelector('.wcm-page')!;
  page.scrollTop = 90;
  fireEvent.click(button('다음'));
  expect(page.scrollTop).toBe(0);
});
it('stops after ten rounds and only passes a notice after twenty', async () => {
  await open('end10');
  await pick();
  expect(screen.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  expect(screen.getByText('10 / 60판')).toBeVisible();
  await pass(3300);
  expect(cards()).toHaveLength(2);
  cleanup();
  await open('end20');
  await pick();
  expect(screen.getByText('20판 완료!')).toBeVisible();
  // No cells wave here, so the next match does not wait for them.
  await pass(200);
  expect(cards()).toHaveLength(2);
});
it('goes on with the same match when the phone is turned', async () => {
  await open('me');
  const before = cards()[0]!;
  expect(before).toBeDefined();
  act(() => view.resize(863, 360));
  await pass(100);
  expect(cards()[0]).toBe(before);
});
it('goes on from the saved round past the width of the phone', async () => {
  await open('end10');
  fireEvent.click(cards()[0]!);
  await pass(150);
  act(() => view.resize(1280, 800));
  await pass(1000);
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(screen.getByText('10 / 30')).toBeVisible();
  act(() => view.resize(390, 844));
  await pass(300);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('10 / 60판')).toBeVisible();
});
it('gives the focus back only when its own button closes it', async () => {
  const { origin, onClose, unmount } = await open('mixed', { zoned: true });
  // jsdom lays nothing out, and a hidden button cannot take the focus.
  origin.getClientRects = () => [{}] as unknown as DOMRectList;
  for (let round = 0; round < 10; round += 1) {
    await pick();
    await pass(400);
  }
  fireEvent.click(button('지도 보기'));
  expect(onClose).toHaveBeenCalledOnce();
  unmount();
  expect(origin).toHaveFocus();
  origin.blur();
  const tabbed = await open();
  tabbed.origin.getClientRects = () => [{}] as unknown as DOMRectList;
  tabbed.unmount();
  expect(tabbed.origin).not.toHaveFocus();
});
