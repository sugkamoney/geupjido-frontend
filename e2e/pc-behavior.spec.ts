import { expect, test, type Page } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  complexRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import type { RankingFilters } from '../src/features/ranking/api/contracts';

/** 12/24 핸드오프 PC 동작: 상세 기준, 목록 스크롤, 기준 전환 효과. 합성 데이터. */
const zones = [
  {
    ...zoneRecord,
    initialTier: 5.1,
    voteTier: 1.4,
    rankingBasis: 'VOTE',
    voteRank: 3,
    voteRankTotal: 91,
  },
  {
    ...zoneRecord,
    id: 'zone-b',
    name: '모으는권역',
    center: { longitude: 127.03, latitude: 37.5 },
  },
];
const city = {
  ...cityRecord,
  bounds: { west: 126.98, south: 37.47, east: 127.05, north: 37.53 },
};
const rankingRow = (index: number) => ({
  zoneId: index % 2 ? 'zone-b' : 'zone-a',
  name: `랭킹 권역 ${index}`,
  cityName: '예시구',
  regionName: '서울특별시',
  rankingBasis: 'VOTE',
  rank: index + 1,
  rankTotal: 27,
  tier: 1.4,
  previousTier: null,
  tierDelta: null,
  movement: 'NONE',
  validVoteCount: 51,
  participantCount: 11,
  crossZoneVoteCount: 21,
});

test.skip(({ isMobile }) => isMobile, 'PC 전용 동작이다.');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route('**/api/v1/rankings/zones*', (route) => {
    const filters = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    ) as RankingFilters;
    // 서울은 두 곳뿐이라 목록이 패널보다 짧다.
    const count = filters.region === 'SEOUL' ? 2 : 30;
    return route.fulfill({
      json: {
        ...responseBody(filters),
        zones: Array.from({ length: count }, (_, index) => rankingRow(index)),
      },
    });
  });
  await page.route('**/api/v1/map/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const zone = zones.find((item) => path.endsWith(`/zones/${item.id}`));
    return route.fulfill({
      json: path.endsWith('/cities')
        ? [city]
        : path.endsWith('/zones')
          ? zones
          : path.endsWith('/complexes')
            ? []
            : path.endsWith('/status')
              ? mapStatusFixture
              : {
                  ...detailRecord,
                  zone,
                  complexes: Array.from({ length: 40 }, (_, index) => ({
                    ...complexRecord,
                    id: `${zone!.id}-${index}`,
                    name: `단지 ${index}`,
                  })),
                },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '구 예시구' }).click();
  await expect(
    page.getByRole('button', { name: '권역 예시권역' }),
  ).toBeVisible();
});

const grade = (page: Page) => page.locator('.ui-grade-card');
const openRanking = async (page: Page) => {
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.getByRole('button', { name: /랭킹 권역 0/ })).toBeVisible();
};

test('a zone opened from the ranking shows the vote basis until the panel closes', async ({
  page,
}) => {
  await openRanking(page);
  await page.getByRole('button', { name: /랭킹 권역 0/ }).click();
  await expect(grade(page)).toHaveText('민심 급지1.4급지가 나온 91곳 중 3위');
  await expect(page.getByText(/초기 급지는 표가 모이기 전/)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '권역 예시권역' }),
  ).toContainText('5.1');
  await page.getByRole('button', { name: '패널 접기' }).click();
  await expect(grade(page)).toHaveText('초기 급지5.110개 권역 중 2위');
  await expect(page.getByText(/초기 급지는 표가 모이기 전/)).toBeVisible();
});

test('ranking keeps its place except for another grade tab', async ({
  page,
}) => {
  await openRanking(page);
  const scroll = page.locator('.ranking-scroll');
  const top = () => scroll.evaluate((node) => node.scrollTop);
  await scroll.evaluate((node) => (node.scrollTop = 30));
  await page.getByLabel('지역', { exact: true }).selectOption('SEOUL');
  await expect(page.getByRole('button', { name: /랭킹 권역/ })).toHaveCount(2);
  expect(await top()).toBe(30);
  // The chip is partly scrolled out; a Playwright click would scroll it back.
  await page
    .getByRole('button', { name: '많이 오른 곳' })
    .dispatchEvent('click');
  await expect(
    page.locator('.ranking-zones[data-stale="false"]'),
  ).toBeVisible();
  expect(await top()).toBe(30);
  await page.getByLabel('지역', { exact: true }).selectOption('ALL');
  await expect(page.getByRole('button', { name: /랭킹 권역/ })).toHaveCount(30);
  expect(await top()).toBe(30);

  await scroll.evaluate((node) => (node.scrollTop = 400));
  await page.getByRole('button', { name: /랭킹 권역 12/ }).click();
  await expect(grade(page)).toBeVisible();
  await page.getByRole('radio', { name: '민심 급지' }).click();
  await page.getByRole('button', { name: '지도 확대', exact: true }).click();
  expect(await top()).toBe(400);
  await page.getByRole('button', { name: /^2급지/ }).click();
  await expect.poll(top).toBe(0);
});

test('the complex list keeps its place on a row press and a basis switch', async ({
  page,
}) => {
  await page.getByRole('button', { name: '권역 예시권역' }).click();
  const list = page.getByLabel('권역 단지 목록');
  const top = () => list.evaluate((node) => node.scrollTop);
  await expect(page.getByRole('button', { name: /목록 단지/ })).toHaveCount(40);
  await list.evaluate((node) => (node.scrollTop = 500));
  const box = (await list.boundingBox())!;
  // The first fully visible row, so the press itself does not scroll.
  await page.mouse.click(box.x + 100, box.y + 80);
  await expect(
    page.locator('.exploration-rank-row[data-selected="true"]'),
  ).toHaveCount(1);
  expect(await top()).toBe(500);
  // The basis note under the grade card leaves and the list grows.
  await page.getByRole('radio', { name: '민심 급지' }).click();
  await expect(page.getByText(/초기 급지는 표가 모이기 전/)).toHaveCount(0);
  await page.waitForTimeout(100);
  expect(await top()).toBe(500);
  await page.getByRole('button', { name: '권역 모으는권역' }).click();
  await expect(
    page.getByRole('heading', { name: '모으는권역', exact: true }),
  ).toBeVisible();
  await expect.poll(top).toBe(0);
});

/** Text and color of one label chip on every frame until 600ms after a click. */
const record = (page: Page, label: string) =>
  page.evaluate(
    ({ label }) =>
      new Promise<{ at: number; text: string; color: string }[]>((resolve) => {
        const chip = document.querySelector(
          `[aria-label="${label}"] .ui-grade-chip`,
        )!;
        const frames: { at: number; text: string; color: string }[] = [];
        document
          .querySelector<HTMLElement>('[role="radio"][aria-label="민심 급지"]')!
          .click();
        const start = performance.now();
        requestAnimationFrame(function step(now) {
          frames.push({
            at: now - start,
            text: chip.textContent!,
            color: getComputedStyle(chip).backgroundColor,
          });
          if (now - start < 600) requestAnimationFrame(step);
          else resolve(frames);
        });
      }),
    { label },
  );

test('switching the basis counts label numbers and fades chip colors', async ({
  page,
}) => {
  const frames = await record(page, '권역 예시권역');
  expect(frames.at(-1)!.text).toBe('1.4');
  const between = frames.filter(
    ({ text }) => Number(text) > 1.4 && Number(text) < 5.1,
  );
  expect(between.length).toBeGreaterThan(2);
  expect(new Set(frames.map(({ color }) => color)).size).toBeGreaterThan(3);
});

test('a label without a grade fades its color but never counts', async ({
  page,
}) => {
  const frames = await record(page, '권역 모으는권역');
  expect(new Set(frames.map(({ text }) => text))).toEqual(new Set(['—']));
  expect(new Set(frames.map(({ color }) => color)).size).toBeGreaterThan(3);
});

test('reduced motion swaps numbers and colors at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frames = await record(page, '권역 예시권역');
  expect(new Set(frames.slice(1).map(({ text }) => text)).size).toBe(1);
  expect(new Set(frames.slice(1).map(({ color }) => color)).size).toBe(1);
  expect(frames.at(-1)!.text).toBe('1.4');
});
