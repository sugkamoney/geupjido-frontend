import { expect, test, type Locator, type Page } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';

/** Synthetic records: one zone switched to the vote basis, one collecting. */
const votedZone = {
  ...zoneRecord,
  id: 'zone-v',
  name: '투표권역',
  center: { longitude: 127.03, latitude: 37.5 },
  voteTier: 1.4,
  rankingBasis: 'VOTE',
  voteRank: 3,
  voteRankTotal: 91,
};
const city = {
  ...cityRecord,
  bounds: { west: 126.98, south: 37.47, east: 127.05, north: 37.53 },
  voteTierZoneCount: 1,
  voteTier: 1.4,
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route('**/api/v1/rankings/**', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  await page.route('**/api/v1/map/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = path.endsWith('/cities')
      ? [city]
      : path.endsWith('/zones')
        ? [zoneRecord, votedZone]
        : path.endsWith('/complexes')
          ? []
          : path.endsWith('/search')
            ? { cities: [], zones: [], complexes: [] }
            : path.endsWith('/status')
              ? mapStatusFixture
              : {
                  ...detailRecord,
                  zone: path.endsWith('zone-v') ? votedZone : zoneRecord,
                  complexes: [],
                };
    await route.fulfill({ json });
  });
});

const switchBox = (page: Page) =>
  page.getByRole('radiogroup', { name: '급지 기준' }).boundingBox();

async function rectOf(locator: Locator) {
  if (!(await locator.count())) return null;
  const box = await locator.first().boundingBox();
  return (
    box && { ...box, right: box.x + box.width, bottom: box.y + box.height }
  );
}

/** The switch overlaps none of the map's other top controls. */
async function expectClear(page: Page) {
  const own = await rectOf(page.getByRole('radiogroup', { name: '급지 기준' }));
  expect(own).not.toBeNull();
  for (const selector of [
    '.shell-search-input-row',
    '.shell-map-controls',
    '.map-status',
    '.shell-detail',
    '.shell-left-panel',
    '.shell-navigation',
  ]) {
    const other = await rectOf(page.locator(selector));
    if (!other || !own) continue;
    const overlaps =
      own.x < other.right &&
      own.right > other.x &&
      own.y < other.bottom &&
      own.bottom > other.y;
    expect(overlaps, `${selector} overlaps the basis switch`).toBe(false);
  }
}

/** Center of the map that the rail and open panels leave, like the map frame. */
async function uncoveredCenter(page: Page) {
  const rights = await page
    .locator('.shell-navigation, .shell-left-panel, .shell-detail')
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => node.getClientRects().length)
        .map((node) => node.getBoundingClientRect().right),
    );
  const width = page.viewportSize()!.width;
  return (Math.max(...rights) + 8 + width) / 2;
}

test('narrow desktop ranking + zone detail stops before the map controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The ranking panel and detail are desktop-only here.');
  await page.setViewportSize({ width: 800, height: 720 });
  await page.goto('/');
  await page.getByRole('button', { name: '구 예시구' }).click();
  await page.getByRole('button', { name: '권역 투표권역' }).click();
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.locator('.shell-left-panel')).toBeVisible();
  const detail = (await rectOf(page.locator('.shell-detail')))!;
  const controls = (await rectOf(page.locator('.shell-map-controls')))!;
  expect(detail.x).toBe(470);
  expect(detail.right).toBeLessThanOrEqual(controls.x - 8);
});

test('basis switch sits top-center of the uncovered map without collisions', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The basis switch is desktop-only.');
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const group = page.getByRole('radiogroup', { name: '급지 기준' });
    await expect(group).toBeVisible();

    // No panel: 16 from the top, centered in the map right of the rail. The
    // narrow layout keeps it beside the search (narrow-desktop.spec.ts).
    await expect.poll(async () => (await switchBox(page))?.y).toBe(16);
    const none = (await switchBox(page))!;
    if (width === 1920)
      expect(
        Math.abs(none.x + none.width / 2 - (await uncoveredCenter(page))),
      ).toBeLessThanOrEqual(1);
    await expectClear(page);

    // Zone detail open.
    await page.getByRole('button', { name: '구 예시구' }).click();
    await page.getByRole('button', { name: '권역 투표권역' }).click();
    await expect(
      page.getByRole('heading', { name: '투표권역', exact: true }),
    ).toBeVisible();
    await expect
      .poll(async () => {
        const box = await switchBox(page);
        return box && box.x > none.x;
      })
      .toBe(true);
    await expectClear(page);
    if (width === 1920) {
      const zone = (await switchBox(page))!;
      expect(zone.y).toBe(16);
      expect(
        Math.abs(zone.x + zone.width / 2 - (await uncoveredCenter(page))),
      ).toBeLessThanOrEqual(1);
    }

    // Ranking panel + zone detail.
    await page.getByRole('button', { name: '랭킹', exact: true }).click();
    await expect(page.locator('.shell-left-panel')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: '투표권역', exact: true }),
    ).toBeVisible();
    await expect
      .poll(async () => {
        const box = await switchBox(page);
        const panel = await rectOf(page.locator('.shell-detail'));
        return !!box && !!panel && box.x > panel.right;
      })
      .toBe(true);
    await expectClear(page);
    if (width === 1920) {
      // Figma 926:2897: switch centred in the uncovered map at y 16 (no level
      // toggle beside search any more), status card kept at its (·, 16) home.
      const both = (await switchBox(page))!;
      expect(both.y).toBe(16);
      expect(
        Math.abs(both.x + both.width / 2 - (await uncoveredCenter(page))),
      ).toBeLessThanOrEqual(1);
      const card = (await page
        .getByRole('button', { name: '초기 급지 지도 상태' })
        .boundingBox())!;
      expect(card.y).toBe(16);
      expect(card.x + card.width).toBe(1904);
    }
  }
});

test('switching to the vote basis updates labels, hover card, detail and status card', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The basis switch is desktop-only.');
  // Reduced motion: the toast appears in place without the slide-in.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/map-exploration');
  await page.getByRole('button', { name: '구 예시구' }).click();
  const voted = page.getByRole('button', { name: '권역 투표권역' });
  await expect(voted).toBeVisible();
  await expect(voted.getByLabel('초기 급지 2.1')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '초기 급지 지도 상태' }),
  ).toBeVisible();

  // An open status popover closes, and the click switches the basis once.
  await page.getByRole('button', { name: '초기 급지 지도 상태' }).click();
  const popover = page.getByRole('region', { name: '초기 급지 상태' });
  await expect(popover).toBeVisible();
  await page.getByRole('radio', { name: '민심 급지' }).click();
  await expect(popover).toBeHidden();
  await expect(page.getByRole('radio', { name: '민심 급지' })).toBeChecked();
  const toast = page.locator('.map-basis-toast');
  await expect(page.getByRole('status').filter({ has: toast })).toHaveText(
    '민심 급지를 보고 있어요회색은 모으는 중이에요',
  );
  const toastBox = (await toast.boundingBox())!;
  const group = (await switchBox(page))!;
  expect(toastBox.y).toBeCloseTo(group.y + group.height + 12, 0);
  expect(toastBox.x + toastBox.width / 2).toBeCloseTo(
    group.x + group.width / 2,
    0,
  );

  await expect(voted.getByLabel('민심 급지 1.4')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '민심 급지 지도 상태' }),
  ).toBeVisible();
  await expect(page.locator('.exploration-fixture-notice')).toContainText(
    '민심 급지 · 서비스 데이터',
  );

  await voted.hover();
  const card = page.getByRole('tooltip');
  await expect(card).toContainText('투표권역예시구');
  await expect(card.locator('[data-active="true"]')).toContainText(
    '민심 급지91곳 중 3위1.4',
  );
  await expect(card.locator('[data-active="false"]')).toContainText(
    '초기 급지10곳 중 2위2.1',
  );
  await expect.poll(async () => (await card.boundingBox())?.width).toBe(240);

  await voted.click();
  const grade = page.locator('.ui-grade-card');
  await expect(grade).toHaveText('민심 급지1.4급지가 나온 91곳 중 3위');
  await expect(page.getByText('투표 점수가 높은 순이에요.')).toBeVisible();

  await page.getByRole('button', { name: '권역 상세 닫기' }).click();
  const collecting = page.getByRole('button', { name: '권역 예시권역' });
  await expect(collecting.getByLabel('민심 급지 모으는 중')).toHaveText('—');
  await collecting.click();
  await expect(grade).toHaveText(
    '민심 급지모으는 중표가 더 모이면 급지가 나와요',
  );
  await expect(
    page.getByText(
      /민심 순위는 표가 모이면 나와요\. 지금은 넓이당 가격이 높은 순이에요\./,
    ),
  ).toBeVisible();

  // The toast leaves after 2.4s; the region stays for later announcements.
  await expect(toast).toBeHidden({ timeout: 4000 });
  await page.getByRole('radio', { name: '민심 급지' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: '초기 급지' })).toBeFocused();
  await expect(page.getByRole('radio', { name: '초기 급지' })).toBeChecked();
  await expect(toast).toHaveText('초기 급지를 보고 있어요');
  await expect(grade).toHaveText('초기 급지2.110곳 중 2위');
  await expect(collecting.getByLabel('초기 급지 2.1')).toBeVisible();
});

test('mobile web keeps the initial basis without a switch', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile web has no basis switch design yet.');
  await page.goto('/');
  await page.getByRole('button', { name: '구 예시구' }).click();
  const voted = page.getByRole('button', { name: '권역 투표권역' });
  await expect(voted.getByLabel('초기 급지 2.1')).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: '급지 기준' })).toHaveCount(
    0,
  );
});
