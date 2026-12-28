import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeTopLayer } from '../../../components/app-shell/back-layer';
import { stubViewport } from '../../../test/viewport';
import { fixtures } from '../../map-exploration/fixtures';
import { match, play } from '../play-test-data';
import { createPageSeen } from '../seen-results';
import { createFixtureWorldcupSource, fixtureWorldcupSource } from '../source';
import type { WorldcupPlay } from '../use-live-worldcup';
import { WorldcupScreen } from './worldcup-screen';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const zone = fixtures.zones[0]!;
const show = (
  value: WorldcupPlay,
  scoped = false,
  source = fixtureWorldcupSource,
) => {
  const onClose = vi.fn();
  render(
    <WorldcupScreen
      play={value}
      source={source}
      zone={scoped ? zone : undefined}
      onClose={onClose}
    />,
  );
  return onClose;
};
const left = () => screen.getByRole('button', { name: /왼쪽단지/ });
const right = () => screen.getByRole('button', { name: /오른쪽단지/ });
const button = (name: string) => screen.getByRole('button', { name });
const withLeft = (apartment: object) => {
  const { game, match: value } = match();
  const [first, second] = value.cards;
  return play({
    game,
    match: {
      ...value,
      cards: [
        { ...first, apartment: { ...first.apartment, ...apartment } },
        second,
      ],
    },
  });
};

it('counts the rounds of today above their track', () => {
  show(play({ done: 12 }));
  expect(screen.getByText('아파트 고르기')).toBeVisible();
  expect(screen.getByText('12 / 60판')).toBeVisible();
  expect(screen.getByRole('img', { name: /60판 중 12판/ })).toBeVisible();
});
it('drops the count and the track when the rounds are unknown', () => {
  show(play({ done: undefined }));
  expect(screen.getByText('아파트 고르기')).toBeVisible();
  expect(screen.queryByText(/60판$/)).toBeNull();
  expect(left()).toBeVisible();
});
it('has no close button, no picks board and no way to the map of picks', () => {
  show(play({}));
  expect(screen.queryByRole('button', { name: /닫기/ })).toBeNull();
  expect(screen.queryByText(/담긴|오늘 일반 월드컵/)).toBeNull();
  expect(screen.queryByRole('button', { name: '내 선택 지도' })).toBeNull();
});

describe('a card', () => {
  it('is one button with the name of the window and one line of facts', () => {
    const value = play({});
    show(value);
    expect(left()).toHaveAccessibleName(
      '예시권역 예시구 왼쪽단지, 최근 거래 15.0억, 준공 2005년, 1,000세대, 85제곱미터. 이 단지 고르기',
    );
    expect(left().querySelector('button')).toBeNull();
    expect(left()).toHaveTextContent('최근 거래15.0억');
    expect(screen.getAllByText('2005년 · 1,000세대 · 85m²')[0]).toBeVisible();
    fireEvent.click(left().querySelector('[data-house]')!);
    expect(value.choose).toHaveBeenCalledWith(0);
    fireEvent.click(right());
    expect(value.choose).toHaveBeenCalledWith(1);
  });
  it('leaves missing values out', () => {
    show(
      withLeft({ year: undefined, areaM2: undefined, priceManwon: undefined }),
    );
    expect(left()).toHaveTextContent('최근 거래—');
    expect(left().querySelector('.wcm-facts')).toHaveTextContent(/^1,000세대$/);
  });
  it('shows the tier, its colour and the ratio only after the pick', () => {
    show(play({}));
    expect(left()).toHaveTextContent('?');
    expect(left()).not.toHaveTextContent('초기 급지');
    cleanup();
    show(
      play({
        phase: 'feedback',
        choice: 0,
        ratio: { kind: 'visible', values: [56, 44] },
      }),
    );
    expect(left()).toHaveTextContent('초기 급지4.4');
    expect(left().querySelector('[data-house]')).toHaveAttribute(
      'data-tone',
      '4',
    );
    expect(left()).toHaveTextContent('56%');
    expect(left()).toHaveAttribute('data-picked', 'true');
    expect(left()).toHaveAttribute('aria-pressed', 'true');
    expect(right()).toHaveTextContent('44%');
    expect(right()).toHaveAttribute('data-dimmed', 'true');
  });
  it('makes a name smaller only when it needs a second line', () => {
    const height = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent!.length > 10 ? 56 : 28;
      });
    show(withLeft({ name: '이름이 아주 길어서 두 줄이 되는 단지' }));
    const name = (index: number) =>
      document.querySelectorAll('.wcm-name')[index];
    expect(name(0)).toHaveAttribute('data-long', 'true');
    expect(name(1)).toHaveAttribute('data-long', 'false');
    height.mockRestore();
  });
});

it('says why there is no ratio', () => {
  show(play({ phase: 'feedback', choice: 0, ratio: { kind: 'hidden' } }));
  expect(
    screen.getByText('아직 고른 사람이 적어서 비율은 안 보여요.'),
  ).toBeVisible();
});
it('skips a match and moves on with a tap during the feedback', () => {
  const ready = play({});
  show(ready);
  fireEvent.click(button('둘 다 잘 모르겠어요'));
  expect(ready.choose).toHaveBeenCalledWith('skip');
  cleanup();
  const feedback = play({ phase: 'feedback', choice: 0 });
  show(feedback);
  fireEvent.click(right());
  expect(feedback.proceed).toHaveBeenCalledOnce();
  expect(feedback.choose).not.toHaveBeenCalled();
});
it('puts ten cells in the place of the track for a zone comparison', () => {
  show(play({ done: undefined, ...match(3, [1, 1], 'zone-a') }), true);
  expect(
    screen.getByText('예시권역 단지끼리예요. 하루 60판에서 빠져요.'),
  ).toBeVisible();
  expect(screen.getByText('예시권역 안 단지끼리 붙었어요.')).toBeVisible();
  const cells = [...document.querySelectorAll('.wcw-cells > span')];
  expect(cells.map((cell) => cell.getAttribute('data-state'))).toEqual([
    'picked',
    'picked',
    'current',
    ...Array(7).fill('empty'),
  ]);
  expect(screen.queryByText(/ 60판$/)).toBeNull();
});
it('returns to the map from the end of a zone comparison', () => {
  const onClose = show(play({ phase: 'end', end: 'zone' }), true);
  fireEvent.click(button('지도 보기'));
  expect(onClose).toHaveBeenCalledOnce();
});

describe('without a match to answer', () => {
  it('retries a failed pick next to its cards and a failed match', () => {
    const sending = play({ phase: 'failed', message: '보내지 못했어요.' });
    show(sending);
    expect(screen.getByRole('alert')).toHaveTextContent('보내지 못했어요.');
    expect(left()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button('다시 시도'));
    expect(sending.retry).toHaveBeenCalledOnce();
    cleanup();
    const loading = play({ phase: 'failed', match: undefined });
    show(loading);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '대진을 불러오지 못했어요.',
    );
    fireEvent.click(button('다시 시도'));
    expect(loading.retry).toHaveBeenCalledOnce();
  });
  it('offers another zone and a reload after the daily limit', () => {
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
    fireEvent.click(button('예시구 대안권역 비교하기'));
    expect(empty.alternative).toHaveBeenCalledWith('zone-b');
    cleanup();
    const limit = play({ phase: 'limit', match: undefined, message: '끝.' });
    show(limit);
    expect(screen.getByText('끝.')).toBeVisible();
    fireEvent.click(button('대진 다시 불러오기'));
    expect(limit.retry).toHaveBeenCalledOnce();
  });
  it('says why the match changed', () => {
    show(play({}, { notice: { id: 1, text: '최신 대진이에요.' } }));
    expect(screen.getByText('최신 대진이에요.')).toBeVisible();
  });
});

it('opens the results of today in the track and plays on without them', async () => {
  const read = vi.fn(() => Promise.reject(new Error('offline')));
  const { api } = fixtureWorldcupSource;
  render(
    <WorldcupScreen
      play={play({ done: 31 })}
      source={{ ...fixtureWorldcupSource, api: { ...api, result30: read } }}
      onClose={vi.fn()}
    />,
  );
  await act(async () => {});
  expect(read).toHaveBeenCalledOnce();
  expect(document.querySelector('.wct-thirty')).toHaveTextContent('%');
  expect(left()).toHaveAttribute('aria-disabled', 'false');
});
it('leaves the focus on a tab the visitor has moved to', () => {
  const ready = play({});
  const { rerender } = render(<div />);
  const at = (value: WorldcupPlay) => (
    <>
      <button type="button">랭킹</button>
      <WorldcupScreen
        play={value}
        source={fixtureWorldcupSource}
        onClose={vi.fn()}
      />
    </>
  );
  rerender(at(ready));
  expect(screen.getByRole('heading')).toHaveFocus();
  // jsdom lays nothing out, and a hidden button cannot keep the focus.
  const tab = button('랭킹');
  tab.getClientRects = () => [{}] as unknown as DOMRectList;
  tab.focus();
  rerender(at(play({ ...match(6) })));
  expect(tab).toHaveFocus();
});

it('opens a finished set and a result from the top', async () => {
  const value = play({ done: 59 });
  const { rerender } = render(
    <WorldcupScreen
      play={value}
      source={fixtureWorldcupSource}
      onClose={vi.fn()}
    />,
  );
  const page = document.querySelector('.wcm-page')!;
  page.scrollTop = 120;
  rerender(
    <WorldcupScreen
      play={play({ done: 60, phase: 'end', end: 'sixty', date: '2026-11-20' })}
      source={fixtureWorldcupSource}
      onClose={vi.fn()}
    />,
  );
  expect(page.scrollTop).toBe(0);
  page.scrollTop = 120;
  fireEvent.click(button('내 급지 감각 보기'));
  expect(page.scrollTop).toBe(0);
  await act(async () => {});
});

it('shares the result of sixty rounds after its card', async () => {
  vi.stubGlobal('navigator', { share: vi.fn() });
  show(
    play({ done: 60, phase: 'end', end: 'sixty', date: '2026-11-20' }),
    false,
    createFixtureWorldcupSource('r60'),
  );
  await screen.findByRole('button', { name: '공유하기' });
  const card = document.querySelector('.wcr-card')!;
  expect(card.compareDocumentPosition(button('공유하기'))).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(screen.queryByRole('button', { name: '이미지 저장' })).toBeNull();
  expect(
    button('공유하기').compareDocumentPosition(button('내 선택 지도')),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});
describe('the selection map after sixty rounds', () => {
  const map = () => screen.queryByRole('heading', { name: '내 선택 지도' });
  const result = () => screen.queryByRole('heading', { name: '내 급지 감각' });
  beforeEach(() => {
    stubViewport(390, 844);
  });
  // The layers of the browser history settle after a test.
  afterEach(async () => {
    cleanup();
    await act(() => new Promise<void>((done) => setTimeout(done, 30)));
  });
  async function open() {
    show(
      play({ done: 60, phase: 'end', end: 'sixty', date: '2026-11-20' }),
      false,
      createFixtureWorldcupSource('r60'),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '내 선택 지도' }),
    );
    expect(map()).toBeVisible();
    expect(result()).toBeNull();
    await act(async () => {});
  }
  it('waits for tomorrow and has no button to go back', async () => {
    await open();
    expect(button('내일 다시 할 수 있어요')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /돌아가기|닫기/ })).toBeNull();
  });
  it('returns to the result with the back button of the phone', async () => {
    await open();
    history.back();
    await waitFor(() => expect(result()).toBeVisible());
    expect(map()).toBeNull();
    expect(button('내 선택 지도')).toHaveFocus();
  });
  it.each([
    ['still on its way', () => new Promise<never>(() => {})],
    ['not to be had', () => Promise.reject(new Error('offline'))],
  ])('returns to a result that is %s', async (_, result60) => {
    // jsdom lays nothing out, and a hidden button cannot keep the focus.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    const source = createFixtureWorldcupSource('r60');
    // The celebration comes first for a visitor without the result.
    source.seen = createPageSeen();
    source.api.result60 = result60;
    show(
      play({ done: 60, phase: 'end', end: 'sixty', date: '2026-11-20' }),
      false,
      source,
    );
    fireEvent.click(button('내 급지 감각 보기'));
    await act(async () => {});
    fireEvent.click(button('내 선택 지도'));
    await act(async () => {});
    history.back();
    await waitFor(() => expect(map()).toBeNull());
    // The answer comes after the screen, and must leave the focus alone.
    await act(async () => {});
    expect(result()).toBeVisible();
    expect(button('내 선택 지도')).toHaveFocus();
  });
  it('returns to the result when its tab is pressed again', async () => {
    await open();
    // The tab is outside the screen, and a visitor who pressed it stays there.
    const tab = document.body.appendChild(document.createElement('button'));
    tab.getClientRects = () => [{}] as unknown as DOMRectList;
    tab.focus();
    act(() => void closeTopLayer());
    expect(result()).toBeVisible();
    expect(map()).toBeNull();
    await act(async () => {});
    expect(tab).toHaveFocus();
    tab.remove();
  });
});
