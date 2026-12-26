import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { fixtures } from '../../map-exploration/fixtures';
import { gameRecord } from '../api/test-data';
import { parseGame } from '../api/validation';
import { fixtureWorldcupSource } from '../source';
import { gameMatch, type WorldcupPlay } from '../use-live-worldcup';
import { WorldcupWindow } from './worldcup-window';

afterEach(cleanup);

const zone = fixtures.zones[0]!;
type Tiers = [number | null, number | null];
/** Rounds 1–4 of a general game pair one zone, 5–10 two zones. */
function match(round = 5, tiers: Tiers = [4.45, 2.1], scope?: string) {
  const game = parseGame(gameRecord(round - 1, scope));
  const value = gameMatch(game, game.matchups[round - 1]!, scope);
  const [left, right] = value.cards;
  return {
    game,
    match: {
      ...value,
      cards: [
        { ...left, initialTier: tiers[0] },
        { ...right, initialTier: tiers[1] },
      ] as const,
    },
  };
}
function play(
  state: Partial<WorldcupPlay['state']>,
  rest: Partial<WorldcupPlay> = {},
): WorldcupPlay {
  return {
    state: { phase: 'ready', done: 4, ...match(), ...state },
    feedback: '',
    notice: undefined,
    choose: vi.fn(),
    retry: vi.fn(),
    alternative: vi.fn(),
    proceed: vi.fn(),
    expire: vi.fn(() => Promise.resolve(true)),
    say: vi.fn(),
    ...rest,
  };
}
const show = (value: WorldcupPlay, scoped = false) => {
  const onClose = vi.fn();
  render(
    <WorldcupWindow
      play={value}
      source={fixtureWorldcupSource}
      zone={scoped ? zone : undefined}
      onClose={onClose}
    />,
  );
  return onClose;
};
const left = () => screen.getByRole('button', { name: /왼쪽단지/ });
const right = () => screen.getByRole('button', { name: /오른쪽단지/ });

it('makes each card one button that names everything it shows', () => {
  const value = play({});
  show(value);
  expect(left()).toHaveAccessibleName(
    '예시권역 예시구 왼쪽단지, 최근 거래 15.0억, 준공 2005년, 1,000세대, 85제곱미터. 이 단지 고르기',
  );
  expect(left().querySelector('button')).toBeNull();
  for (const text of ['최근 거래', '15.0억', '2005년', '1,000', '85m²'])
    expect(left()).toHaveTextContent(text);
  fireEvent.click(left().querySelector('[data-house]')!);
  expect(value.choose).toHaveBeenCalledWith(0);
  fireEvent.click(right());
  expect(value.choose).toHaveBeenLastCalledWith(1);
  fireEvent.click(screen.getByRole('button', { name: '둘 다 잘 모르겠어요' }));
  expect(value.choose).toHaveBeenLastCalledWith('skip');
  // The pick itself never counts as moving on.
  expect(value.proceed).not.toHaveBeenCalled();
});
it('leaves the missing values of a card empty', () => {
  const { match: value, game } = match();
  const [first, second] = value.cards;
  show(
    play({
      game,
      match: {
        ...value,
        cards: [
          {
            ...first,
            apartment: {
              ...first.apartment,
              year: undefined,
              priceManwon: undefined,
              areaM2: undefined,
            },
          },
          second,
        ],
      },
    }),
  );
  expect(left()).toHaveTextContent('최근 거래—');
  expect(left()).toHaveTextContent('준공—');
  expect(left()).toHaveTextContent('면적—');
  expect(left()).not.toHaveTextContent(/undefined|NaN/);
});
it('hides the initial tier until the pick and then shows its number and colour', () => {
  show(play({}));
  expect(left()).toHaveTextContent('?');
  expect(left()).not.toHaveTextContent('초기 급지');
  expect(left()).not.toHaveTextContent('4.4');
  expect(left().querySelector('[data-house]')).not.toHaveAttribute(
    'data-tone',
    '4',
  );
  cleanup();
  show(
    play({
      phase: 'feedback',
      choice: 0,
      ratio: { kind: 'visible', values: [56, 44] },
    }),
  );
  expect(left()).toHaveTextContent('초기 급지4.4');
  expect(left()).not.toHaveTextContent('?');
  expect(left().querySelector('[data-house]')).toHaveAttribute(
    'data-tone',
    '4',
  );
  expect(left()).toHaveTextContent('56%');
  expect(left()).toHaveAttribute('aria-pressed', 'true');
  expect(right()).toHaveTextContent('초기 급지2.1');
  expect(right()).toHaveTextContent('44%');
  expect(right()).toHaveAttribute('aria-pressed', 'false');
});
it('never stands in for an unknown initial tier', () => {
  show(
    play({
      phase: 'feedback',
      choice: 1,
      ratio: { kind: 'visible', values: [56, 44] },
      ...match(5, [null, 2.1]),
    }),
  );
  expect(left()).toHaveTextContent('?');
  expect(left()).not.toHaveTextContent('초기 급지');
  expect(left()).not.toHaveTextContent('2.5');
  expect(left().querySelector('[data-house]')).toHaveAttribute(
    'data-tone',
    'unknown',
  );
  expect(right()).toHaveTextContent('초기 급지2.1');
});
it('says why there is no ratio only when too few visitors picked', () => {
  const few = '아직 고른 사람이 적어서 비율은 안 보여요.';
  show(play({ phase: 'feedback', choice: 0, ratio: { kind: 'hidden' } }));
  expect(screen.getByText(few)).toBeVisible();
  expect(left()).not.toHaveTextContent('%');
  cleanup();
  // A pick recovered after a lost response has no ratio for another reason.
  show(play({ phase: 'feedback', choice: 0, ratio: undefined }));
  expect(screen.queryByText(few)).toBeNull();
});
it('explains each kind of match under the question', () => {
  show(play(match(5)));
  expect(
    screen.getByRole('heading', { name: '둘 중 어디에 살고 싶으세요?' }),
  ).toBeVisible();
  expect(screen.getByText('고른 표는 민심 급지에 반영돼요.')).toBeVisible();
  cleanup();
  show(play(match(1)));
  expect(
    screen.getByText(
      '같은 권역 단지끼리 붙었어요. 둘 중 더 끌리는 단지를 골라 보세요.',
    ),
  ).toBeVisible();
  cleanup();
  show(play(match(1, [1, 1], 'zone-a')), true);
  expect(screen.getByText('예시권역 안 단지끼리 붙었어요.')).toBeVisible();
});
it('counts the set and the next result in the rail', () => {
  show(play({}));
  expect(screen.getByText('하루에 60판까지 할 수 있어요.')).toBeVisible();
  expect(screen.getByText('4 / 10')).toBeVisible();
  expect(screen.getByText('30판 결과까지')).toBeVisible();
  expect(screen.getByText('4 / 30')).toBeVisible();
  const cells = Array.from(document.querySelectorAll('.wcw-cells > span'));
  expect(cells.map((cell) => cell.getAttribute('data-state'))).toEqual([
    ...Array(4).fill('picked'),
    'current',
    ...Array(5).fill('empty'),
  ]);
  expect(cells[4]).toHaveTextContent('5');
});
it('marks the next round only after the pick has left the screen', () => {
  const picked = match(1);
  const game = parseGame(gameRecord(1));
  show(play({ phase: 'feedback', choice: 0, done: 1, ...picked, game }));
  expect(screen.getByText('1 / 10')).toBeVisible();
  expect(document.querySelector('[data-state="current"]')).toBeNull();
  cleanup();
  show(play({ phase: 'ready', done: 1, ...match(2), game }));
  expect(document.querySelector('[data-state="current"]')).toHaveTextContent(
    '2',
  );
});
it('hides the next result when the count of the day is unknown', () => {
  show(play({ done: undefined }));
  expect(screen.getByText('4 / 10')).toBeVisible();
  expect(screen.queryByText(/판 결과까지/)).toBeNull();
});
it('leaves a zone comparison out of the daily goal', () => {
  show(play({ done: undefined, ...match(1, [1, 1], 'zone-a') }), true);
  expect(
    screen.getByText('예시권역 단지끼리예요. 하루 60판에서 빠져요.'),
  ).toBeVisible();
  expect(screen.queryByText(/판 결과까지/)).toBeNull();
});
it('moves on when the window is clicked during the feedback, but not from the close button', () => {
  const value = play({ phase: 'feedback', choice: 0 });
  const onClose = show(value);
  fireEvent.click(screen.getByRole('button', { name: '월드컵 닫기' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(value.proceed).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('heading'));
  expect(value.proceed).toHaveBeenCalledTimes(1);
  fireEvent.click(right());
  expect(value.proceed).toHaveBeenCalledTimes(2);
  expect(value.choose).not.toHaveBeenCalled();
});
it('moves on from the keyboard and ignores a held key', () => {
  const value = play({ phase: 'feedback', choice: 0 });
  show(value);
  const heading = screen.getByRole('heading');
  fireEvent.keyDown(heading, { key: 'Enter', repeat: true });
  expect(value.proceed).not.toHaveBeenCalled();
  // A held key would also press the button again; its default is stopped.
  expect(fireEvent.keyDown(left(), { key: 'Enter', repeat: true })).toBe(false);
  fireEvent.keyDown(heading, { key: 'Enter' });
  fireEvent.keyDown(heading, { key: ' ' });
  expect(value.proceed).toHaveBeenCalledTimes(2);
  // The button turns its own Enter into a click, which moves on once.
  fireEvent.keyDown(left(), { key: 'Enter' });
  expect(value.proceed).toHaveBeenCalledTimes(2);
});
it('locks the cards while a pick is being sent or failed', () => {
  for (const phase of ['pending', 'failed'] as const) {
    const value = play({ phase, choice: 0, message: '보내지 못함' });
    show(value);
    fireEvent.click(left());
    expect(left()).toHaveAttribute('aria-disabled', 'true');
    expect(value.choose).not.toHaveBeenCalled();
    expect(value.proceed).not.toHaveBeenCalled();
    cleanup();
  }
});
it('retries a failed pick next to its cards and a failed match on its own', () => {
  const sending = play({
    phase: 'failed',
    message: '선택 결과를 확인하지 못했어요.',
  });
  show(sending);
  expect(screen.getByRole('alert')).toHaveTextContent(
    '선택 결과를 확인하지 못했어요.',
  );
  expect(left()).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(sending.retry).toHaveBeenCalledTimes(1);
  cleanup();
  const loading = play({
    phase: 'failed',
    match: undefined,
    message: '대진을 불러오지 못했어요.',
  });
  show(loading);
  expect(screen.getByRole('alert')).toHaveTextContent(
    '대진을 불러오지 못했어요.',
  );
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(loading.retry).toHaveBeenCalledTimes(1);
});
it('offers other zones for an empty one and a reload after the daily limit', () => {
  const empty = play({
    phase: 'empty',
    match: undefined,
    message: '이 권역은 비교할 단지가 아직 부족해요.',
    alternatives: [
      {
        zoneId: 'zone-b',
        cityName: '예시구',
        zoneName: '대안권역',
        tier: 2,
        activeComplexCount: 5,
        canStart: true,
      },
    ],
  });
  show(empty, true);
  expect(
    screen.getByText('이 권역은 비교할 단지가 아직 부족해요.'),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: '예시구 대안권역 비교하기' }),
  );
  expect(empty.alternative).toHaveBeenCalledWith('zone-b');
  cleanup();
  show(play({ phase: 'empty', match: undefined, alternatives: [] }), true);
  expect(
    screen.getByText('지금 시작할 수 있는 인접 권역이 없어요.'),
  ).toBeVisible();
  cleanup();
  const limit = play({
    phase: 'limit',
    match: undefined,
    message: '오늘 일반 월드컵을 모두 마쳤어요.',
  });
  show(limit);
  expect(screen.getByText('오늘 일반 월드컵을 모두 마쳤어요.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '대진 다시 불러오기' }));
  expect(limit.retry).toHaveBeenCalledTimes(1);
});
it('shows why the match changed', () => {
  show(play({}, { notice: { id: 1, text: '최신 진행을 다시 불러왔어요.' } }));
  expect(screen.getByText('최신 진행을 다시 불러왔어요.')).toBeVisible();
});

const mapButton = () => screen.getByRole('button', { name: '내 선택 지도' });
const records = () => screen.queryByRole('region', { name: '비교 기록' });
const goOn = () => screen.getByRole('button', { name: '비교 계속하기' });
/** Lets the reads of the selection map finish. */
const settle = () => act(() => new Promise((done) => setTimeout(done, 0)));
it('opens the selection map in place of the rail and comes back to the match', async () => {
  show(play({}));
  fireEvent.click(mapButton());
  await settle();
  expect(records()).toBeVisible();
  expect(screen.queryByText('아파트 고르기')).toBeNull();
  expect(screen.queryByRole('button', { name: /왼쪽단지/ })).toBeNull();
  expect(screen.getByRole('heading', { name: '내 선택 지도' })).toHaveFocus();
  fireEvent.click(goOn());
  expect(records()).toBeNull();
  expect(left()).toBeVisible();
  expect(mapButton()).toHaveFocus();
});
it('opens the map from a zone comparison and returns to it', async () => {
  show(play({ ...match(1, undefined, zone.id), done: undefined }), true);
  fireEvent.click(mapButton());
  await settle();
  // Its rounds are not among the sixty of the day.
  fireEvent.click(goOn());
  expect(screen.getByText(/안 단지끼리 붙었어요/)).toBeVisible();
});
it.each([
  ['sixty rounds are done', { phase: 'end', end: 'thirty', done: 60 }],
  ['the server refused another game', { phase: 'limit', done: undefined }],
] as const)('waits for tomorrow when %s', async (_, state) => {
  show(play({ ...state, match: undefined, date: '2026-12-26' }));
  fireEvent.click(mapButton());
  await settle();
  expect(
    screen.getByRole('button', { name: '내일 다시 할 수 있어요' }),
  ).toBeDisabled();
});
it('leaves the next match alone while the map is open', async () => {
  const value = play({
    phase: 'feedback',
    choice: 0,
    ratio: { kind: 'hidden' },
  });
  show(value);
  fireEvent.click(mapButton());
  await settle();
  const title = screen.getByRole('heading', { name: '내 선택 지도' });
  fireEvent.click(title);
  fireEvent.keyDown(title, { key: 'Enter' });
  fireEvent.keyDown(title, { key: ' ' });
  expect(value.proceed).not.toHaveBeenCalled();
  fireEvent.click(goOn());
  expect(value.proceed).not.toHaveBeenCalled();
  fireEvent.click(document.querySelector('.wcw')!);
  expect(value.proceed).toHaveBeenCalledOnce();
});
it('reads the records again once a pick on its way is saved', async () => {
  const history = vi.spyOn(fixtureWorldcupSource.api, 'history');
  const props = { source: fixtureWorldcupSource, onClose: vi.fn() };
  const { rerender } = render(
    <WorldcupWindow {...props} play={play({ phase: 'pending', choice: 0 })} />,
  );
  fireEvent.click(mapButton());
  await settle();
  expect(history).toHaveBeenCalledOnce();
  for (const phase of ['feedback', 'ready'] as const) {
    rerender(<WorldcupWindow {...props} play={play({ phase, choice: 0 })} />);
    await settle();
  }
  await waitFor(() => expect(history).toHaveBeenCalledTimes(2));
  expect(records()).toBeVisible();
});
it.each(['feedback', 'failed'] as const)(
  'keeps the open zone when a pick on its way ends as %s',
  async (phase) => {
    const { api } = fixtureWorldcupSource;
    const counts = (await api.selectionMap(new AbortController().signal)).map(
      (item, index) =>
        index
          ? item
          : {
              ...item,
              comparisonCount: 5,
              selectionCount: 5,
              selectionRatePercent: 100,
              band: 'AT_LEAST_70' as const,
            },
    );
    vi.spyOn(api, 'selectionMap').mockResolvedValue(counts);
    const props = { source: fixtureWorldcupSource, onClose: vi.fn() };
    const { rerender } = render(
      <WorldcupWindow
        {...props}
        play={play({ phase: 'pending', choice: 0 })}
      />,
    );
    fireEvent.click(mapButton());
    await settle();
    const zone = await screen.findByRole('button', { name: /, 비교 5판/ });
    fireEvent.keyDown(zone, { key: 'Enter' });
    await settle();
    const title = () => records()!.querySelector('h3')!.textContent;
    const opened = title();
    expect(opened).toMatch(/ 기록 5$/);
    rerender(<WorldcupWindow {...props} play={play({ phase, choice: 0 })} />);
    await settle();
    expect(title()).toBe(opened);
    expect(zone).toBeInTheDocument();
  },
);
