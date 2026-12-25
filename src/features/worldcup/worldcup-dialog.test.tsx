import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fixtures } from '../map-exploration/fixtures';
import type { Zone } from '../map-exploration/types';
import type { FixtureScenario } from './fixture-api';
import { createFixtureWorldcupSource, type WorldcupSource } from './source';
import { WorldcupDialog } from './worldcup-dialog';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
let wide = true;
let listeners: (() => void)[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  wide = true;
  listeners = [];
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('1101px') ? wide : false;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      listeners = listeners.filter((item) => item !== listener);
    },
  }));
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
const resize = (value: boolean) =>
  act(async () => {
    wide = value;
    listeners.forEach((listener) => listener());
    await vi.advanceTimersByTimeAsync(0);
  });
async function open(
  scenario: FixtureScenario | WorldcupSource,
  { zone, introduction = false }: { zone?: Zone; introduction?: boolean } = {},
) {
  const source =
    typeof scenario === 'string'
      ? createFixtureWorldcupSource(scenario)
      : scenario;
  const onClose = vi.fn();
  render(
    <WorldcupDialog
      source={source}
      zone={zone}
      introduction={introduction}
      count={0}
      origin={null}
      onClose={onClose}
      onSuccess={vi.fn()}
    />,
  );
  await pass(100);
  return { source, onClose };
}
const cards = () =>
  document.querySelectorAll<HTMLElement>('.wcw-card[aria-disabled="false"]');
/** One pick and everything up to the next match or end screen. */
async function pick() {
  fireEvent.click(cards()[0]!);
  await pass(140);
  await pass(700);
}
const busiest = fixtures.zones.find(
  (zone) =>
    fixtures.apartments.filter((item) => item.zoneId === zone.id).length >= 5,
)!;

it('stops after ten rounds and goes on to the next ten', async () => {
  await open('end10');
  expect(screen.getByText('9 / 30')).toBeVisible();
  await pick();
  expect(screen.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  expect(screen.getByText('10 / 10')).toBeVisible();
  expect(screen.getByText('10 / 30')).toBeVisible();
  await pass(3000);
  await pass(300);
  expect(cards()).toHaveLength(2);
  expect(screen.getByText('0 / 10')).toBeVisible();
  expect(screen.getByText('10 / 30')).toBeVisible();
});
it('only notes twenty rounds, once, also across a width change', async () => {
  await open('end20');
  await pick();
  expect(screen.getByText('20판 완료!')).toBeVisible();
  // The ten cells wave before the finished cards leave.
  expect(document.querySelector('.wcw-cells[data-wave="true"]')).not.toBeNull();
  await pass(520);
  await pass(180);
  expect(cards()).toHaveLength(2);
  expect(screen.getByText('0 / 10')).toBeVisible();
  await pass(1900);
  expect(screen.queryByText('20판 완료!')).toBeNull();
  await resize(false);
  await resize(true);
  expect(screen.queryByText('20판 완료!')).toBeNull();
});
it('shows thirty rounds as finished again after closing on it', async () => {
  const { source } = await open('end30');
  await pick();
  expect(screen.getByRole('heading', { name: '30판 완료!' })).toBeVisible();
  cleanup();
  await open(source);
  expect(screen.getByRole('heading', { name: '30판 완료!' })).toBeVisible();
  await pass(3000);
  await pass(300);
  expect(cards()).toHaveLength(2);
  expect(screen.getByText('60판 결과까지')).toBeVisible();
});
it('ends the day with the daily limit until the result screen exists', async () => {
  await open('end60');
  await pick();
  expect(screen.getByText(/오늘 일반 월드컵을 모두 마쳤어요/)).toBeVisible();
  expect(cards()).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: '대진 다시 불러오기' }));
  await pass(300);
  expect(screen.getByText(/오늘 일반 월드컵을 모두 마쳤어요/)).toBeVisible();
});
it('finishes a zone comparison with the way back to the map', async () => {
  const { onClose } = await open('hidden', { zone: busiest });
  for (let round = 1; round <= 10; round++) {
    await pick();
    await pass(180);
  }
  expect(screen.getByRole('heading', { name: '단지 10판 끝!' })).toBeVisible();
  expect(screen.queryByText(/판 결과까지/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '지도 보기' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
it.each([
  ['end10', '10판 완료!'],
  ['end30', '30판 완료!'],
] as const)(
  'goes on to the next match when %s ends and the window gets narrow',
  async (scenario, title) => {
    await open(scenario);
    await pick();
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    await resize(false);
    await pass(300);
    expect(
      screen.getByRole('heading', { name: '어디 살고 싶으세요?' }),
    ).toBeVisible();
    expect(document.querySelectorAll('.worldcup-card')).toHaveLength(2);
    // The countdown of the closed screen no longer runs.
    await pass(5000);
    expect(document.querySelectorAll('.worldcup-card')).toHaveLength(2);
    // Later ends do not come back in the narrow play.
    expect(document.querySelector('.worldcup-play')).toHaveAttribute(
      'data-phase',
      'ready',
    );
  },
);
it('shows the daily limit when the window gets narrow after sixty rounds', async () => {
  await open('end60');
  await pick();
  await resize(false);
  await pass(300);
  expect(document.querySelector('.worldcup-play')).toHaveAttribute(
    'data-phase',
    'limit',
  );
  expect(screen.getByText(/오늘 일반 월드컵을 모두 마쳤어요/)).toBeVisible();
});
it('starts the next zone game when the window gets narrow at its end', async () => {
  await open('hidden', { zone: busiest });
  for (let round = 1; round <= 10; round++) {
    await pick();
    await pass(180);
  }
  await resize(false);
  await pass(300);
  expect(document.querySelector('.worldcup-play')).toHaveAttribute(
    'data-phase',
    'ready',
  );
});
it('explains the window first, without the rail, and then starts', async () => {
  await open('mixed', { introduction: true });
  expect(
    screen.getByRole('heading', { name: /내가 살고 싶은 곳/ }),
  ).toBeVisible();
  expect(document.querySelector('.wcw-rail')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '다음' }));
  fireEvent.click(screen.getByRole('button', { name: '다음' }));
  fireEvent.click(screen.getByRole('button', { name: '10판 시작하기' }));
  await pass(100);
  expect(cards()).toHaveLength(2);
});
it('drops a narrow zone explanation when the window gets wide', async () => {
  wide = false;
  await open('mixed', { introduction: true, zone: busiest });
  expect(screen.getByRole('button', { name: '시작하기' })).toBeVisible();
  await resize(true);
  await pass(100);
  expect(screen.queryByRole('button', { name: '시작하기' })).toBeNull();
  expect(cards()).toHaveLength(2);
  await resize(false);
  expect(screen.queryByRole('button', { name: '시작하기' })).toBeNull();
});
