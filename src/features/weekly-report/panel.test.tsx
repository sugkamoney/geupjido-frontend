import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { WeeklyReportList } from './contracts';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from './fixtures';
import { WeeklyReportPanel } from './panel';

const { first, previous, latest } = weeklyReportDetailFixtures;
const details = [first, previous, latest];

let panelClient: QueryClient | undefined;

afterEach(() => vi.unstubAllGlobals());

function openPanel(
  readList: () => WeeklyReportList | Response,
  readDetail: (id: number) => Response | Promise<Response> = (id) =>
    Response.json(details.find((detail) => detail.reportId === id)),
) {
  vi.stubGlobal('fetch', async (path: string) => {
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
  return { user: userEvent.setup(), onSelectZone, onSelectCity, onCompare };
}

it.each([
  ['COLLECTING', '첫 리포트를 위해 표를 모으고 있어요.'],
  ['PREPARING', '이번 리포트를 준비하고 있어요.'],
  ['DELAYED', '이번 리포트 공개가 지연되고 있어요.'],
] as const)(
  'shows %s and collection requirements before the first publication',
  async (state, status) => {
    openPanel(() => ({ ...weeklyReportListFixtures.COLLECTING, state }));
    expect(await screen.findByText(status)).toBeInTheDocument();
    const collection = screen.getByRole('region', { name: '표를 모으는 중' });
    // One bar for the least-filled condition: cross-zone 16/20 (80%).
    const row = within(collection).getByRole('button', {
      name: /권역 간 유효표 16 \/ 20표/,
    });
    expect(row.querySelector('.ui-vote-progress-count')).toHaveTextContent(
      '16 / 20표',
    );
    expect(within(collection).queryByRole('progressbar')).toBeNull();
    expect(within(collection).queryByText(/50표|10명/)).toBeNull();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  },
);

it.each(['PREPARING', 'DELAYED'] as const)(
  'keeps published editions available while %s',
  async (state) => {
    const { user } = openPanel(() => weeklyReportListFixtures[state]);
    expect(await screen.findByText(latest.summary)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '이전 리포트' }));
    expect(await screen.findByText(previous.summary)).toBeInTheDocument();
  },
);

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
