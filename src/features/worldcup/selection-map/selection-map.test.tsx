import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { HistoryItem, HistoryPage, ZoneSelection } from '../api/contracts';
import { fixtureWorldcupSource, type WorldcupSource } from '../source';
import type { ZoneOutlines } from './outlines';
import { SelectionMap } from './selection-map';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-26T03:00:00Z') });
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const zones = {
  nonhyeon: ['논현', '강남구'],
  jongam: ['종암', '성북구'],
  jamsil: ['잠실', '송파구'],
} as const;
type ZoneId = keyof typeof zones;
const side = (zoneId: ZoneId, name: string) => ({
  complexId: `${zoneId}-${name}`,
  name,
  zoneId,
  zoneName: zones[zoneId][0],
  cityName: zones[zoneId][1],
});
function item(
  left: [ZoneId, string],
  right: [ZoneId, string],
  picked: 0 | 1,
  selectedAt = '2026-12-26T01:00:00Z',
): HistoryItem {
  const sides = [side(...left), side(...right)] as const;
  return {
    selectedAt,
    matchType: left[0] === right[0] ? 'WITHIN_ZONE' : 'CROSS_ZONE',
    left: sides[0],
    right: sides[1],
    selectedComplexId: sides[picked].complexId,
  };
}
const page = (
  number: number,
  totalCount: number,
  items: HistoryItem[],
): HistoryPage => ({
  page: number,
  pageSize: 4,
  totalCount,
  totalPages: Math.ceil(totalCount / 4),
  items,
});
const everything = page(1, 100, [
  item(['nonhyeon', '두산위브'], ['jongam', '라센트'], 1),
  item(
    ['jamsil', '파크리오'],
    ['nonhyeon', '아이파크'],
    1,
    '2026-12-25T01:00:00Z',
  ),
  item(['jamsil', '엘스'], ['jamsil', '리센츠'], 0, '2026-12-22T01:00:00Z'),
]);
const ofNonhyeon = page(1, 8, [
  item(['nonhyeon', '두산위브'], ['jongam', '라센트'], 1),
  item(['jamsil', '파크리오'], ['nonhyeon', '아이파크'], 1),
]);
const selections: ZoneSelection[] = [
  {
    zoneId: 'nonhyeon',
    comparisonCount: 130,
    selectionCount: 91,
    selectionRatePercent: 70,
    band: 'AT_LEAST_70',
    hasSelection: true,
  },
  {
    zoneId: 'jongam',
    comparisonCount: 3,
    selectionCount: 3,
    selectionRatePercent: 100,
    band: 'LOW_SAMPLE',
    hasSelection: true,
  },
];
const outlines: ZoneOutlines = {
  width: 2000,
  height: 3400,
  zones: {
    nonhyeon: {
      name: '논현',
      d: 'M0,0 500,0 500,500 0,500z',
      center: [250, 250],
    },
    jongam: {
      name: '종암',
      d: 'M900,0 1400,0 1400,500 900,500z',
      center: [1150, 250],
    },
  },
};
type History = WorldcupSource['api']['history'];
const history = vi.fn<History>();
const selectionMap = vi.fn<WorldcupSource['api']['selectionMap']>();
const loadOutlines = vi.fn<WorldcupSource['outlines']>();
beforeEach(() => {
  history.mockReset();
  history.mockImplementation((_, zoneId) =>
    Promise.resolve(zoneId ? ofNonhyeon : everything),
  );
  selectionMap.mockReset();
  selectionMap.mockResolvedValue(selections);
  loadOutlines.mockReset();
  loadOutlines.mockResolvedValue(outlines);
});
const settle = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
/** Where focus counts. jsdom has no layout: a connected element is shown. */
function inDialog() {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 10, 10),
  ] as unknown as DOMRectList);
  const dialog = document.createElement('dialog');
  dialog.open = true;
  return document.body.appendChild(dialog);
}
async function show(
  props: Partial<Parameters<typeof SelectionMap>[0]> = {},
  container?: HTMLElement,
) {
  const source: WorldcupSource = {
    ...fixtureWorldcupSource,
    api: { ...fixtureWorldcupSource.api, history, selectionMap },
    outlines: loadOutlines,
  };
  const view = (more: typeof props = {}) => (
    <SelectionMap source={source} canContinue {...props} {...more} />
  );
  const { rerender } = render(view(), { container });
  await settle();
  /** A pick that was on its way is saved. */
  return async () => {
    rerender(view({ revision: 'saved' }));
    await settle();
  };
}
/** An answer that comes when the test says so. */
function later<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
const records = () => screen.getByRole('region', { name: '비교 기록' });
const title = () => within(records()).getByRole('heading').textContent;
const rows = () => within(records()).queryAllByRole('listitem');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = async (name: string | RegExp) => {
  fireEvent.click(button(name));
  await settle();
};
const openNonhyeon = () => {
  fireEvent.keyDown(button(/^논현, 비교/), { key: 'Enter' });
};

it('lists the latest rounds with what was picked, where and when', async () => {
  await show();
  expect(title()).toBe('비교 기록 100');
  expect(screen.getByText('최근 100판까지 보여요')).toBeVisible();
  expect(screen.getByText('1 / 25')).toBeVisible();
  expect(history).toHaveBeenCalledExactlyOnceWith(
    1,
    undefined,
    expect.any(AbortSignal),
  );
  const [first, second, third] = rows();
  expect(rows()).toHaveLength(3);
  expect(first).toHaveTextContent('두산위브논현, 강남구');
  expect(first).toHaveTextContent('종암, 성북구');
  expect(first).toHaveTextContent('오늘');
  expect(second).toHaveTextContent('어제');
  expect(third).toHaveTextContent('12월 22일');
  expect(
    rows().map((row) =>
      Array.from(
        row.querySelectorAll('[data-picked="true"]'),
        (name) => name.querySelector('b')?.textContent,
      ),
    ),
  ).toEqual([['라센트'], ['아이파크'], ['엘스']]);
});
it('says when a round was inside one zone and does not open it', async () => {
  await show();
  const within1 = rows()[2]!;
  expect(within1).toHaveTextContent('엘스');
  expect(within1.textContent!.match(/잠실, 같은 권역/g)).toHaveLength(2);
  expect(within(within1).queryByRole('button')).toBeNull();
});
it('opens the records of the zone that was picked', async () => {
  await show();
  await click(/라센트.*종암 기록 보기/);
  expect(history).toHaveBeenLastCalledWith(
    1,
    'jongam',
    expect.any(AbortSignal),
  );
  await click('전체 기록 보기');
  await click(/아이파크.*논현 기록 보기/);
  expect(history).toHaveBeenLastCalledWith(
    1,
    'nonhyeon',
    expect.any(AbortSignal),
  );
  // The map counts every round, the list only the latest hundred.
  expect(title()).toBe('논현 기록 130');
  expect(
    screen.getByText('논현과 다른 권역을 비교한 판만 보여요'),
  ).toBeVisible();
  expect(screen.getByText('1 / 2')).toBeVisible();
  expect(screen.getByText('비교 130판 중 91판 선택')).toBeVisible();
  // Its own rounds lead nowhere new.
  expect(within(rows()[0]!).getByRole('button')).toHaveTextContent('종암');
  expect(within(rows()[1]!).queryByRole('button')).toBeNull();
  await click('전체 기록 보기');
  expect(title()).toBe('비교 기록 100');
  expect(screen.queryByRole('button', { name: '전체 기록 보기' })).toBeNull();
  expect(screen.queryByText('비교 130판 중 91판 선택')).toBeNull();
});
it('opens a zone from the map at its first page', async () => {
  await show();
  await click('다음');
  openNonhyeon();
  await settle();
  expect(history).toHaveBeenLastCalledWith(
    1,
    'nonhyeon',
    expect.any(AbortSignal),
  );
  expect(title()).toBe('논현 기록 130');
});
it('says what fills an empty list and shows no pages', async () => {
  history.mockImplementation((number) => Promise.resolve(page(number, 0, [])));
  await show();
  expect(title()).toBe('비교 기록 0');
  expect(
    screen.getByText('월드컵에서 단지를 고르면 여기에 쌓여요'),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: '다음' })).toBeNull();
  openNonhyeon();
  await settle();
  expect(
    screen.getByText('다른 권역 단지와 비교하면 여기에 쌓여요'),
  ).toBeVisible();
});

it('turns the page and stops at both ends', async () => {
  history.mockImplementation((number) =>
    Promise.resolve(page(number, 7, everything.items)),
  );
  await show();
  expect(button('이전')).toHaveAttribute('aria-disabled', 'true');
  await click('이전');
  expect(history).toHaveBeenCalledOnce();
  await click('다음');
  expect(screen.getByText('2 / 2')).toBeVisible();
  expect(button('다음')).toHaveAttribute('aria-disabled', 'true');
  await click('다음');
  expect(history).toHaveBeenCalledTimes(2);
  await click('이전');
  expect(screen.getByText('1 / 2')).toBeVisible();
});
it('keeps the old list, title and page until the new one is here', async () => {
  await show();
  const next = later<HistoryPage>();
  history.mockReturnValueOnce(next.promise);
  openNonhyeon();
  await settle(300);
  expect(title()).toBe('비교 기록 100');
  expect(rows()).toHaveLength(3);
  expect(screen.getByText('1 / 25')).toBeVisible();
  // The map answers at once.
  expect(screen.getByText('비교 130판 중 91판 선택')).toBeVisible();
  next.resolve(ofNonhyeon);
  await settle();
  expect(title()).toBe('논현 기록 130');
  expect(rows()).toHaveLength(2);
});
it('drops an answer that comes after a newer request', async () => {
  await show();
  const slow = later<HistoryPage>();
  history.mockReturnValueOnce(slow.promise);
  openNonhyeon();
  await settle();
  const signal = history.mock.lastCall![2];
  fireEvent.click(button(/라센트.*종암 기록 보기/));
  await settle();
  expect(signal.aborted).toBe(true);
  expect(title()).toBe('종암 기록 3');
  slow.resolve(ofNonhyeon);
  await settle();
  expect(title()).toBe('종암 기록 3');
});
it('turns two pages for two quick presses', async () => {
  await show();
  history.mockImplementation((number) =>
    Promise.resolve(page(number, 100, everything.items)),
  );
  fireEvent.click(button('다음'));
  fireEvent.click(button('다음'));
  await settle();
  expect(screen.getByText('3 / 25')).toBeVisible();
});

it('says the records are loading only when it takes long', async () => {
  history.mockReturnValueOnce(later<HistoryPage>().promise);
  await show();
  expect(title()).toBe('비교 기록');
  expect(screen.queryByText('기록을 불러오고 있어요.')).toBeNull();
  await settle(400);
  expect(screen.getByText('기록을 불러오고 있어요.')).toBeVisible();
});
it('keeps the map when only the records fail, and reads them again', async () => {
  history.mockRejectedValueOnce(new Error('down'));
  await show();
  expect(screen.getByRole('alert')).toHaveTextContent(
    '기록을 불러오지 못했어요.',
  );
  expect(button(/^논현, 비교/)).toBeVisible();
  await click('다시 시도');
  expect(rows()).toHaveLength(3);
  expect(selectionMap).toHaveBeenCalledOnce();
});
it('can leave a zone whose records fail', async () => {
  await show();
  history.mockRejectedValueOnce(new Error('down'));
  openNonhyeon();
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent(
    '기록을 불러오지 못했어요.',
  );
  expect(rows()).toHaveLength(0);
  expect(screen.queryByRole('button', { name: '다음' })).toBeNull();
  await click('전체 기록 보기');
  expect(title()).toBe('비교 기록 100');
  expect(screen.queryByRole('alert')).toBeNull();
});
it.each([
  ['the counts', selectionMap],
  ['the outlines', loadOutlines],
])('keeps the records when only %s fail', async (_, read) => {
  read.mockRejectedValueOnce(new Error('down'));
  await show();
  expect(screen.getByRole('alert')).toHaveTextContent(
    '지도를 불러오지 못했어요.',
  );
  expect(rows()).toHaveLength(3);
  await click(/아이파크.*논현 기록 보기/);
  expect(rows()).toHaveLength(2);
  await click('다시 시도');
  expect(button(/^논현, 비교/)).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(read).toHaveBeenCalledTimes(2);
  expect(history).toHaveBeenCalledTimes(2);
});
it('counts a zone by its records while the counts are missing', async () => {
  selectionMap.mockRejectedValue(new Error('down'));
  await show();
  await click(/아이파크.*논현 기록 보기/);
  expect(title()).toBe('논현 기록 8');
});

it('continues where it was opened, or waits for tomorrow', async () => {
  const onContinue = vi.fn();
  await show({ onContinue });
  await click('비교 계속하기');
  expect(onContinue).toHaveBeenCalledOnce();
  cleanup();
  await show({ onContinue, canContinue: false });
  expect(button('내일 다시 할 수 있어요')).toBeDisabled();
  expect(screen.queryByRole('button', { name: '비교 계속하기' })).toBeNull();
  cleanup();
  await show();
  expect(
    screen.queryByRole('button', { name: /비교 계속하기|내일 다시/ }),
  ).toBeNull();
});
it('starts at its title and returns there when the pressed record is gone', async () => {
  await show({}, inDialog());
  expect(document.activeElement).toHaveTextContent('내 선택 지도');
  // The button that reached the last page is still there.
  history.mockResolvedValueOnce({ ...everything, page: 25 });
  button('다음').focus();
  await click('다음');
  expect(button('다음')).toHaveAttribute('aria-disabled', 'true');
  expect(button('다음')).toHaveFocus();
  const heading = screen.getByRole('heading', { name: '내 선택 지도' });
  button(/라센트.*종암 기록 보기/).focus();
  await click(/라센트.*종암 기록 보기/);
  expect(heading).toHaveFocus();
  button(/^논현, 비교/).focus();
  openNonhyeon();
  await settle();
  expect(button(/^논현, 비교/)).toHaveFocus();
});
const follows = (first: Element, second: Element) =>
  !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const picture = () =>
  screen.getByRole('group', { name: /^권역마다 지금까지 고른 비율/ });
it('reads the rounds before the map in the window', async () => {
  await show();
  expect(follows(records(), picture())).toBe(true);
  expect(follows(button('다음'), rows()[0]!)).toBe(true);
});
it('reads the map before the rounds on a phone, and the pages after them', async () => {
  await show({ layout: 'stack', onContinue: vi.fn() });
  const heading = screen.getByRole('heading', { name: '내 선택 지도' });
  const order = [
    heading,
    picture(),
    records(),
    rows()[0]!,
    button('다음'),
    button('비교 계속하기'),
  ];
  order.slice(1).forEach((node, i) => {
    expect(follows(order[i]!, node), `${i}`).toBe(true);
  });
});
it('goes back only where there is something to go back to', async () => {
  const onBack = vi.fn();
  await show({ layout: 'stack', onBack });
  await click('내 기록으로 돌아가기');
  expect(onBack).toHaveBeenCalledOnce();
  cleanup();
  await show({ layout: 'stack' });
  expect(screen.queryByRole('button', { name: /돌아가기/ })).toBeNull();
});
it('never answers a held key', async () => {
  await show();
  expect(
    fireEvent.keyDown(button('다음'), { key: 'Enter', repeat: true }),
  ).toBe(false);
  expect(fireEvent.keyDown(button('다음'), { key: 'Enter' })).toBe(true);
});

const newest = item(
  ['nonhyeon', '새 단지'],
  ['jongam', '라센트'],
  0,
  '2026-12-26T02:00:00Z',
);
const grown = (total: number, items: HistoryItem[], number = 1) =>
  page(number, total, [newest, ...items].slice(0, 4));
/** What the server answers after the save. */
function countNewPick() {
  selectionMap.mockResolvedValue(
    selections.map((zone) =>
      zone.zoneId === 'nonhyeon'
        ? { ...zone, comparisonCount: 131, selectionCount: 92 }
        : zone,
    ),
  );
  history.mockImplementation((number, zoneId) =>
    Promise.resolve(
      zoneId
        ? grown(9, ofNonhyeon.items, number)
        : grown(100, everything.items, number),
    ),
  );
}
it('puts a saved pick on top of the list that is open', async () => {
  const save = await show({ revision: 'sending' });
  countNewPick();
  await save();
  expect(rows()[0]).toHaveTextContent('새 단지');
  expect(title()).toBe('비교 기록 100');
  expect(loadOutlines).toHaveBeenCalledOnce();
});
it('keeps the open zone and the focus while it reads a saved pick', async () => {
  const save = await show({ revision: 'sending' }, inDialog());
  const zone = button(/^논현, 비교/);
  zone.focus();
  openNonhyeon();
  await settle();
  countNewPick();
  const next = later<HistoryPage>();
  history.mockReturnValueOnce(next.promise);
  await save();
  await settle(500);
  // The old list stays as it was, not even dimmed.
  expect(rows()).toHaveLength(2);
  expect(document.querySelector('.wcs-page')).toHaveAttribute(
    'data-slow',
    'false',
  );
  next.resolve(grown(9, ofNonhyeon.items));
  await settle();
  expect(title()).toBe('논현 기록 131');
  expect(rows()[0]).toHaveTextContent('새 단지');
  expect(screen.getByText('비교 131판 중 92판 선택')).toBeVisible();
  expect(button(/^논현, 비교/)).toHaveAttribute('aria-current', 'true');
  expect(button(/^논현, 비교/)).toBe(zone);
  expect(zone).toHaveFocus();
});
it('stays on its page when a pick is saved', async () => {
  history.mockImplementation((number) =>
    Promise.resolve(page(number, 100, everything.items)),
  );
  const save = await show({ revision: 'sending' });
  await click('다음');
  countNewPick();
  await save();
  expect(screen.getByText('2 / 25')).toBeVisible();
  expect(history.mock.lastCall!.slice(0, 2)).toEqual([2, undefined]);
  expect(rows()[0]).toHaveTextContent('새 단지');
});
it('shows the zone asked for last when a pick is saved on the way to it', async () => {
  const save = await show({ revision: 'sending' });
  const slow = later<HistoryPage>();
  history.mockReturnValueOnce(slow.promise);
  openNonhyeon();
  await settle();
  countNewPick();
  await save();
  slow.resolve(ofNonhyeon);
  await settle();
  expect(title()).toBe('논현 기록 131');
  expect(rows()[0]).toHaveTextContent('새 단지');
});
it('keeps what it has when reading a saved pick fails', async () => {
  const save = await show({ revision: 'sending' });
  openNonhyeon();
  await settle();
  selectionMap.mockRejectedValue(new Error('down'));
  history.mockRejectedValue(new Error('down'));
  await save();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(title()).toBe('논현 기록 130');
  expect(rows()).toHaveLength(2);
  expect(button(/^논현, 비교/)).toBeVisible();
});
it('goes to its title when a saved pick pushes the focused record away', async () => {
  const save = await show({ revision: 'sending' }, inDialog());
  button(/라센트.*종암 기록 보기/).focus();
  history.mockResolvedValue(page(1, 100, [newest]));
  await save();
  expect(screen.getByRole('heading', { name: '내 선택 지도' })).toHaveFocus();
});
