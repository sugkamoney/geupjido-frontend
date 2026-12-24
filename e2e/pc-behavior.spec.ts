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
  await expect(grade(page)).toHaveText('초기 급지5.110곳 중 2위');
  await expect(page.getByText(/초기 급지는 표가 모이기 전/)).toBeVisible();
  // Opening the panel again changes nothing until a row is pressed.
  await openRanking(page);
  await expect(grade(page)).toHaveText('초기 급지5.110곳 중 2위');
  await page.getByRole('button', { name: /랭킹 권역 0/ }).click();
  await expect(grade(page)).toHaveText('민심 급지1.4급지가 나온 91곳 중 3위');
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

  // The note over the collecting list leaves and returns with each load.
  await page.getByRole('button', { name: /^모으는 중/ }).click();
  const note = page.locator('.ranking-note');
  await expect(note).toBeVisible();
  await scroll.evaluate((node) => (node.scrollTop = 200));
  await page.getByLabel('지역', { exact: true }).selectOption('SEOUL');
  await expect(page.getByRole('button', { name: /랭킹 권역/ })).toHaveCount(2);
  await page.getByLabel('지역', { exact: true }).selectOption('ALL');
  await expect(page.getByRole('button', { name: /랭킹 권역/ })).toHaveCount(30);
  expect(await top()).toBe(200);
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
  // The list's ResizeObserver runs before the second frame.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await top()).toBe(500);
  await page.getByRole('button', { name: '권역 모으는권역' }).click();
  await expect(
    page.getByRole('heading', { name: '모으는권역', exact: true }),
  ).toBeVisible();
  await expect.poll(top).toBe(0);
});

const chip = (page: Page, label: string) =>
  page.getByRole('button', { name: label }).locator('.ui-grade-chip');

/** Stops the page's timers and animation frames; runFor moves them. */
const freeze = async (page: Page) => {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
};

/** 0.45s and 1 - (1 - t)^3, from the PC HTML. */
const DURATION = 450;
const eased = (from: number, to: number, at: number) =>
  from + (to - from) * (1 - (1 - at / DURATION) ** 3);

/**
 * Switches to the vote basis and reads the chip's fades at set times instead
 * of on live frames, so a slow machine reads the same colors.
 */
const fades = (page: Page, label: string, times: number[]) =>
  chip(page, label).evaluate(async (node, times) => {
    document
      .querySelector<HTMLElement>('[role="radio"][aria-label="민심 급지"]')!
      .click();
    // React renders the click in a microtask, before the next frame.
    for (let turn = 0; turn < 10; turn++) await null;
    const animations = node.getAnimations() as CSSTransition[];
    animations.forEach((animation) => animation.pause());
    return {
      properties: animations.map((item) => item.transitionProperty).sort(),
      colors: times.map((time) => {
        animations.forEach((animation) => (animation.currentTime = time));
        return getComputedStyle(node)
          .backgroundColor.match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number);
      }),
    };
  }, times);

test('switching the basis counts label numbers for 0.45s', async ({ page }) => {
  await freeze(page);
  const number = chip(page, '권역 예시권역');
  await expect(number).toHaveText('5.1');
  await page.getByRole('radio', { name: '민심 급지' }).click();
  let elapsed = 0;
  for (const at of [80, 160, 320]) {
    await page.clock.runFor(at - elapsed);
    elapsed = at;
    // One frame (16ms) and the rounding to one decimal.
    const slack = eased(5.1, 1.4, at - 17) - eased(5.1, 1.4, at) + 0.05;
    const shown = Number(await number.textContent());
    expect(Math.abs(shown - eased(5.1, 1.4, at)), `${at}ms`).toBeLessThan(
      slack + 0.001,
    );
  }
  await page.clock.runFor(DURATION - elapsed + 34);
  await expect(number).toHaveText('1.4');
});

test('switching the basis fades chip colors on the same curve', async ({
  page,
}) => {
  const { properties, colors } = await fades(page, '권역 예시권역', [
    0,
    150,
    300,
    DURATION,
  ]);
  // Both grades write in white, so only the background fades.
  expect(properties).toEqual(['background-color']);
  const [from, early, late, to] = colors as number[][];
  expect(from).not.toEqual(to);
  for (const [at, color] of [
    [150, early!],
    [300, late!],
  ] as const)
    color.forEach((channel, index) =>
      expect(
        Math.abs(channel - eased(from![index]!, to![index]!, at)),
        `${at}ms`,
      ).toBeLessThanOrEqual(2),
    );
});

test('a label without a grade fades its color but never counts', async ({
  page,
}) => {
  await freeze(page);
  const { properties, colors } = await fades(page, '권역 모으는권역', [
    0,
    150,
    DURATION,
  ]);
  expect(properties).toEqual(['background-color', 'color']);
  expect(new Set(colors.map(String)).size).toBe(3);
  for (let frame = 0; frame < 6; frame++) {
    expect(await chip(page, '권역 모으는권역').textContent()).toBe('—');
    await page.clock.runFor(100);
  }
});

test('reduced motion swaps numbers and colors at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freeze(page);
  const { properties } = await fades(page, '권역 예시권역', []);
  expect(properties).toEqual([]);
  expect(await chip(page, '권역 예시권역').textContent()).toBe('1.4');
});
