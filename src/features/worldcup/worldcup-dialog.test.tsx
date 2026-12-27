import { StrictMode } from 'react';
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
import { WorldcupApiError } from './api/client';
import type { FixtureScenario } from './fixture-api';
import { createFixtureWorldcupSource, type WorldcupSource } from './source';
import { WorldcupDialog } from './worldcup-dialog';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
const V1 = 'geupjido.worldcup.intro.v1';
const V2 = 'geupjido.worldcup.intro.v2';
let wide = true;
let reduced = false;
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
  reduced = false;
  listeners = [];
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      if (query.includes('reduced-motion')) return reduced;
      return query.includes('1101px') && wide;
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
  if (!introduction) {
    localStorage.setItem(V1, '1');
    localStorage.setItem(V2, '1');
  }
  const onClose = vi.fn();
  render(
    <WorldcupDialog
      source={source}
      zone={zone}
      count={0}
      origin={null}
      onClose={onClose}
      onSuccess={vi.fn()}
    />,
    // Effects run twice, as in the development build.
    { wrapper: StrictMode },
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
const thirty = '급지 순서와 같은 쪽을 주로 골랐어요';
/** A title breaks its lines where the design does. */
const title = (text: string) =>
  screen.queryByRole('heading', {
    name: (name) => name.replace('\n', ' ') === text,
  });
const go = () => screen.getByRole('button', { name: '10판 더 비교하기' });
it('shows the thirty-round result once and goes on when told to', async () => {
  const { source } = await open('end30');
  await pick();
  expect(title('30판 결과')).toBeVisible();
  expect(title(thirty)).toBeVisible();
  expect(screen.getByText('60판 결과까지')).toBeVisible();
  // It waits for the visitor.
  await pass(10_000);
  expect(title(thirty)).toBeVisible();
  fireEvent.click(go());
  await pass(300);
  expect(cards()).toHaveLength(2);
  cleanup();
  await open(source);
  expect(title('30판 결과')).toBeNull();
  expect(cards()).toHaveLength(2);
});
it('counts the thirty-round result as seen only once it is on screen', async () => {
  const source = createFixtureWorldcupSource('r30');
  const { result30 } = source.api;
  source.api.result30 = () => Promise.reject(new WorldcupApiError(503));
  await open(source);
  expect(screen.getByText('결과를 불러오지 못했어요.')).toBeVisible();
  // The visitor can go on without the result.
  expect(go()).toBeEnabled();
  cleanup();
  await open(source);
  source.api.result30 = result30;
  expect(screen.getByText('결과를 불러오지 못했어요.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  await pass(100);
  expect(title(thirty)).toBeVisible();
  expect(title('30판 결과')).toHaveFocus();
  cleanup();
  await open(source);
  expect(title('30판 결과')).toBeNull();
  expect(cards()).toHaveLength(2);
});
it('goes on from a thirty-round result that failed', async () => {
  const source = createFixtureWorldcupSource('r30');
  source.api.result30 = () => Promise.reject(new WorldcupApiError(503));
  await open(source);
  fireEvent.click(go());
  await pass(300);
  expect(cards()).toHaveLength(2);
});
it('says so when the thirty-round result is slow', async () => {
  const source = createFixtureWorldcupSource('r30');
  source.api.result30 = () => new Promise(() => {});
  await open(source);
  expect(title('30판 결과')).toBeVisible();
  await pass(1000);
  expect(screen.getByText('결과를 불러오고 있어요.')).toBeVisible();
  expect(go()).toBeEnabled();
});
const turned = '한국 날짜가 바뀌어 오늘 대진을 다시 불러왔어요.';
/** The same browser on the next Korean day: nothing played, no result. */
function nextDay(source: WorldcupSource, code: string, status: number) {
  const today = createFixtureWorldcupSource('mixed').api;
  Object.assign(source.api, today, {
    progress: async (signal: AbortSignal) => ({
      ...(await today.progress(signal)),
      date: '2026-11-21',
    }),
    result30: () => Promise.reject(new WorldcupApiError(status, code)),
    result60: () => Promise.reject(new WorldcupApiError(status, code)),
  });
}
it('opens the match of today when the thirty-round result ended with its day', async () => {
  const source = createFixtureWorldcupSource('r30');
  source.api.result30 = async () => {
    nextDay(source, 'RESULT_NOT_FOUND', 404);
    throw new WorldcupApiError(404, 'RESULT_NOT_FOUND');
  };
  await open(source);
  await pass(300);
  expect(cards()).toHaveLength(2);
  expect(screen.getByText(turned)).toBeVisible();
  expect(screen.getByText('30판 결과까지')).toBeVisible();
});
it('does not run in circles when the server denies a result it counts', async () => {
  const source = createFixtureWorldcupSource('r30');
  const result30 = vi.fn(() =>
    Promise.reject(new WorldcupApiError(409, 'RESULT_NOT_READY')),
  );
  source.api.result30 = result30;
  await open(source);
  await pass(3000);
  expect(screen.getByText('결과를 불러오지 못했어요.')).toBeVisible();
  expect(screen.queryByText(turned)).toBeNull();
  // Once per mount; StrictMode mounts twice.
  expect(result30).toHaveBeenCalledTimes(2);
});
it.each(['ready', 'loading', 'failed'])(
  'goes on when the window gets narrow on a %s thirty-round result',
  async (kind) => {
    const source = createFixtureWorldcupSource('r30');
    if (kind === 'loading') source.api.result30 = () => new Promise(() => {});
    if (kind === 'failed')
      source.api.result30 = () => Promise.reject(new WorldcupApiError(503));
    await open(source);
    expect(title('30판 결과')).toBeVisible();
    await resize(false);
    await pass(300);
    expect(document.querySelectorAll('.worldcup-card')).toHaveLength(2);
  },
);
it('ignores a held Enter on the thirty-round result', async () => {
  await open('r30');
  expect(fireEvent.keyDown(go(), { key: 'Enter', repeat: true })).toBe(false);
});
const reveal = () => screen.getByRole('button', { name: '내 급지 감각 보기' });
it('celebrates sixty rounds, then shows the type, and opens on it again', async () => {
  const { source } = await open('end60');
  await pick();
  expect(title('60판 완료!')).toBeVisible();
  expect(screen.getByText('30 / 30')).toBeVisible();
  // Closing now has not shown the result yet.
  cleanup();
  await open(source);
  expect(title('60판 완료!')).toBeVisible();
  fireEvent.click(reveal());
  await pass(100);
  expect(title('내 급지 감각')).toBeVisible();
  expect(title('내 급지 감각')).toHaveFocus();
  expect(title('입지 근본파')).toBeVisible();
  expect(screen.getByText('내일 또 투표하러 와 주세요!')).toBeVisible();
  expect(screen.getByText('30 / 30')).toBeVisible();
  cleanup();
  await open(source);
  expect(title('60판 완료!')).toBeNull();
  expect(title('입지 근본파')).toBeVisible();
});
it('counts the sixty-round result as seen only once it is on screen', async () => {
  const source = createFixtureWorldcupSource('end60');
  const { result60 } = source.api;
  source.api.result60 = () => Promise.reject(new WorldcupApiError(503));
  await open(source);
  await pick();
  fireEvent.click(reveal());
  await pass(100);
  expect(screen.getByText('결과를 불러오지 못했어요.')).toBeVisible();
  cleanup();
  await open(source);
  expect(title('60판 완료!')).toBeVisible();
  fireEvent.click(reveal());
  await pass(100);
  source.api.result60 = result60;
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  await pass(100);
  expect(title('입지 근본파')).toBeVisible();
});
it.each([
  ['RESULT_NOT_FOUND', 404],
  ['RESULT_NOT_READY', 409],
])(
  'opens the match of today when the sixty-round result answers %s',
  async (code, status) => {
    const { source } = await open('end60');
    await pick();
    nextDay(source, code, status);
    fireEvent.click(reveal());
    await pass(300);
    expect(cards()).toHaveLength(2);
    expect(screen.getByText(turned)).toBeVisible();
    expect(screen.getByText('0 / 30')).toBeVisible();
  },
);
it.each(['r60', 'none'] as const)(
  'starts %s right at the result',
  async (scenario) => {
    await open(scenario);
    expect(title('내 급지 감각')).toBeVisible();
    cleanup();
    // The same address after a reload.
    await open(scenario);
    expect(title('내 급지 감각')).toBeVisible();
    expect(
      Object.keys(localStorage).filter((key) => key.includes('.seen.')),
    ).toEqual([]);
  },
);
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
  ['end30', '30판 결과'],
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
it.each(['party', 'loading', 'failed', 'ready'])(
  'shows the daily limit when the window gets narrow on the %s of sixty rounds',
  async (kind) => {
    const source = createFixtureWorldcupSource('end60');
    if (kind === 'loading') source.api.result60 = () => new Promise(() => {});
    if (kind === 'failed')
      source.api.result60 = () => Promise.reject(new WorldcupApiError(503));
    await open(source);
    await pick();
    if (kind !== 'party') fireEvent.click(reveal());
    await pass(100);
    await resize(false);
    await pass(300);
    expect(document.querySelector('.worldcup-play')).toHaveAttribute(
      'data-phase',
      'limit',
    );
    expect(screen.getByText(/오늘 일반 월드컵을 모두 마쳤어요/)).toBeVisible();
  },
);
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
/** Opens again as the next visit to the worldcup, at the given width. */
async function reopen(value: boolean) {
  cleanup();
  wide = value;
  await open('mixed', { introduction: true });
}
const steps = () => screen.queryByRole('button', { name: '다음' });
const old = () => screen.queryByRole('button', { name: '시작하기' });
const play = () => screen.queryByRole('heading', { name: /어디에? 살고/ });
it.each([
  { from: '1000px', to: '1280px', start: false },
  { from: '1280px', to: '1000px', start: true },
])(
  'records both explanations when the width goes from $from to $to',
  async ({ start }) => {
    wide = start;
    await open('mixed', { introduction: true });
    expect(start ? steps() : old()).toBeVisible();
    expect(localStorage.getItem(start ? V2 : V1)).toBe('1');
    expect(localStorage.getItem(start ? V1 : V2)).toBeNull();
    await resize(!start);
    expect(start ? old() : steps()).toBeVisible();
    // Closing without starting counts as well.
    await reopen(true);
    expect(steps()).toBeNull();
    expect(play()).toBeVisible();
    await reopen(false);
    expect(old()).toBeNull();
    expect(play()).toBeVisible();
  },
);
it('does not repeat an explanation of an earlier visit when the width changes', async () => {
  localStorage.setItem(V2, '1');
  wide = false;
  await open('mixed', { introduction: true });
  expect(old()).toBeVisible();
  await resize(true);
  await pass(100);
  expect(steps()).toBeNull();
  expect(cards()).toHaveLength(2);
});
it('records nothing for a zone comparison in the window', async () => {
  await open('mixed', { introduction: true, zone: busiest });
  expect(steps()).toBeNull();
  expect(localStorage.getItem(V1)).toBeNull();
  expect(localStorage.getItem(V2)).toBeNull();
});
const changed = '다른 요청으로 진행이 바뀌어 최신 대진을 불러왔어요.';
it.each([false, true])(
  'shows every changed match for 2.2 seconds (reduced motion: %s)',
  async (value) => {
    reduced = value;
    const source = createFixtureWorldcupSource('mixed');
    let conflicts = 2;
    const { submit } = source.api;
    source.api.submit = (...args) =>
      conflicts-- > 0
        ? Promise.reject(new WorldcupApiError(409, 'ROUND_OUT_OF_ORDER'))
        : submit(...args);
    await open(source);
    fireEvent.click(cards()[0]!);
    await pass(200);
    const first = screen.getByText(changed);
    await pass(1000);
    fireEvent.click(cards()[0]!);
    await pass(200);
    // A new element, so that it is announced and moves in again.
    const second = screen.getByText(changed);
    expect(second).not.toBe(first);
    await pass(1800);
    expect(screen.getByText(changed)).toBeVisible();
    await pass(400);
    expect(screen.queryByText(changed)).toBeNull();
  },
);
it('keeps the notice when the note of the pick before it ends', async () => {
  const source = createFixtureWorldcupSource('mixed');
  let calls = 0;
  const { submit } = source.api;
  source.api.submit = (...args) =>
    ++calls === 2
      ? Promise.reject(new WorldcupApiError(409, 'ROUND_OUT_OF_ORDER'))
      : submit(...args);
  await open(source);
  await pick();
  await pass(1000);
  fireEvent.click(cards()[0]!);
  await pass(200);
  expect(screen.getByText(changed)).toBeVisible();
  await pass(1000);
  expect(screen.getByText(changed)).toBeVisible();
});
it('shows the same share notice again and takes it away, also with less motion', async () => {
  reduced = true;
  vi.stubGlobal('navigator', {
    clipboard: { writeText: () => Promise.resolve() },
  });
  await open('r60');
  const copy = screen.getByRole('button', { name: '링크 복사' });
  const text = '링크를 복사했어요';
  fireEvent.click(copy);
  await pass(1500);
  const first = screen.getByText(text);
  fireEvent.click(copy);
  await pass(1500);
  expect(screen.getByText(text)).not.toBe(first);
  await pass(800);
  expect(screen.queryByText(text)).toBeNull();
});
it.each([
  ['r30', '급지 순서와 같은 쪽을 주로 골랐어요'],
  ['r30-mixed', '급지 순서와 같은 쪽도, 다른 쪽도 골랐어요'],
  ['r30-different', '급지 순서와 다른 쪽을 주로 골랐어요'],
  ['r30-few', '아직 선택 성향을 말하기에는 비교한 판이 적어요'],
  ['r30-no-comparable', '급지 순서와 비교할 수 있는 판이 없어요'],
  ['r30-skipped', '30판을 모두 넘겼어요'],
  ['r60', '입지 근본파'],
  ['r60-new-build', '신축 개척파'],
  ['r60-large-complex', '대단지 안정파'],
  ['r60-hidden-value', '숨은 가치 발굴파'],
  ['r60-seoul', '서울 중심파'],
  ['r60-metro-area', '수도권 생활권파'],
  ['r60-early', '신축 개척파'],
  ['none', '오늘은 유형을 계산할 만한 선택이 없어요'],
] as const)('has an example address for %s', async (scenario, text) => {
  await open(scenario);
  expect(title(text)).toBeVisible();
});

const mapButtons = () =>
  screen.getAllByRole('button', { name: '내 선택 지도' });
const goOn = () => screen.getByRole('button', { name: '비교 계속하기' });
it('keeps the map open past the ten-round countdown and starts it over', async () => {
  await open('end10');
  await pick();
  expect(title('10판 완료!')).toBeVisible();
  await pass(1000);
  fireEvent.click(mapButtons()[0]!);
  await pass(10_000);
  expect(title('내 선택 지도')).toBeVisible();
  // The latest pick leads the records.
  expect(title('비교 기록 10')).toBeVisible();
  fireEvent.click(goOn());
  expect(title('10판 완료!')).toBeVisible();
  await pass(2900);
  expect(cards()).toHaveLength(0);
  await pass(400);
  expect(cards()).toHaveLength(2);
});
it('stays on the map when it opens right after a pick', async () => {
  await open('mixed');
  fireEvent.click(cards()[0]!);
  await pass(200);
  fireEvent.click(mapButtons()[0]!);
  await pass(5000);
  expect(title('내 선택 지도')).toBeVisible();
  fireEvent.click(goOn());
  await pass(300);
  expect(cards()).toHaveLength(2);
  expect(screen.getByText('1 / 10')).toBeVisible();
});
it('opens the map from the sixty-round result and has nothing left to continue', async () => {
  await open('map-full');
  expect(title('내 급지 감각')).toBeVisible();
  // One where every screen has its action, one under the rail.
  expect(mapButtons()).toHaveLength(2);
  expect(mapButtons()[0]).toHaveClass('wcw-button');
  fireEvent.click(mapButtons()[0]!);
  await pass(100);
  expect(title('비교 기록 100')).toBeVisible();
  expect(
    screen.getByRole('button', { name: '내일 다시 할 수 있어요' }),
  ).toBeDisabled();
});
it('gives the introduction no way to the map', async () => {
  await open('mixed', { introduction: true });
  expect(screen.queryByRole('button', { name: '내 선택 지도' })).toBeNull();
});
it('leaves the map for the compact play when the window gets narrow', async () => {
  await open('mixed');
  fireEvent.click(mapButtons()[0]!);
  await pass(100);
  await resize(false);
  expect(screen.queryByRole('region', { name: '비교 기록' })).toBeNull();
  expect(document.querySelector('.worldcup-play')).toBeVisible();
});
