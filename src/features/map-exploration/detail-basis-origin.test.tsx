import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveExplorationPage } from './live-page';
import { FixtureMapAdapter } from './fixture-adapter';
import { createMapApi } from './api/client';
import { parseCities, parseZoneDetail, parseZones } from './api/validation';
import { cityRecord, detailRecord, zoneRecord } from './api/test-data';
import { responseBody } from '../ranking/api/test-data';
import type { RankingFilters } from '../ranking/api/contracts';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../weekly-report/fixtures';

const { latest } = weeklyReportDetailFixtures;
const voted = {
  ...zoneRecord,
  id: 'zone-v',
  name: '투표권역',
  center: { longitude: 127.03, latitude: 37.5 },
  voteTier: 1.4,
  rankingBasis: 'VOTE',
  voteRank: 3,
  voteRankTotal: 91,
};
const VOTE_CARD = '민심 급지1.4급지가 나온 91곳 중 3위';
const INITIAL_CARD = '초기 급지2.110곳 중 2위';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains('map-basis-switch')
        ? new DOMRect(0, 0, 160, 44)
        : new DOMRect(0, 0, 1000, 800);
    },
  );
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('/api/v1/rankings/zones?'))
      return Response.json({
        ...responseBody(
          Object.fromEntries(
            new URLSearchParams(url.split('?')[1]),
          ) as RankingFilters,
        ),
        zones: [
          {
            zoneId: voted.id,
            name: '랭킹 권역',
            cityName: '예시구',
            regionName: '서울특별시',
            rankingBasis: 'VOTE',
            rank: 1,
            rankTotal: 27,
            tier: 1.4,
            previousTier: null,
            tierDelta: null,
            movement: 'NONE',
            validVoteCount: 51,
            participantCount: 11,
            crossZoneVoteCount: 21,
          },
        ],
      });
    if (url === '/api/v1/reports')
      return Response.json(weeklyReportListFixtures.PUBLISHED);
    if (url.startsWith('/api/v1/reports/'))
      return Response.json({
        ...latest,
        risenZones: [
          {
            ...latest.risenZones[0]!,
            zoneId: voted.id,
            zoneName: '리포트 권역',
          },
        ],
      });
    return new Response(null, { status: 503 });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function start() {
  const map = new FixtureMapAdapter();
  map.center({ lat: 37.5, lng: 127.015 }, 13);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <LiveExplorationPage
        api={{
          ...createMapApi(),
          cities: async () => parseCities([cityRecord]),
          zones: async () => parseZones([zoneRecord, voted]),
          zone: async () =>
            parseZoneDetail({ ...detailRecord, zone: voted, complexes: [] }),
        }}
        createAdapter={() => map}
      />
    </QueryClientProvider>,
  );
  // First labels wait for the 200ms viewport timer and the request.
  await screen.findByRole(
    'button',
    { name: '권역 투표권역' },
    { timeout: 3000 },
  );
}

const card = () => document.querySelector('.ui-grade-card');
const menu = (name: string) =>
  screen.getByRole('button', { name, exact: true } as { name: string });
async function openFromList(panel: '랭킹' | '리포트') {
  fireEvent.click(menu(panel));
  fireEvent.click(
    await screen.findByRole('button', { name: /(랭킹|리포트) 권역/ }),
  );
  await waitFor(() => expect(card()).toBeInTheDocument());
}

it.each(['랭킹', '리포트'] as const)(
  'shows the vote basis for a zone opened from the %s while labels follow the switch',
  async (panel) => {
    await start();
    await openFromList(panel);
    expect(card()).toHaveTextContent(VOTE_CARD);
    expect(screen.queryByText(/초기 급지는 표가 모이기 전/)).toBeNull();
    expect(screen.getAllByLabelText('초기 급지 2.1')).toHaveLength(2);
  },
);

it('returns the detail to the map basis when the list panel closes', async () => {
  await start();
  await openFromList('랭킹');
  fireEvent.click(menu('패널 접기'));
  expect(card()).toHaveTextContent(INITIAL_CARD);
  expect(
    screen.getByText('초기 급지는 표가 모이기 전 서비스가 처음 매긴 급지예요.'),
  ).toBeVisible();
});

/** Every way out of the ranking panel. Its own menu does not close it. */
const closings = {
  'the handle': () => fireEvent.click(menu('패널 접기')),
  'the map menu': () => fireEvent.click(menu('지도')),
  Escape: () =>
    fireEvent.keyDown(document.getElementById('shell-ranking')!, {
      key: 'Escape',
    }),
  'the worldcup panel': () => fireEvent.click(menu('월드컵')),
};

it.each([
  ['the handle', '랭킹'],
  ['the handle', '리포트'],
  ['the map menu', '랭킹'],
  ['Escape', '랭킹'],
  ['the worldcup panel', '랭킹'],
] as const)(
  'keeps the map basis after closing by %s and opening the %s again',
  async (closing, panel) => {
    await start();
    await openFromList('랭킹');
    closings[closing]();
    expect(card()).toHaveTextContent(INITIAL_CARD);
    fireEvent.click(menu(panel));
    const row = await screen.findByRole('button', {
      name: /(랭킹|리포트) 권역/,
    });
    expect(card()).toHaveTextContent(INITIAL_CARD);
    // Only another press in the list brings the vote basis back.
    fireEvent.click(row);
    await waitFor(() => expect(card()).toHaveTextContent(VOTE_CARD));
  },
);

it('keeps the vote basis when one list panel replaces the other', async () => {
  await start();
  await openFromList('랭킹');
  // Every value the card shows on the way, not only the last one.
  const seen = new Set<string | null>();
  const observer = new MutationObserver(() => seen.add(card()!.textContent));
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  for (const panel of ['리포트', '랭킹']) {
    fireEvent.click(menu(panel));
    await screen.findByRole('button', { name: new RegExp(`${panel} 권역`) });
  }
  observer.disconnect();
  expect(seen).toEqual(new Set([VOTE_CARD]));
});

it('follows the map basis when the same zone is picked on the map', async () => {
  await start();
  await openFromList('랭킹');
  fireEvent.click(menu('권역 투표권역'));
  expect(card()).toHaveTextContent(INITIAL_CARD);
});

it('keeps the vote basis when the switch goes back to the initial basis', async () => {
  await start();
  fireEvent.click(screen.getByRole('radio', { name: '민심 급지' }));
  await openFromList('랭킹');
  fireEvent.click(screen.getByRole('radio', { name: '초기 급지' }));
  expect(card()).toHaveTextContent(VOTE_CARD);
});
