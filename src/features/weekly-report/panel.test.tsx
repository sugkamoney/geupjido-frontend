import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { WeeklyReportList } from './contracts';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from './fixtures';
import { mapStatusFixture } from '../map-status/map-status-card.fixture';
import { WeeklyReportPanel } from './panel';

const { first, previous, latest } = weeklyReportDetailFixtures;
const details = [first, previous, latest];

let panelClient: QueryClient | undefined;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function openPanel(
  readList: () => WeeklyReportList | Response,
  readDetail: (id: number) => Response | Promise<Response> = (id) =>
    Response.json(details.find((detail) => detail.reportId === id)),
  readStatus: () => Response | Promise<Response> = () =>
    Response.json(mapStatusFixture),
) {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (path: string) => {
    requests.push(path);
    if (path === '/api/v1/map/status') return readStatus();
    if (path === '/api/v1/reports') {
      const list = readList();
      return list instanceof Response ? list : Response.json(list);
    }
    return readDetail(Number(path.split('/').at(-1)));
  });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0 } },
  });
  panelClient = client;
  const onSelectZone = vi.fn();
  const onSelectCity = vi.fn();
  const onCompare = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <WeeklyReportPanel
        onSelectZone={onSelectZone}
        onSelectCity={onSelectCity}
        onCompare={onCompare}
      />
    </QueryClientProvider>,
  );
  return {
    user: userEvent.setup(),
    requests,
    onSelectZone,
    onSelectCity,
    onCompare,
  };
}

/** Freezes only the clock, so requests still settle on real timers. */
const setNow = (iso: string) =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(iso) });
const caption = () =>
  within(screen.getByRole('navigation', { name: '주차 탐색' })).getByText(
    /지난 리포트|7일에 한 번 업데이트/,
  );

const beforeFirst = (state: WeeklyReportList['state']) => () => ({
  ...weeklyReportListFixtures.COLLECTING,
  state,
});

it.each(['COLLECTING', 'PREPARING'] as const)(
  'introduces the first report with its release date while %s',
  async (state) => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-11-03T12:00:00Z'),
    });
    openPanel(beforeFirst(state));
    await screen.findByText('첫 리포트를 준비하고 있어요');
    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent(
      '급지가 어떻게 바뀌었는지 7일마다 정리해요.',
    );
    expect(notice).toHaveTextContent('공개 예정11월 8일 (일) 오후 9시5일 뒤');
    expect(screen.queryByRole('navigation')).toBeNull();
  },
);

it('says the first report is late without promising an older one', async () => {
  setNow('2026-11-08T12:30:00.001Z');
  openPanel(beforeFirst('DELAYED'));
  await screen.findByText('첫 리포트가 늦어지고 있어요');
  const notice = screen.getByRole('status');
  expect(notice).not.toHaveTextContent('지난 리포트');
  expect(screen.getByRole('region', { name: '지금까지' })).toBeVisible();
});

it('shows progress so far and the closest zones before the first report', async () => {
  openPanel(beforeFirst('COLLECTING'));
  const progress = await screen.findByRole('region', { name: '지금까지' });
  expect(progress).toHaveTextContent('참여한 사람21명');
  expect(progress).toHaveTextContent('모인 표95표');
  expect(progress).toHaveTextContent('민심 급지 나온 곳2곳');
  // One bar for the least-filled condition: cross-zone 16/20 (80%).
  const row = within(
    screen.getByRole('region', { name: '곧 민심 급지가 나오는 권역' }),
  ).getByRole('button', { name: /다른 권역과 16 \/ 20표/ });
  expect(row.querySelector('.ui-vote-progress-count')).toHaveTextContent(
    '다른 권역과 16 / 20표',
  );
  expect(row).not.toHaveTextContent(/50표|10명/);
});

it('hides only the progress numbers when the map status fails', async () => {
  openPanel(
    beforeFirst('COLLECTING'),
    undefined,
    () => new Response(null, { status: 403 }),
  );
  expect(
    await screen.findByText('첫 리포트를 준비하고 있어요'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: '지금까지' })).toBeNull();
  expect(
    screen.getByRole('region', { name: '곧 민심 급지가 나오는 권역' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: '비교하러 가기' })).toBeVisible();
});

it('waits for the progress numbers and draws the first screen in one step', async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const { requests } = openPanel(
    beforeFirst('COLLECTING'),
    undefined,
    async () => {
      await gate;
      return Response.json(mapStatusFixture);
    },
  );
  await vi.waitFor(() => expect(requests).toContain('/api/v1/map/status'));
  expect(screen.getByRole('status')).toHaveTextContent(
    '리포트를 불러오는 중이에요.',
  );
  release();
  expect(await screen.findByText('첫 리포트를 준비하고 있어요')).toBeVisible();
  expect(screen.getByRole('region', { name: '지금까지' })).toBeVisible();
});

it.each([
  ['PREPARING', '이번 리포트를 준비하고 있어요.'],
  ['DELAYED', '11월 29일 리포트가 늦어지고 있어요'],
] as const)(
  'keeps published editions available while %s',
  async (state, status) => {
    setNow('2026-11-29T12:30:00.001Z');
    const { user, requests } = openPanel(() => weeklyReportListFixtures[state]);
    expect(await screen.findByText(latest.summary)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(status);
    await user.click(screen.getByRole('button', { name: '이전 리포트' }));
    expect(await screen.findByText(previous.summary)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(status);
    expect(requests).not.toContain('/api/v1/map/status');
  },
);

it('treats a late report as preparing until 30 minutes have passed', async () => {
  setNow('2026-11-29T12:30:00Z');
  openPanel(() => weeklyReportListFixtures.DELAYED);
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(
    '이번 리포트를 준비하고 있어요.',
  );
  expect(caption()).toHaveTextContent('최신 7일에 한 번 업데이트');
});

it('treats a late first report as preparing until 30 minutes have passed', async () => {
  setNow('2026-11-08T12:30:00Z');
  openPanel(beforeFirst('DELAYED'));
  expect(
    await screen.findByText('첫 리포트를 준비하고 있어요'),
  ).toBeInTheDocument();
});

it.each([
  ['the server already says late', 'DELAYED'],
  ['the list was read before the release time', 'PREPARING'],
] as const)(
  'announces the delay in an open panel when %s',
  async (_, state) => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date('2026-11-29T12:29:00Z'),
    });
    let list: WeeklyReportList = weeklyReportListFixtures[state];
    openPanel(() => list);
    expect(await screen.findByText(latest.summary)).toBeInTheDocument();
    expect(screen.queryByText(/늦어지고 있어요/)).toBeNull();
    list = weeklyReportListFixtures.DELAYED;
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(
      await screen.findByText('11월 29일 리포트가 늦어지고 있어요'),
    ).toBeInTheDocument();
    expect(caption()).toHaveTextContent('지난 리포트');
  },
);

it('shows the new report instead of a delay when it came out meanwhile', async () => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    now: new Date('2026-11-29T12:29:00Z'),
  });
  let list: WeeklyReportList = weeklyReportListFixtures.DELAYED;
  openPanel(() => list);
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  list = {
    ...weeklyReportListFixtures.PUBLISHED,
    expectedReleaseAt: '2026-12-06T12:00:00Z',
  };
  await act(() => vi.advanceTimersByTimeAsync(61_000));
  expect(screen.queryByRole('status')).toBeNull();
  expect(caption()).toHaveTextContent('최신 7일에 한 번 업데이트');
});

it('calls an older edition a past report', async () => {
  const { user } = openPanel(() => weeklyReportListFixtures.PUBLISHED);
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  expect(caption()).toHaveTextContent('최신 7일에 한 번 업데이트');
  await user.click(screen.getByRole('button', { name: '이전 리포트' }));
  expect(await screen.findByText(previous.summary)).toBeInTheDocument();
  expect(caption()).toHaveTextContent(/^지난 리포트$/);
});

it('follows detail links, distinguishes zero from the first edition, and exposes both endpoints', async () => {
  const { user } = openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
    (id) =>
      Response.json(
        id === latest.reportId
          ? { ...latest, previousReportId: first.reportId }
          : id === first.reportId
            ? { ...first, nextReportId: previous.reportId }
            : previous,
      ),
  );
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  const back = screen.getByRole('button', { name: '이전 리포트' });
  const next = screen.getByRole('button', { name: '다음 리포트' });
  expect(next).toHaveAttribute('aria-disabled', 'true');
  await user.click(back);
  expect(await screen.findByText(first.summary)).toBeInTheDocument();
  expect(screen.getByText('비교 대상 없음')).toBeInTheDocument();
  expect(back).toHaveAttribute('aria-disabled', 'true');
  await user.click(next);
  expect(await screen.findByText(previous.summary)).toBeInTheDocument();
  expect(screen.getByText('급지 바뀐 곳').nextElementSibling).toHaveTextContent(
    '0곳',
  );
});

it('recovers separately from a failed list and a failed detail', async () => {
  let failList = true;
  let failDetail = true;
  const { user } = openPanel(
    () =>
      failList
        ? new Response(null, { status: 403 })
        : weeklyReportListFixtures.PUBLISHED,
    () =>
      failDetail ? new Response(null, { status: 404 }) : Response.json(latest),
  );
  expect(screen.getByRole('status')).toHaveTextContent('리포트를 불러오는 중');
  expect(await screen.findByRole('alert')).toHaveTextContent('목록');
  failList = false;
  await user.click(screen.getByRole('button', { name: '목록 다시 시도' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('상세');
  failDetail = false;
  await user.click(screen.getByRole('button', { name: '상세 다시 시도' }));
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
});

it('passes server IDs and the compare action to the host', async () => {
  const { user, onSelectZone, onSelectCity, onCompare } = openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
  );
  const risen = await screen.findByRole('region', { name: '많이 올라간 권역' });
  await user.click(
    within(risen).getByRole('button', { name: /샘플 상승 권역/ }),
  );
  const cities = screen.getByRole('region', { name: '구별로 보면' });
  await user.click(within(cities).getByRole('button', { name: /샘플구/ }));
  await user.click(screen.getByRole('button', { name: '비교하러 가기' }));
  expect(onSelectZone).toHaveBeenCalledWith('fixture-zone-rising');
  expect(onSelectCity).toHaveBeenCalledWith('fixture-city-rising');
  expect(onCompare).toHaveBeenCalledOnce();
  expect(onCompare).toHaveBeenCalledWith(
    screen.getByRole('button', { name: '비교하러 가기' }),
  );
});

it('preserves the server precision of city tier changes and badges', async () => {
  const city = {
    ...latest.cityChanges[0],
    previousAverageTier: 2.91,
    currentAverageTier: 2.92,
    averageTierDelta: 0.01,
    movement: 'DOWN',
  };
  openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
    () => Response.json({ ...latest, cityChanges: [city] }),
  );
  const cities = await screen.findByRole('region', { name: '구별로 보면' });
  const row = within(cities).getByRole('button', { name: /샘플구/ });
  expect(within(row).getByText('2.91 → 2.92')).toBeInTheDocument();
  expect(within(row).getByText('2.92')).toHaveAttribute('data-grade', '2');
});

it('writes city averages with two decimals over their zone count', async () => {
  const city = {
    ...latest.cityChanges[0],
    previousAverageTier: 4.1,
    currentAverageTier: 4.37,
    averageTierDelta: 0.27,
    movement: 'DOWN',
    comparedZoneCount: 3,
  };
  openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
    () => Response.json({ ...latest, cityChanges: [city] }),
  );
  const cities = await screen.findByRole('region', { name: '구별로 보면' });
  const row = within(cities).getByRole('button', { name: /샘플구/ });
  expect(within(row).getByText('4.10 → 4.37')).toBeInTheDocument();
  expect(within(row).getByText('4.37')).toHaveAttribute('data-grade', '4');
  expect(within(row).getByText('권역 3곳')).toBeInTheDocument();
  // The distance to a boundary keeps the digits of the server.
  expect(
    within(
      screen.getByRole('region', { name: '급지가 바뀌기 직전인 권역' }),
    ).getByText(/1급지까지 0\.3$/),
  ).toBeInTheDocument();
});

it('truncates zone tiers to one decimal (디자인 1-2) but keeps city averages', async () => {
  const zone = {
    ...latest.risenZones[0],
    previousTier: 2.15,
    currentTier: 1.97,
  };
  openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
    () => Response.json({ ...latest, risenZones: [zone] }),
  );
  const risen = await screen.findByRole('region', { name: '많이 올라간 권역' });
  const row = within(risen).getAllByRole('button')[0]!;
  expect(within(row).getByText('2.1 → 1.9')).toBeInTheDocument();
  expect(within(row).getByText('1.9')).toHaveAttribute('data-grade', '1');
});

it('draws the first report in one step instead of list, then detail', async () => {
  let release: () => void = () => {};
  const detailGate = new Promise<void>((r) => {
    release = r;
  });
  openPanel(
    () => weeklyReportListFixtures.PUBLISHED,
    async (id) => {
      await detailGate;
      return Response.json(details.find((detail) => detail.reportId === id));
    },
  );
  // List answered, detail still pending: one loading line, no half panel.
  await vi.waitFor(() =>
    expect(screen.queryByText('리포트 상세를 불러오는 중이에요.')).toBeNull(),
  );
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.getByRole('status')).toHaveTextContent(
    '리포트를 불러오는 중이에요.',
  );
  expect(screen.queryByRole('navigation', { name: '주차 탐색' })).toBeNull();
  expect(screen.queryByRole('button', { name: '비교하러 가기' })).toBeNull();
  release();
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: '주차 탐색' })).toBeVisible();
  expect(screen.getByRole('button', { name: '비교하러 가기' })).toBeVisible();
  expect(screen.queryByText('리포트를 불러오는 중이에요.')).toBeNull();
});

it('keeps the drawn panel when a newer latest report arrives', async () => {
  let list: WeeklyReportList = {
    ...weeklyReportListFixtures.PUBLISHED,
    reports: weeklyReportListFixtures.PUBLISHED.reports
      .slice(1)
      .map((report, index) => ({ ...report, latest: index === 0 })),
  };
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const newest = weeklyReportListFixtures.PUBLISHED.reports[0]!.reportId;
  openPanel(
    () => list,
    async (id) => {
      if (id === newest) await gate;
      return Response.json(details.find((detail) => detail.reportId === id));
    },
  );
  expect(await screen.findByText(previous.summary)).toBeInTheDocument();
  list = weeklyReportListFixtures.PUBLISHED;
  await act(() => panelClient!.refetchQueries());
  // The header stays and the new latest loads inside the body.
  expect(
    await screen.findByText('리포트 상세를 불러오는 중이에요.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: '주차 탐색' })).toBeVisible();
  expect(screen.queryByText('리포트를 불러오는 중이에요.')).toBeNull();
  release();
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
});

it('draws the first report in one step after a failed list is retried', async () => {
  let failList = true;
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const requested = vi.fn();
  const { user } = openPanel(
    () =>
      failList
        ? new Response(null, { status: 403 })
        : weeklyReportListFixtures.PUBLISHED,
    async (id) => {
      requested(id);
      await gate;
      return Response.json(details.find((detail) => detail.reportId === id));
    },
  );
  const retry = await screen.findByRole('button', { name: '목록 다시 시도' });
  failList = false;
  await user.click(retry);
  // The list has arrived once its latest detail is requested.
  await vi.waitFor(() =>
    expect(requested).toHaveBeenCalledWith(latest.reportId),
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    '리포트를 불러오는 중이에요.',
  );
  expect(screen.queryByRole('navigation', { name: '주차 탐색' })).toBeNull();
  release();
  expect(await screen.findByText(latest.summary)).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: '주차 탐색' })).toBeVisible();
});
