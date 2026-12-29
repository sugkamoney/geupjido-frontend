import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  complexRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../src/features/weekly-report/fixtures';
import { latest, report, routes } from './helpers/live-map';
import { fontsLoaded } from './helpers/map-layout';

test.skip(({ isMobile }) => !isMobile, 'The lists of a phone');
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
});

const box = async (target: Locator) => (await target.boundingBox())!;
const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const rankingPanel = (page: Page) => page.locator('.ranking-panel');
const reportPanel = (page: Page) => page.locator('.weekly-report');
const sheet = (page: Page) => page.locator('.shell-detail');
const showOnMap = (page: Page) =>
  page.getByRole('button', { name: '지도에서 보기' });
const rankedRow = (page: Page, index: number) =>
  page.getByRole('button', { name: new RegExp(`랭킹 권역 ${index}(?!\\d)`) });
const risenRow = (page: Page) =>
  page
    .getByRole('region', { name: '많이 올라간 권역' })
    .getByRole('button', { name: /리포트 상승 권역/ });
const place = (panel: Locator) => panel.evaluate((node) => node.scrollTop);
const scrollTo = (panel: Locator, top: number) =>
  panel.evaluate((node, value) => {
    node.scrollTop = value;
  }, top);

/** The real map with a ranking of 30 zones, and 3 for a region or a sort. */
async function openMap(page: Page) {
  const requests = await routes(page);
  await page.route('**/api/v1/rankings/zones*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    const region = query.get('region') ?? 'ALL';
    const sort = query.get('sort') ?? 'CURRENT';
    const short = region !== 'ALL' || sort !== 'CURRENT';
    return route.fulfill({
      json: {
        ...responseBody(),
        region,
        sort,
        tab: query.get('tab') ?? 'GRADE_1',
        gradeCounts: [1, 2, 3, 4, 5].map((grade) => ({ grade, count: 30 })),
        zones: Array.from({ length: short ? 3 : 30 }, (_, index) => ({
          zoneId: zoneRecord.id,
          name: `랭킹 권역 ${index}`,
          cityName: '예시구',
          regionName: '서울특별시',
          rankingBasis: 'VOTE',
          rank: index + 1,
          rankTotal: 30,
          tier: Number(query.get('tab')?.at(-1) ?? 1) + 0.4,
          previousTier: null,
          tierDelta: null,
          movement: 'NONE',
          validVoteCount: 51,
          participantCount: 11,
          crossZoneVoteCount: 21,
        })),
      },
    });
  });
  await page.goto('/');
  await expect(tab(page, '랭킹')).toBeVisible();
  return requests;
}
async function openRanking(page: Page) {
  const requests = await openMap(page);
  await tab(page, '랭킹').tap();
  await expect(rankedRow(page, 0)).toBeVisible();
  return requests;
}
async function openReport(page: Page) {
  const requests = await openMap(page);
  await tab(page, '리포트').tap();
  await expect(risenRow(page)).toBeAttached();
  return requests;
}

test('puts both lists where the design has them', async ({ page }) => {
  await openRanking(page);
  const ranking = rankingPanel(page);
  expect(await box(ranking)).toEqual({ x: 0, y: 0, width: 390, height: 786 });
  const title = await box(ranking.getByRole('heading', { name: '랭킹' }));
  expect([title.x, title.y, title.height]).toEqual([20, 16, 30]);
  const grades = await box(ranking.getByRole('group', { name: '급지' }));
  expect([grades.x, grades.y, grades.width]).toEqual([20, 114, 350]);
  const sorts = await box(ranking.getByRole('group', { name: '정렬' }));
  expect([sorts.x, sorts.y, sorts.height]).toEqual([20, 202, 32]);
  const first = await box(rankedRow(page, 0));
  expect([first.x, first.y, first.width]).toEqual([20, 246, 350]);

  await tab(page, '리포트').tap();
  await expect(tab(page, '리포트')).toHaveAttribute('aria-current', 'page');
  await expect(ranking).toHaveCount(0);
  const panel = reportPanel(page);
  await expect(panel.getByText(latest.summary)).toBeVisible();
  expect(await box(panel)).toEqual({ x: 0, y: 0, width: 390, height: 786 });
  const heading = await box(panel.getByRole('heading', { name: '리포트' }));
  expect([heading.x, heading.y, heading.height]).toEqual([20, 16, 30]);
  const weeks = await box(panel.getByRole('navigation', { name: '주차 탐색' }));
  // Flush under the title, with the 8 between them inside it.
  expect(weeks).toEqual({ x: 0, y: 54, width: 390, height: 62 });
  const earlier = await box(panel.getByRole('button', { name: '이전 리포트' }));
  expect([earlier.x, earlier.width]).toEqual([20, 32]);
});

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [390, 664],
  [390, 844],
  [863, 360],
] as const)
  test(`keeps both lists inside ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openRanking(page);
    for (const name of ['랭킹', '리포트']) {
      await tab(page, name).tap();
      const panel = name === '랭킹' ? rankingPanel(page) : reportPanel(page);
      await expect(
        name === '랭킹' ? rankedRow(page, 29) : risenRow(page),
      ).toBeAttached();
      expect(
        await panel.evaluate((node) => node.scrollWidth - node.clientWidth),
      ).toBe(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      // The last line is reached above the tab bar.
      await scrollTo(panel, 100_000);
      const last = panel.getByRole('button').last();
      await expect(last).toBeInViewport({ ratio: 1 });
      const area = await box(last);
      expect(area.y + area.height).toBeLessThanOrEqual(height - 58);
    }
  });

test('keeps the sorts and the region on one line at 360', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openRanking(page);
  const sorts = await box(page.getByRole('group', { name: '정렬' }));
  const region = await box(page.locator('.ranking-region'));
  expect(sorts.y + sorts.height / 2).toBe(region.y + region.height / 2);
  expect(region.x + region.width).toBeLessThanOrEqual(340);
});

test('keeps the longest condition of a collecting zone inside 360', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openRanking(page);
  await page.route('**/rankings/zones*tab=COLLECTING*', (route) =>
    route.fulfill({
      json: {
        ...responseBody(),
        tab: 'COLLECTING',
        zones: [
          {
            zoneId: zoneRecord.id,
            name: '검단신도시서부',
            cityName: '예시구',
            regionName: '서울특별시',
            rankingBasis: 'INITIAL',
            rank: 100,
            rankTotal: 282,
            tier: 3.6,
            previousTier: null,
            tierDelta: null,
            movement: 'NONE',
            validVoteCount: 46,
            participantCount: 10,
            crossZoneVoteCount: 15,
          },
        ],
      },
    }),
  );
  await page.getByRole('button', { name: /^모으는 중/ }).tap();
  const row = page.getByRole('button', { name: /다른 권역과 15 \/ 20표/ });
  await expect(row).toBeVisible();
  await fontsLoaded(page);
  const area = await box(row);
  expect([area.x, area.width, area.height]).toEqual([20, 320, 55]);
  const name = await box(row.locator('.ranking-zone-name'));
  expect(name.x).toBe(28);
  const chip = await box(row.getByLabel('민심 급지 모으는 중'));
  expect(chip.x + chip.width).toBeCloseTo(332, 0);
  const votes = await box(row.locator('.ranking-progress'));
  expect(chip.x - votes.x - votes.width).toBeCloseTo(8, 0);
  expect(await row.evaluate((node) => node.scrollWidth)).toBe(320);
});

/** Scrolls a list by 300: `pinned` stays where it is and `leaving` leaves. */
async function scrollUnder(
  panel: Locator,
  pinned: Locator[],
  leaving: Locator[],
) {
  await fontsLoaded(panel.page());
  const places = () => Promise.all(pinned.map(box));
  const before = await places();
  await expect(panel).not.toHaveAttribute('data-scrolled');
  await scrollTo(panel, 300);
  expect(await place(panel)).toBe(300);
  await expect(panel).toHaveAttribute('data-scrolled');
  expect(await places()).toEqual(before);
  for (const part of leaving) await expect(part).not.toBeInViewport();
}
/** The first line of the screen where something that scrolls is on top. */
const pinnedHeight = (panel: Locator) =>
  panel.evaluate((node) => {
    const fixed =
      '.ranking-heading, .weekly-report__title, .weekly-report__nav';
    const covered = (y: number) =>
      [4, 0.3, 0.5, 0.7].every((x) =>
        document
          .elementFromPoint(x < 1 ? node.clientWidth * x : x, y + 0.5)
          ?.closest(fixed),
      );
    let y = 0;
    while (covered(y)) y++;
    return y;
  });

test('leaves only the title when the ranking is scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await openRanking(page);
  const panel = rankingPanel(page);
  await scrollUnder(
    panel,
    [panel.getByRole('heading', { name: '랭킹', exact: true })],
    [
      panel.getByRole('group', { name: '급지' }),
      panel.getByRole('group', { name: '정렬' }),
    ],
  );
  expect(await pinnedHeight(panel)).toBe(54);
});

for (const [width, height] of [
  [360, 640],
  [390, 664],
  [863, 360],
] as const)
  test(`leaves the title and the week when the report is scrolled at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openReport(page);
    const panel = reportPanel(page);
    const weeks = panel.getByRole('navigation', { name: '주차 탐색' });
    await scrollUnder(
      panel,
      [panel.getByRole('heading', { name: '리포트', exact: true }), weeks],
      [panel.getByText(latest.summary)],
    );
    expect(await pinnedHeight(panel)).toBe(116);
    await expect(weeks).toHaveCSS('box-shadow', / 0px 1px 0px 0px$/);
    // What gets the focus stops under both.
    await scrollTo(panel, 100_000);
    await risenRow(page).focus();
    expect((await box(risenRow(page))).y).toBeGreaterThanOrEqual(116);
  });

test('pins the week over the notice of a report in preparation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await openMap(page);
  await page.route('**/api/v1/reports', (route) =>
    route.fulfill({ json: weeklyReportListFixtures.PREPARING }),
  );
  await page.clock.setFixedTime('2026-11-28T12:00:00Z');
  await tab(page, '리포트').tap();
  const panel = reportPanel(page);
  const notice = panel.locator('.weekly-report__notice');
  await expect(notice).toContainText('이번 리포트를 준비하고 있어요.');
  await expect(risenRow(page)).toBeAttached();
  const weeks = panel.getByRole('navigation', { name: '주차 탐색' });
  expect((await box(weeks)).y).toBe(54);
  expect((await box(notice)).y).toBe(116);
  await scrollUnder(panel, [weeks], [notice]);
  expect(await pinnedHeight(panel)).toBe(116);
});

test('pins only the title before the first report', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 360 });
  await page.clock.setFixedTime('2026-11-03T12:00:00Z');
  await openMap(page);
  await page.route('**/api/v1/reports', (route) =>
    route.fulfill({
      json: {
        ...weeklyReportListFixtures.COLLECTING,
        collectingZones: Array.from({ length: 10 }, (_, index) => ({
          ...weeklyReportListFixtures.COLLECTING.collectingZones[0]!,
          zoneId: `zone-${index}`,
        })),
      },
    }),
  );
  await tab(page, '리포트').tap();
  const panel = reportPanel(page);
  const first = panel.locator('.weekly-report__first');
  await expect(first).toBeVisible();
  expect((await box(first)).y).toBe(62);
  await scrollUnder(
    panel,
    [panel.getByRole('heading', { name: '리포트', exact: true })],
    [first],
  );
  expect(await pinnedHeight(panel)).toBe(54);
  await expect(panel).toHaveCSS('scroll-padding-top', '54px');
});

test('keeps the place for a sort and a region, and starts a grade at its top', async ({
  page,
}) => {
  await openRanking(page);
  const panel = rankingPanel(page);
  await scrollTo(panel, 120);
  await page.getByRole('button', { name: '많이 오른 곳' }).tap();
  await expect(rankedRow(page, 3)).toHaveCount(0);
  await expect(rankedRow(page, 2)).toBeAttached();
  expect(await place(panel)).toBe(120);
  const region = panel.getByRole('combobox', { name: '지역' });
  await region.selectOption('SEOUL');
  await expect(region).toHaveValue('SEOUL');
  await expect(rankedRow(page, 2)).toBeAttached();
  expect(await place(panel)).toBe(120);
  await page.getByRole('button', { name: /^2급지/ }).tap();
  await expect.poll(() => place(panel)).toBe(0);
});

test('starts another week at the top', async ({ page }) => {
  await openMap(page);
  const previous = weeklyReportDetailFixtures.previous;
  await page.route(`**/api/v1/reports/${previous.reportId}`, (route) =>
    route.fulfill({ json: previous }),
  );
  await tab(page, '리포트').tap();
  await expect(risenRow(page)).toBeAttached();
  const panel = reportPanel(page);
  await scrollTo(panel, 40);
  await page.getByRole('button', { name: '이전 리포트' }).tap();
  await expect(panel.getByText(previous.summary)).toBeAttached();
  expect(await place(panel)).toBe(0);
});

test('opens a zone of the report above it, with its votes', async ({
  page,
}) => {
  await openReport(page);
  const panel = reportPanel(page);
  await risenRow(page).scrollIntoViewIfNeeded();
  const before = await place(panel);
  await risenRow(page).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(panel).toBeVisible();
  const area = await box(sheet(page));
  expect([area.y, area.height]).toEqual([414, 372]);
  await expect(page.locator('.zone-grade-tile')).toContainText('민심 급지');
  await expect(page.getByText(/^초기 급지는 표가 모이기 전/)).toHaveCount(0);
  // Figma 1395:910: 102 under the top of the sheet, 12 above the grade.
  const button = await box(showOnMap(page));
  expect([button.x, button.y - area.y, button.height]).toEqual([16, 102, 28]);
  const tile = await box(page.locator('.zone-grade-tile'));
  expect(tile.y - button.y).toBe(40);

  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(panel).toBeVisible();
  expect(await place(panel)).toBe(before);
});

for (const list of ['랭킹', '리포트'] as const)
  test(`shows a zone of the ${list} on the map`, async ({ page }) => {
    await openMap(page);
    await tab(page, list).tap();
    await (list === '랭킹' ? rankedRow(page, 20) : risenRow(page)).tap();
    await page.getByRole('button', { name: '상세 펼치기' }).tap();
    await showOnMap(page).tap();

    await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
    await expect(
      page
        .getByRole('radiogroup', { name: '급지 기준' })
        .getByRole('radio', { checked: true }),
    ).toHaveText('민심');
    await expect(page.locator('.zone-grade-tile')).toContainText('민심 급지');
    await expect(
      page.getByRole('button', { name: '상세 펼치기' }),
    ).toBeVisible();
    expect((await box(sheet(page))).height).toBe(372);
    await expect(showOnMap(page)).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: '권역 상세 닫기' }),
    ).toBeFocused();

    // The zone stands in the middle of what the sheet leaves of the map.
    const label = page.getByRole('button', {
      name: `권역 ${detailRecord.zone.name}`,
      exact: true,
    });
    await expect(label).toBeInViewport({ ratio: 1 });
    const frame = await page
      .locator('[data-frame]')
      .evaluate(
        (node) =>
          JSON.parse(node.getAttribute('data-frame')!) as Record<
            'x' | 'y' | 'width' | 'height',
            number
          >,
      );
    await expect
      .poll(async () => {
        const area = await box(label);
        return Math.abs(area.x + area.width / 2 - (frame.x + frame.width / 2));
      })
      .toBeLessThanOrEqual(2);
    const area = await box(label);
    expect(area.y).toBeGreaterThanOrEqual(frame.y);
    expect(area.y + area.height).toBeLessThanOrEqual(frame.y + frame.height);

    const address = page.url();
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
    await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
    expect(page.url()).toBe(address);
  });

test('comes back to the zone after a complex of its sheet moved the map', async ({
  page,
}) => {
  await openRanking(page);
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        complexes: [
          {
            ...complexRecord,
            id: 'far',
            name: '먼 단지',
            location: { longitude: 127.3, latitude: 37.6 },
          },
        ],
      },
    }),
  );
  await rankedRow(page, 0).tap();
  await page.getByRole('button', { name: '목록 단지 먼 단지' }).tap();
  await showOnMap(page).tap();
  await expect(
    page.getByRole('button', {
      name: `권역 ${detailRecord.zone.name}`,
      exact: true,
    }),
  ).toBeInViewport({ ratio: 1 });
});

test('has no way to the map in a sheet that the map opened', async ({
  page,
}) => {
  await openMap(page);
  await page.getByRole('button', { name: '구 예시구', exact: true }).tap();
  await page.getByRole('button', { name: '권역 예시권역', exact: true }).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(showOnMap(page)).toHaveCount(0);
});

test('offers a zone that the map no longer has once more', async ({ page }) => {
  // On its side the sheet is 182 high: the failure is the first thing in it.
  await page.setViewportSize({ width: 863, height: 360 });
  await openReport(page);
  let gone = true;
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    gone
      ? route.fulfill({ status: 404, json: { code: 'ZONE_NOT_FOUND' } })
      : route.fulfill({ json: detailRecord }),
  );
  await risenRow(page).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(
    sheet(page).getByText('권역 정보를 불러오지 못했어요.'),
  ).toBeInViewport({ ratio: 1 });
  await expect(sheet(page).getByText(/준비하고 있어요/)).toHaveCount(0);
  await expect(showOnMap(page)).toHaveCount(0);
  const retry = sheet(page).getByRole('button', { name: '다시 불러오기' });
  await expect(retry).toBeInViewport({ ratio: 1 });
  gone = false;
  await retry.tap();
  await expect(
    sheet(page).getByRole('heading', { name: detailRecord.zone.name }),
  ).toBeVisible();
  await expect(page.locator('.zone-grade-tile')).toContainText('민심 급지');
  await expect(showOnMap(page)).toBeVisible();
});

test('says in view that a zone of the ranking did not load', async ({
  page,
}) => {
  await openRanking(page);
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({ status: 500 }),
  );
  const row = rankedRow(page, 20);
  await row.scrollIntoViewIfNeeded();
  const before = await box(row);
  await row.tap();
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole('button', { name: '권역 다시 시도' }),
  ).toBeInViewport({ ratio: 1 });
  expect(await box(row)).toEqual(before);
});

test('presses nothing in the report that only moves the covered map', async ({
  page,
}) => {
  await openReport(page);
  const cities = page.getByRole('region', { name: '구별로 보면' });
  await expect(cities).toContainText(report.cityChanges[0]!.cityName);
  await expect(cities.getByRole('button')).toHaveCount(0);
});

for (const state of ['COLLECTING', 'DELAYED'] as const)
  test(`shows the ${state} report on a phone`, async ({ page }) => {
    await page.clock.setFixedTime(
      state === 'DELAYED' ? '2026-11-29T12:31:00Z' : '2026-11-03T12:00:00Z',
    );
    await openMap(page);
    await page.route('**/api/v1/reports', (route) =>
      route.fulfill({ json: weeklyReportListFixtures[state] }),
    );
    await tab(page, '리포트').tap();
    const panel = reportPanel(page);
    const notice = panel.getByText(
      state === 'DELAYED'
        ? '11월 29일 리포트가 늦어지고 있어요'
        : '첫 리포트를 준비하고 있어요',
    );
    await expect(notice).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate((node) => node.scrollWidth - node.clientWidth),
    ).toBe(0);
    const compare = panel.getByRole('button', { name: '비교하러 가기' });
    await scrollTo(panel, 100_000);
    await expect(compare).toBeInViewport({ ratio: 1 });
  });

test('offers the report again after a failure', async ({ page }) => {
  await openMap(page);
  let failing = true;
  await page.route('**/api/v1/reports', (route) =>
    failing
      ? route.fulfill({ status: 500 })
      : route.fulfill({ json: weeklyReportListFixtures.PUBLISHED }),
  );
  await tab(page, '리포트').tap();
  const retry = page.getByRole('button', { name: '목록 다시 시도' });
  await expect(retry).toBeInViewport({ ratio: 1, timeout: 15_000 });
  failing = false;
  await retry.tap();
  await expect(reportPanel(page).getByText(latest.summary)).toBeVisible();
});
