import { expect, test, type Page } from '@playwright/test';
import { zoneRecord } from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import { routes } from './helpers/live-map';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 863, height: 360 };

test.skip(({ isMobile }) => !isMobile, 'The mobile shell');
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(PORTRAIT);
});

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const box = async (page: Page, selector: string) =>
  (await page.locator(selector).boundingBox())!;
const sheet = (page: Page) => page.locator('.shell-detail');
const ranking = (page: Page) => page.locator('#shell-ranking');
const camera = (page: Page) =>
  page
    .locator('[data-center-lat]')
    .evaluate((node) => [
      node.getAttribute('data-center-lat'),
      node.getAttribute('data-center-lng'),
      node.getAttribute('data-zoom'),
    ]);

/** The real map with a ranking that is longer than the screen. */
async function openMap(page: Page) {
  await routes(page);
  await page.route('**/api/v1/rankings/zones*', (route) =>
    route.fulfill({
      json: {
        ...responseBody(),
        zones: Array.from({ length: 30 }, (_, index) => ({
          zoneId: zoneRecord.id,
          name: `랭킹 권역 ${index}`,
          cityName: '예시구',
          regionName: '서울특별시',
          rankingBasis: 'VOTE',
          rank: index + 1,
          rankTotal: 30,
          tier: 1.4,
          previousTier: null,
          tierDelta: null,
          movement: 'NONE',
          validVoteCount: 51,
          participantCount: 11,
          crossZoneVoteCount: 21,
        })),
      },
    }),
  );
  await page.goto('/');
  await expect(tab(page, '랭킹')).toBeVisible();
}

test('draws the tab bar of the design', async ({ page }) => {
  await openMap(page);
  const nav = await box(page, '.shell-navigation');
  expect(nav).toEqual({ x: 0, y: 844 - 58, width: 390, height: 58 });
  const items = page.locator('.shell-nav-item');
  await expect(items).toHaveText([
    '지도',
    '월드컵',
    '랭킹',
    '리포트',
    '내 기록',
  ]);
  for (const item of await items.all()) {
    const { width, height } = (await item.boundingBox())!;
    expect([width, height]).toEqual([52, 54]);
  }
  const color = (name: string) =>
    page.evaluate((token) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${token})`;
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  await expect(tab(page, '지도')).toHaveCSS(
    'background-color',
    await color('--bg-selected-subtle'),
  );
  await expect(tab(page, '지도')).toHaveCSS(
    'color',
    await color('--action-primary-hover'),
  );
  await expect(tab(page, '랭킹')).toHaveCSS(
    'color',
    await color('--text-secondary'),
  );
});

test('opens a zone above the ranking and returns to the same place', async ({
  page,
}) => {
  await openMap(page);
  await tab(page, '랭킹').tap();
  const area = await box(page, '#shell-ranking');
  expect(area).toEqual({ x: 0, y: 0, width: 390, height: 844 - 58 });
  const row = page.getByRole('button', { name: /랭킹 권역 20/ });
  await row.scrollIntoViewIfNeeded();
  const before = (await row.boundingBox())!.y;
  await row.tap();
  await expect(sheet(page)).toBeVisible();
  await expect(ranking(page)).toBeVisible();
  const detail = await box(page, '.shell-detail');
  expect(detail.y + detail.height).toBe(844 - 58);
  const dim = await box(page, '.shell-dim');
  expect(dim).toEqual({ x: 0, y: 0, width: 390, height: 844 - 58 });

  await page.touchscreen.tap(195, 60);
  await expect(sheet(page)).toHaveCount(0);
  expect((await row.boundingBox())!.y).toBe(before);

  // The back button does the same, and leaves the address alone.
  const address = page.url();
  await row.tap();
  await expect(sheet(page)).toBeVisible();
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(ranking(page)).toBeVisible();
  expect((await row.boundingBox())!.y).toBe(before);
  expect(page.url()).toBe(address);
});

test('keeps the map where it was while another tab is open', async ({
  page,
}) => {
  await openMap(page);
  await expect(page.locator('[data-center-lat]')).toBeVisible();
  const before = await camera(page);
  await tab(page, '랭킹').tap();
  await expect(ranking(page)).toBeVisible();
  await tab(page, '지도').tap();
  await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
  expect(await camera(page)).toEqual(before);
});

test('widens the same screens when the phone is turned', async ({ page }) => {
  await openMap(page);
  await tab(page, '랭킹').tap();
  const row = page.getByRole('button', { name: /랭킹 권역 20/ });
  await row.tap();
  await expect(sheet(page)).toBeVisible();

  await page.setViewportSize(LANDSCAPE);
  await expect(page.locator('html')).toHaveAttribute('data-layout', 'mobile');
  // The shell takes its height from an event that comes after the width.
  await expect
    .poll(() => box(page, '.shell-navigation'))
    .toEqual({
      x: 0,
      y: 360 - 58,
      width: 863,
      height: 58,
    });
  await expect(tab(page, '랭킹')).toHaveAttribute('aria-current', 'page');
  await expect(sheet(page)).toBeVisible();
  const close = page.getByRole('button', { name: '권역 상세 닫기' });
  await expect(close).toBeInViewport({ ratio: 0.9 });

  await page.setViewportSize(PORTRAIT);
  await expect(tab(page, '랭킹')).toHaveAttribute('aria-current', 'page');
  await expect(sheet(page)).toBeVisible();
  await close.tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(row).toBeVisible();
});

test('scrolls the whole ranking when the phone lies on its side', async ({
  page,
}) => {
  await openMap(page);
  await page.setViewportSize(LANDSCAPE);
  await tab(page, '랭킹').tap();
  await expect(page.getByRole('button', { name: /랭킹 권역 0/ })).toBeVisible();
  // The heading and the grades leave, or a single row would be left to see.
  await page.getByRole('button', { name: /랭킹 권역 10/ }).evaluate((node) => {
    node.scrollIntoView({ block: 'end' });
  });
  await expect(
    page.getByRole('button', { name: /랭킹 권역 7/ }),
  ).toBeInViewport({ ratio: 1 });
});

test('keeps clear of the notch and the home indicator', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only CDP can set the safe area.');
  const cdp = await page.context().newCDPSession(page);
  const insets = { left: 47, right: 47, bottom: 21 };
  // Playwright's types do not know this command yet.
  await cdp.send(
    'Emulation.setSafeAreaInsetsOverride' as 'Page.enable',
    { insets } as never,
  );
  await page.setViewportSize(LANDSCAPE);
  await page.goto('/map-exploration/fixtures');
  expect((await box(page, '.shell-navigation')).height).toBe(58 + 21);
  const inside = async (selector: string) => {
    const area = await box(page, selector);
    expect(area.x, selector).toBeGreaterThanOrEqual(47);
    expect(area.x + area.width, selector).toBeLessThanOrEqual(863 - 47);
  };
  await inside('.shell-search-input-row');
  await inside('.exploration-fixture-notice');
  await inside('.shell-map-controls');
  await page
    .getByRole('button', { name: '구 서초구', exact: true })
    .dispatchEvent('click');
  await page
    .getByRole('button', { name: /^권역 / })
    .first()
    .dispatchEvent('click');
  await inside('.shell-detail-header');
  await tab(page, '월드컵').tap();
  await inside('.wcm .wcw-button');
  // The fixtures have no basis switch and no status chip.
  await routes(page);
  await page.goto('/');
  await inside('.shell-search-input-row');
  await inside('.exploration-mobile-bar .map-basis-switch');
  await inside('.exploration-mobile-bar .map-status[data-chip]');
  await tab(page, '랭킹').tap();
  await inside('.ranking-heading');
  await inside('.ranking-tabs');
  await inside('.ranking-controls');
  await tab(page, '리포트').tap();
  await inside('.weekly-report__title');
  await inside('.weekly-report__nav');
  await inside('.weekly-report__row >> nth=0');
  await tab(page, '내 기록').tap();
  await inside('.record-stats');
  await page.getByRole('button', { name: /^60판 결과/ }).tap();
  await inside('.wcm-sheet .wcr-card');
  await inside('.wcm-sheet > .ui-close');
  await page.getByRole('button', { name: '60판 결과 닫기' }).tap();
  await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
  await inside('.wcs-back');
  await inside('.wcs-map');
  await inside('.wcs-record');
});

test('leaves the page, not the worldcup of a shared link, on back', async ({
  page,
}) => {
  await routes(page);
  await page.goto('/design-system');
  await page.goto('/?worldcup=start');
  // A tab like the ranking, so there is nothing to take back first.
  await expect(tab(page, '월드컵')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.wcm')).toBeVisible();
  await expect(page).toHaveURL('/');
  await page.goBack();
  await expect(page).toHaveURL('/design-system');
  await page.goForward();
  await expect(page).toHaveURL('/');
  await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.wcm')).toHaveCount(0);
});

test('needs no second press on back after a sheet was closed', async ({
  page,
}) => {
  await routes(page);
  await page.goto('/design-system');
  await page.goto('/map-exploration/fixtures');
  await page.locator('.shell-search-row input').tap();
  await page.getByRole('button', { name: '검색 닫기' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL('/design-system');
});
