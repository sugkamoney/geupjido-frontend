import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  complexRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import { routes } from './helpers/live-map';

test.skip(({ isMobile }) => !isMobile, 'The map of a phone');
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
});

const box = async (target: Locator) => (await target.boundingBox())!;
const basis = (page: Page) =>
  page.getByRole('radiogroup', { name: '급지 기준' });
const search = (page: Page) =>
  page.locator('.shell-search-row .ui-search-field');
const chip = (page: Page) => page.getByRole('button', { name: /지도 상태$/ });
const fit = (page: Page) =>
  page.getByRole('button', { name: '지도 전체 보기' });
const level = (page: Page) =>
  page.getByRole('group', { name: '지도 표시 단위' });
const sheet = (page: Page) => page.locator('.shell-detail');
const body = (page: Page) => page.locator('#shell-detail-body');
const row = (page: Page, index: number) =>
  page.getByRole('button', { name: `목록 단지 단지 ${index}`, exact: true });

async function openMap(page: Page) {
  const requests = await routes(page);
  await page.route('**/api/v1/map/zones/zone-a', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        complexes: Array.from({ length: 30 }, (_, index) => ({
          ...complexRecord,
          id: index === 20 ? 'complex-a' : `complex-${index}`,
          name: `단지 ${index}`,
          // At the zoom of a chosen complex these two are 93px apart.
          location:
            index === 10 || index === 20
              ? { longitude: 127.14 - index / 2500, latitude: 37.5 }
              : null,
        })),
      },
    }),
  );
  await page.goto('/');
  await expect(basis(page)).toBeVisible();
  return requests;
}

async function openZone(page: Page) {
  await page.getByRole('button', { name: '구 예시구', exact: true }).tap();
  await page.getByRole('button', { name: '권역 예시권역', exact: true }).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(row(page, 0)).toBeAttached();
}

/** A finger that goes down on the target and up `by` pixels away. */
async function swipe(target: Locator, by: number) {
  await target.evaluate((node, dy) => {
    const { left, top, width } = node.getBoundingClientRect();
    const at = { clientX: left + width / 4, clientY: top + 8 };
    const send = (type: string, y: number) =>
      node.dispatchEvent(
        new PointerEvent(type, {
          ...at,
          clientY: at.clientY + y,
          bubbles: true,
          pointerId: 1,
          pointerType: 'touch',
        }),
      );
    node.setPointerCapture = () => {};
    send('pointerdown', 0);
    send('pointermove', dy);
    send('pointerup', dy);
  }, by);
}

test('puts the controls where the design has them', async ({ page }) => {
  await openMap(page);
  const near = (value: number, wanted: number) =>
    expect(
      Math.abs(value - wanted),
      `${value} is ${wanted}`,
    ).toBeLessThanOrEqual(1);
  const tabs = 844 - 58;
  const field = await box(search(page));
  expect(field).toEqual({ x: 16, y: 8, width: 192, height: 44 });
  await expect(page.getByPlaceholder('권역, 구, 단지 검색')).toBeVisible();
  const both = await box(basis(page));
  near(both.x, 216);
  expect([both.y, both.height]).toEqual([8, 44]);
  near(both.width, 158);
  const status = await box(chip(page));
  near(status.x, 16);
  near(status.height, 44);
  near(status.y + status.height, tabs - 12);
  await expect(chip(page)).toHaveText('초기 급지');
  const all = await box(fit(page));
  expect(all).toEqual({ x: 334, y: tabs - 56, width: 40, height: 40 });
  expect(await box(level(page))).toEqual({
    x: 334,
    y: tabs - 56 - 88,
    width: 40,
    height: 80,
  });
  for (const name of ['지도 확대', '지도 축소', /투표하러 가기/])
    await expect(page.getByRole('button', { name })).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 640 });
  await expect.poll(async () => (await box(search(page))).width).toBe(162);
  await expect(page.getByPlaceholder('권역, 단지 검색')).toBeVisible();
  near((await box(basis(page))).x, 186);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test('changes the basis of the labels and says so', async ({ page }) => {
  await openMap(page);
  await expect(basis(page).getByRole('radio', { checked: true })).toHaveText(
    '초기',
  );
  await page.getByRole('button', { name: '구 예시구', exact: true }).tap();
  const label = page.getByRole('button', {
    name: '권역 예시권역',
    exact: true,
  });
  await expect(label).toContainText('2.1');
  await basis(page).getByRole('radio', { name: '민심 급지' }).tap();
  const toast = page.locator('.map-basis-toast');
  await expect(toast).toContainText('민심 급지를 보고 있어요');
  const area = await box(toast);
  expect(area.y).toBe(64);
  expect(Math.abs(area.x + area.width / 2 - 195)).toBeLessThanOrEqual(1);
  await expect(label).toContainText('—');
  await expect(chip(page)).toHaveText('민심 급지');
  await expect(toast).toHaveCount(0);
});

test('shows the status in a sheet', async ({ page }) => {
  const requests = await openMap(page);
  await chip(page).tap();
  const dialog = page.getByRole('dialog', { name: '초기 급지 상태' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('listitem')).toHaveCount(5);
  const panel = await box(page.locator('.bottom-sheet-panel'));
  expect(panel.y + panel.height).toBe(844);
  expect([panel.x, panel.width]).toEqual([0, 390]);
  await page.touchscreen.tap(195, 100);
  await expect(dialog).toHaveCount(0);
  await expect(chip(page)).toBeFocused();
  await chip(page).tap();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(chip(page)).toBeFocused();
  await expect(page).toHaveURL('/');
  expect(requests.filter((path) => path.endsWith('/status'))).toHaveLength(1);
});

test('offers the status again after a failure', async ({ page }) => {
  await routes(page);
  let failing = true;
  await page.route('**/api/v1/map/status', (route) =>
    failing ? route.fulfill({ status: 404, json: {} }) : route.fallback(),
  );
  await page.goto('/');
  await expect(chip(page)).toHaveText('불러오지 못했어요');
  await chip(page).tap();
  failing = false;
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '다시 불러오기' })
    .tap();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(5);
  await expect(page.locator('.map-status-trigger')).toHaveText('초기 급지');
});

test('raises and lowers the sheet of a zone', async ({ page }) => {
  await openMap(page);
  await openZone(page);
  const tabs = 844 - 58;
  const first = { x: 0, y: tabs - 372, width: 390, height: 372 };
  expect(await box(sheet(page))).toEqual(first);
  await expect(level(page)).toBeHidden();
  for (const [target, gap] of [
    [chip(page), 8],
    [fit(page), 12],
  ] as const) {
    const { y, height } = await box(target);
    expect(Math.abs(y + height - (first.y - gap))).toBeLessThanOrEqual(1);
  }
  const center = () => page.locator('[data-frame]').getAttribute('data-frame');
  const frame = await center();

  const grabber = page.locator('.shell-sheet-handle');
  const head = page.locator('.shell-detail-header');
  const full = { x: 0, y: 73, width: 390, height: tabs - 73 };
  await swipe(head, -30);
  expect(await box(sheet(page))).toEqual(first);
  await swipe(head, -31);
  expect(await box(sheet(page))).toEqual(full);
  for (const target of [search(page), basis(page), chip(page), fit(page)])
    await expect(target).toBeHidden();
  // The map waits under the sheet as it was.
  expect(await center()).toBe(frame);
  await swipe(grabber, 31);
  expect(await box(sheet(page))).toEqual(first);
  await grabber.tap();
  expect(await box(sheet(page))).toEqual(full);
  await grabber.tap();
  expect(await box(sheet(page))).toEqual(first);
  await swipe(head, 31);
  await expect(sheet(page)).toHaveCount(0);
  await expect(level(page)).toBeVisible();
});

test('fits the sheet to a low screen', async ({ page }) => {
  await openMap(page);
  await openZone(page);
  await page.setViewportSize({ width: 360, height: 500 });
  await expect
    .poll(async () => (await box(sheet(page))).height)
    .toBe(500 - 58 - 120);
  await page.getByRole('button', { name: '상세 펼치기' }).tap();
  expect((await box(sheet(page))).y).toBe(8);
  await page.setViewportSize({ width: 360, height: 640 });
  await expect.poll(async () => (await box(sheet(page))).y).toBe(73);
});

test('scrolls everything below the name as one', async ({ page }) => {
  await openMap(page);
  await openZone(page);
  await page.getByRole('button', { name: '상세 펼치기' }).tap();
  const title = page.getByRole('heading', { name: '예시권역' });
  const before = await box(title);
  await row(page, 29).scrollIntoViewIfNeeded();
  await expect(row(page, 29)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.zone-grade-tile')).not.toBeInViewport();
  expect(await box(title)).toEqual(before);
});

test('keeps the height and the place for a complex of the list, and centers one of the map', async ({
  page,
}) => {
  await openMap(page);
  await openZone(page);
  await page.getByRole('button', { name: '상세 펼치기' }).tap();
  await row(page, 10).evaluate((node) => node.scrollIntoView({ block: 'end' }));
  const place = await body(page).evaluate((node) => node.scrollTop);
  await row(page, 10).tap();
  await expect(row(page, 10)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-zoom="15"]')).toBeAttached();
  await expect(page.getByRole('button', { name: '상세 접기' })).toBeVisible();
  expect(await body(page).evaluate((node) => node.scrollTop)).toBe(place);

  await page.getByRole('button', { name: '상세 접기' }).tap();
  expect(await body(page).evaluate((node) => node.scrollTop)).toBe(0);
  await page
    .getByRole('button', { name: /^지도 단지 (예시단지|단지 20)$/ })
    .tap();
  await expect(row(page, 20)).toHaveAttribute('aria-pressed', 'true');
  const [line, list] = [await box(row(page, 20)), await box(body(page))];
  expect(
    Math.abs(line.y + line.height / 2 - (list.y + list.height / 2)),
  ).toBeLessThanOrEqual(1);
});

async function openRankedZone(page: Page) {
  await page.route('**/api/v1/rankings/zones*', (route) =>
    route.fulfill({
      json: {
        ...responseBody(),
        zones: [
          {
            zoneId: zoneRecord.id,
            name: '랭킹 권역',
            cityName: '예시구',
            regionName: '서울특별시',
            rankingBasis: 'VOTE',
            rank: 1,
            rankTotal: 1,
            tier: 1.4,
            previousTier: null,
            tierDelta: null,
            movement: 'NONE',
            validVoteCount: 51,
            participantCount: 11,
            crossZoneVoteCount: 21,
          },
        ],
      },
    }),
  );
  await page.getByRole('button', { name: '랭킹', exact: true }).tap();
  await page.getByRole('button', { name: /랭킹 권역/ }).tap();
}

for (const way of ['지도', '지도에서 보기'])
  test(`shows the grade again when ${way} lowers a sheet of the ranking`, async ({
    page,
  }) => {
    await openMap(page);
    await openRankedZone(page);
    await page.getByRole('button', { name: '상세 펼치기' }).tap();
    const place = () => body(page).evaluate((node) => node.scrollTop);
    // As far as the button above the grade stays in reach.
    await body(page).evaluate((node) => {
      node.scrollTop = 10;
    });
    expect(await place()).toBe(10);
    await page.getByRole('button', { name: way, exact: true }).tap();
    await expect(
      page.getByRole('button', { name: '상세 펼치기' }),
    ).toBeVisible();
    expect(await place()).toBe(0);
    await expect(page.locator('.zone-grade-tile')).toBeInViewport({ ratio: 1 });
  });

test('shows the grade of the chosen basis, and the votes from the ranking', async ({
  page,
}) => {
  await openMap(page);
  await openZone(page);
  const tile = page.locator('.zone-grade-tile');
  const note = page.getByText(/^초기 급지는 표가 모이기 전/);
  await expect(tile).toContainText('초기 급지 · 2급지');
  await expect(tile).toContainText('10곳 중 2위');
  expect(await box(tile.locator('.zone-grade-tile-value'))).toMatchObject({
    x: 16,
    width: 56,
    height: 56,
  });
  await expect(note).toBeVisible();
  await page.getByRole('button', { name: '권역 상세 닫기' }).tap();

  await openRankedZone(page);
  await expect(tile).toContainText('민심 급지');
  await expect(tile.locator('.zone-grade-tile-value')).toHaveText('—');
  await expect(tile).toContainText('표가 더 모이면 급지가 나와요');
  await expect(note).toHaveCount(0);
});

test('opens the search over the whole screen', async ({ page }) => {
  await openMap(page);
  await search(page).tap();
  const dialog = page.getByRole('dialog', { name: '지역 검색' });
  expect(await box(dialog)).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  expect(await box(search(page))).toEqual({
    x: 48,
    y: 8,
    width: 326,
    height: 44,
  });
  const back = page.getByRole('button', { name: '검색 닫기' });
  expect((await box(back.locator('img'))).x).toBe(12);
  const input = page.getByPlaceholder('권역, 구, 단지 검색');
  await expect(input).toBeVisible();
  // Below 16 iOS enlarges the page.
  await expect(input).toHaveCSS('font-size', '16px');
  await input.fill('예시');
  const results = await box(page.locator('.shell-search-results'));
  expect([results.x, results.y, results.width]).toEqual([16, 64, 358]);
  await back.tap();
  await expect(dialog).toHaveCount(0);
  // The field moves away under the finger, so the caret goes to the end.
  await search(page).getByRole('combobox').tap();
  await page.keyboard.press('Backspace');
  await expect(input).toHaveValue('예');
});

// The back button comes in where the first letter was.
for (const place of ['the glass', 'the first letter'])
  test(`takes a press on ${place} for the search input`, async ({ page }) => {
    await openMap(page);
    const input = search(page).getByRole('combobox');
    const text = await box(input);
    const glass = await box(search(page).locator('img').first());
    await page.touchscreen.tap(
      place === 'the glass' ? glass.x + glass.width / 2 : text.x + 4,
      text.y + text.height / 2,
    );
    await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeVisible();
    await expect(input).toBeFocused();
    await page.keyboard.type('예시');
    await expect(input).toHaveValue('예시');
  });

test('presses nothing in the sheet that a tap has moved', async ({ page }) => {
  await openMap(page);
  await openZone(page);
  await page.getByRole('button', { name: '상세 펼치기' }).tap();
  await expect(page.getByRole('button', { name: '상세 접기' })).toBeVisible();
  await expect(row(page, 0)).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.locator('.exploration-rank-list [aria-pressed=true]'),
  ).toHaveCount(0);
});

test('keeps the pressed row in place when the note about its location comes and goes', async ({
  page,
}) => {
  await openMap(page);
  await openZone(page);
  await page.getByRole('button', { name: '상세 펼치기' }).tap();
  await row(page, 10).evaluate((node) => node.scrollIntoView({ block: 'end' }));
  const note = page.getByText('이 단지의 위치 정보가 없어', { exact: false });
  for (const [index, notes] of [
    [9, 1],
    [10, 0],
  ] as const) {
    const before = await box(row(page, index));
    await row(page, index).tap();
    await expect(row(page, index)).toHaveAttribute('aria-pressed', 'true');
    await expect(note).toHaveCount(notes);
    await page.waitForTimeout(100);
    expect(await box(row(page, index))).toEqual(before);
  }
});

const field = (page: Page) => page.getByRole('combobox', { name: '지역 검색' });
/** The map alone: no search over it, and no field that brings the keyboard. */
async function expectMap(page: Page) {
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(field(page)).not.toBeFocused();
}
async function searchZone(page: Page) {
  await page.goto('/design-system');
  await page.goto('/map-exploration/fixtures');
  await field(page).tap();
  await field(page).fill('압구정');
  await page.getByRole('option', { name: '압구정 강남구', exact: true }).tap();
  await expect(sheet(page)).toBeVisible();
}

for (const way of ['back', 'button'] as const)
  test(`shows the map after a zone of the search is closed with the ${way}`, async ({
    page,
  }) => {
    await searchZone(page);
    if (way === 'back') await page.goBack();
    else await page.getByRole('button', { name: '권역 상세 닫기' }).tap();
    await expectMap(page);
    await page.goBack();
    await expect(page).toHaveURL('/design-system');
  });

test('shows the map after another zone was chosen from a searched one', async ({
  page,
}) => {
  await searchZone(page);
  await page
    .getByRole('button', { name: '권역 청담', exact: true })
    .dispatchEvent('click');
  await expect(page.getByRole('heading', { name: '청담' })).toBeVisible();
  await page.goBack();
  await expectMap(page);
  await page.goBack();
  await expect(page).toHaveURL('/design-system');
});

test('leaves a closed search closed when the focus comes back to its field', async ({
  page,
}) => {
  await openMap(page);
  await page.route('**/api/v1/map/search?*', (route) =>
    route.fulfill({ json: { cities: [], complexes: [], zones: [] } }),
  );
  await field(page).tap();
  await field(page).fill('없는곳');
  await expect(page.getByText(/에 맞는 권역/)).toBeVisible();
  await page.goBack();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCount(0);
  // The status sheet, then another app, give the focus back to the field.
  await chip(page).tap();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await field(page).evaluate((node) => {
    node.blur();
    node.focus();
  });
  await page.waitForTimeout(200);
  await expect(dialog).toHaveCount(0);
  await expect(field(page)).toHaveValue('없는곳');
  await field(page).tap();
  await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeVisible();
  await expect(page.getByText(/에 맞는 권역/)).toBeVisible();
});
