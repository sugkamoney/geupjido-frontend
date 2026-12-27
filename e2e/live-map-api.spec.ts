import { expect, test } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
  complexRecord,
  searchRecord,
} from '../src/features/map-exploration/api/test-data';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route('**/api/v1/map/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const body = path.endsWith('/cities')
      ? [cityRecord]
      : path.endsWith('/zones')
        ? [zoneRecord]
        : path.endsWith('/complexes')
          ? [pinRecord]
          : path.endsWith('/search')
            ? url.searchParams.get('q') === '없는검색'
              ? { cities: [], zones: [], complexes: [] }
              : searchRecord
            : path.endsWith('/status')
              ? mapStatusFixture
              : detailRecord;
    await route.fulfill({ json: body });
  });
});

test('live map status uses the design widths and supports dismissal', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The state card is desktop-only.');
  const trigger = page.getByRole('button', { name: '초기 급지 지도 상태' });
  const summary = page.locator('.map-status-summary');
  const panel = page.getByRole('region', { name: '초기 급지 상태' });

  for (const [path, width, height] of [
    // The 256 card, then the 44 chip of the narrow desktop layout.
    ['/', 1920, 1080],
    ['/map-exploration', 1280, 720],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    await expect(summary).toContainText(
      width === 1920 ? '초기 급지 5 / 6곳' : '초기 급지',
    );
    const collapsed = async () => {
      const box = await summary.boundingBox();
      return width === 1920 ? box?.width : box?.height;
    };
    const design = width === 1920 ? 256 : 44;
    await expect.poll(collapsed).toBe(design);

    await trigger.press('Enter');
    await expect(panel).toBeVisible();
    await expect.poll(async () => (await panel.boundingBox())?.width).toBe(440);
    await expect.poll(collapsed).toBe(design);
    const transparentAreaHitsMap = await panel.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      return !!document
        .elementFromPoint(bounds.left + 16, bounds.top - 24)
        ?.closest('.exploration-map');
    });
    expect(transparentAreaHitsMap).toBe(true);
    await panel.focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page.getByRole('combobox', { name: '지역 검색' }).click();
    await expect(panel).toBeHidden();
    await expect(
      page.getByRole('combobox', { name: '지역 검색' }),
    ).toBeFocused();
  }
});

test('live map status retries independently of the map', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The state card is desktop-only.');
  let statusRequests = 0;
  await page.route('**/api/v1/map/status', (route) => {
    statusRequests += 1;
    return statusRequests <= 2
      ? route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } })
      : route.fulfill({ json: mapStatusFixture });
  });
  // The full card retries in place; the narrow chip retries from its popover.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  const summary = page.locator('.map-status-summary');
  await expect(summary).toContainText('지도 상태를 불러오지 못했어요');
  expect(statusRequests).toBe(2);

  await summary.getByRole('button', { name: '다시 불러오기' }).click();
  await expect(summary).toContainText('5 / 6곳');
  await expect(
    summary.getByRole('button', { name: '초기 급지 지도 상태' }),
  ).toBeFocused();
  expect(statusRequests).toBe(3);
});

test('short desktop scrolls the popover and keeps the summary in place', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The state card is desktop-only.');
  await page.setViewportSize({ width: 1280, height: 225 });
  await page.goto('/');
  const summary = page.locator('.map-status-summary');
  await expect(summary).toHaveText('초기 급지');
  // The summary is 1px taller in the fallback font; compare after web fonts load.
  await page.evaluate(() => document.fonts.ready);
  const trigger = summary.getByRole('button', { name: '초기 급지 지도 상태' });
  await trigger.click();
  const panel = page.getByRole('region', { name: '초기 급지 상태' });
  const summaryBounds = await summary.boundingBox();
  await expect
    .poll(() => panel.evaluate((node) => node.scrollHeight - node.clientHeight))
    .toBeGreaterThan(0);

  await panel.hover();
  await page.mouse.wheel(0, 1000);
  await expect
    .poll(() =>
      panel.evaluate(
        (node) => node.scrollHeight - node.clientHeight - node.scrollTop,
      ),
    )
    .toBeLessThanOrEqual(1);
  expect(await summary.boundingBox()).toEqual(summaryBounds);
  await panel.press('Escape');
  await expect(trigger).toBeFocused();
});

test('map status returns collapsed after the slot loses placement', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The state card is desktop-only.');
  await page.goto('/');
  const trigger = page.getByRole('button', { name: '초기 급지 지도 상태' });
  const panel = page.getByRole('region', { name: '초기 급지 상태' });
  await trigger.click();
  await panel.focus();
  await expect(panel).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 140 });
  await expect(trigger).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();
});

test('map and viewport updates preserve manual list scrolling after selection', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/v1/map/complexes?*', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        complexes: Array.from({ length: 30 }, (_, index) => ({
          ...complexRecord,
          id: `scroll-${index}`,
          name: `스크롤 단지 ${index}`,
        })),
      },
    }),
  );
  await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('예시권역');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  if (isMobile)
    await page
      .getByRole('button', { name: '상세 펼치기', exact: true })
      .click();
  const selected = page.getByRole('button', {
    name: '목록 단지 스크롤 단지 0',
    exact: true,
  });
  await selected.click();
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  const list = page.locator(
    isMobile ? '.shell-detail-body' : '.shell-panel-list',
  );
  await expect
    .poll(() => list.evaluate((node) => node.scrollHeight - node.clientHeight))
    .toBeGreaterThan(500);
  await list.evaluate((node) => {
    node.scrollTop = 500;
  });
  const updated = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/map/zones',
  );
  if (isMobile)
    await page.getByRole('region', { name: '지도', exact: true }).press('+');
  else
    await page.getByRole('button', { name: '지도 확대', exact: true }).click();
  await updated;
  await expect(
    page.getByRole('region', { name: '지도', exact: true }),
  ).toHaveAttribute('data-zoom', '13.5');
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await list.evaluate((node) => node.scrollTop)).toBe(500);
});

test('existing map uses server search, real detail and list selection on desktop and mobile', async ({
  page,
  isMobile,
}) => {
  let statusRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/map/status') {
      statusRequests += 1;
    }
  });
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        complexes: [{ ...complexRecord, location: pinRecord.location }],
      },
    }),
  );
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: '구 예시구', exact: true }),
  ).toBeVisible();
  const field = page.getByRole('combobox', { name: '지역 검색' });
  await field.fill('예시');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '예시권역', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(
      isMobile ? '.zone-grade-tile p' : '.ui-grade-card .ui-grade-title',
    ),
  ).toHaveText(isMobile ? '초기 급지 · 2급지' : '초기 급지');
  const row = page.getByRole('button', {
    name: '목록 단지 예시단지',
    exact: true,
  });
  if (isMobile && !(await row.isVisible())) {
    await page
      .getByRole('button', { name: '상세 펼치기', exact: true })
      .click();
  }
  await row.click();
  await expect(
    page.getByRole('button', { name: '지도 단지 예시단지', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-selected-polygon]')).toHaveAttribute(
    'fill-rule',
    'evenodd',
  );
  await expect(
    page.getByRole('button', { name: '이 권역 단지 비교하기' }),
  ).toBeEnabled();
  // A server apartment result has only a zoneId reference, not a complete Zone.
  await field.fill('예시단지');
  await page
    .getByRole('option', { name: '예시단지 예시구 예시권역', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: '지도 단지 예시단지', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('heading', { name: '예시권역', exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await field.fill('a'.repeat(81));
  await expect(field).toHaveValue('a'.repeat(80));
  await field.fill('없는검색');
  await expect(
    page.getByText("'없는검색'에 맞는 권역, 구, 단지가 없어요"),
  ).toBeVisible();
  // The card on a desktop, the chip on a phone.
  expect(statusRequests).toBe(1);
});

test('missing initial tier keeps a neutral detail card instead of the first tier gradient', async ({
  page,
  isMobile,
}) => {
  await page.route('**/api/v1/map/search?*', (route) =>
    route.fulfill({
      json: {
        cities: [],
        complexes: [],
        zones: [{ ...zoneRecord, initialTier: null, initialRank: null }],
      },
    }),
  );
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        zone: { ...zoneRecord, initialTier: null, initialRank: null },
      },
    }),
  );
  await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('예시권역');
  await page.getByRole('option').first().click();
  // The small tile of a phone has no room for the words.
  const card = page.locator(
    isMobile ? '.zone-grade-tile-value' : '.ui-grade-card',
  );
  await expect(card).toContainText(isMobile ? '—' : '정보 없음');
  const colors = await card.evaluate((node) => {
    const probe = document.createElement('div');
    probe.style.background = 'var(--map-grade-1)';
    document.body.append(probe);
    const firstTierColor = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      firstTierColor,
      gradient: getComputedStyle(node, '::before').backgroundImage,
      background: getComputedStyle(node).backgroundColor,
    };
  });
  expect(colors.gradient).not.toContain(colors.firstTierColor);
  expect(colors.background).not.toBe(colors.firstTierColor);
});

test('initial API failure offers retry and does not silently show fixture cities', async ({
  page,
}) => {
  await page.route('**/api/v1/map/cities', (route) =>
    route.fulfill({
      status: 503,
      json: { code: 'UNAVAILABLE', message: 'internal' },
    }),
  );
  await page.goto('/map-exploration');
  await expect(
    page.getByText('지도 데이터를 불러오지 못했어요.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '구 강남구', exact: true }),
  ).toHaveCount(0);
  await page.route('**/api/v1/map/cities', (route) =>
    route.fulfill({ json: [cityRecord] }),
  );
  await page.getByRole('button', { name: '다시 불러오기' }).click();
  await expect(
    page.getByRole('button', { name: '구 예시구', exact: true }),
  ).toBeVisible();
});

test('detail coordinates move the map without viewport pins; null rows keep selection and camera', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/v1/map/complexes?*', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        complexes: [
          { ...complexRecord, location: pinRecord.location },
          {
            ...complexRecord,
            id: 'unlocated',
            name: '위치 미확인 단지',
            location: null,
          },
        ],
      },
    }),
  );
  await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('예시권역');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  if (isMobile)
    await page
      .getByRole('button', { name: '상세 펼치기', exact: true })
      .click();
  const missing = page.getByRole('button', {
    name: '목록 단지 위치 미확인 단지',
    exact: true,
  });
  const map = page.getByRole('region', { name: '지도', exact: true });
  const before = await map.getAttribute('data-zoom');
  await missing.click();
  await expect(missing).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/이 단지의 위치 정보가 없어/)).toBeVisible();
  await expect(map).toHaveAttribute('data-zoom', before!);
  await expect(
    page.getByRole('button', { name: '지도 단지 위치 미확인 단지' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: '목록 단지 예시단지', exact: true })
    .click();
  await expect(map).toHaveAttribute('data-zoom', '15');
  await expect(
    page.getByRole('button', { name: '지도 단지 예시단지', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
