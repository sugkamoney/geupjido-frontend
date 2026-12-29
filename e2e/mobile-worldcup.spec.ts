import { expect, test, type Page } from '@playwright/test';
import { passIntroduction, worldcupUi } from './helpers/worldcup-ui';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 863, height: 360 };

test.skip(({ isMobile }) => !isMobile, 'The worldcup of a phone');
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(PORTRAIT);
});

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
async function open(page: Page, scenario = 'me') {
  await page.goto(`/worldcup?scenario=${scenario}`);
  await tab(page, '월드컵').tap();
  await passIntroduction(page);
  await expect(page.locator('.wcm .wcw-main')).toBeVisible();
}
/** Within a pixel of `[x, y, width, height]`; `null` is not in the design. */
async function expectBox(
  page: Page,
  selector: string,
  expected: (number | null)[],
  nth = 0,
) {
  const area = (await page.locator(selector).nth(nth).boundingBox())!;
  const actual = [area.x, area.y, area.width, area.height];
  expected.forEach((value, side) => {
    if (value !== null)
      expect(
        Math.abs(actual[side]! - value),
        `${selector} ${nth} ${'xywh'[side]}: ${actual[side]}`,
      ).toBeLessThanOrEqual(1);
  });
}

test('draws the match of the design at 390 × 844', async ({ page }) => {
  await open(page);
  await expect(page.locator('.wcm-head')).toHaveText('아파트 고르기12 / 60판');
  await expectBox(page, '.wcm', [0, 0, 390, 844 - 58]);
  await expectBox(page, '.wcm-head', [16, 16, 358, 24]);
  await expectBox(page, '.wcm-box', [16, 52, 358, 96]);
  await expectBox(page, '.wct-bar', [32, 109, 161, 8]);
  await expectBox(page, '.wct-bar', [197, 109, 161, 8], 1);
  await expectBox(page, '.wct-bar > b', [32, 109, 161 * 0.4, 8]);
  await expectBox(page, '.wct-thirty', [175, 62, 40, 47]);
  await expectBox(page, '.wct-sixty', [318, 62, 40, 47]);
  await expectBox(page, '#worldcup-title', [16, 172, null, 28]);
  await expectBox(page, '.wcw-sub', [16, 202, null, 20]);
  await expectBox(page, '.wcm-card', [16, 246, 358, 168]);
  await expectBox(page, '.wcm-card', [16, 426, 358, 168], 1);
  await expectBox(page, '.wcm-card .wcw-house', [277, 304, 77, 90]);
  await expectBox(page, '.wcm-facts', [36, 374, null, 20]);
  await expectBox(page, '.wcw-vs', [179, 404, 32, 32]);
  await expectBox(page, '.wcm .wcw-button', [16, 610, 358, 48]);
  // Above the design, which starts at 16.
  await expectBox(page, '.wcm > .worldcup-fixture-note', [16, 0, 358, 16]);
});
test('shows the note about a missing ratio below the button', async ({
  page,
}) => {
  await open(page, 'hidden');
  await page.clock.install();
  await page.locator('.wcm-card').first().tap();
  await page.clock.runFor(200);
  await expect(page.locator('.wcw-note')).toHaveText(
    '아직 고른 사람이 적어서 비율은 안 보여요.',
  );
  await expectBox(page, '.wcw-note', [16, 670, 358, 20]);
});
test('fits a low phone without scrolling, and scrolls a lower one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page);
  const { skip } = worldcupUi(page, 'screen');
  const scrolls = () =>
    page
      .locator('.wcm-page')
      .evaluate((node) => node.scrollHeight > node.clientHeight);
  await expectBox(page, '.wcm-card', [16, 222, 358, 152]);
  await expect(page.locator('.wcm-card').nth(1)).toBeInViewport({ ratio: 1 });
  await expect(skip).toBeInViewport({ ratio: 1 });
  expect(await scrolls()).toBe(false);

  await page.setViewportSize({ width: 360, height: 640 });
  expect(await scrolls()).toBe(true);
  await skip.scrollIntoViewIfNeeded();
  await expect(skip).toBeInViewport({ ratio: 1 });
  const button = (await skip.boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(640 - 58);
});
test('grows a card with a name of two lines', async ({ page }) => {
  await open(page, 'long');
  const name = page.locator('.wcm-name').first();
  await expect(name).toHaveAttribute('data-long', 'true');
  await expect(name).toHaveCSS('font-size', '17px');
  await expectBox(page, '.wcm-name', [36, null, 229, 48]);
  await name.evaluate((node) => {
    node.textContent = '아주 긴 단지 이름이 세 줄이나 되도록 '.repeat(3);
  });
  const card = (await page.locator('.wcm-card').first().boundingBox())!;
  const facts = (await page.locator('.wcm-facts').first().boundingBox())!;
  expect(card.height).toBeGreaterThan(168);
  expect(facts.y + facts.height).toBeLessThanOrEqual(card.y + card.height - 19);
});
test('keeps the tab bar in use and the saved round of the day', async ({
  page,
}) => {
  await open(page);
  const { cards, today, root } = worldcupUi(page, 'screen');
  await cards.first().tap();
  await expect(page.locator('.wcm-ratio')).toHaveCount(2);
  // The ratio is still on screen, and the pick is already saved.
  await tab(page, '지도').tap();
  await expect(root).toHaveCount(0);
  await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
  await tab(page, '월드컵').tap();
  await expect(today(13)).toBeVisible();
  await expect(cards).toHaveCount(2);
});
test('goes on with the same match when the phone is turned', async ({
  page,
}) => {
  await open(page);
  const names = page.locator('.wcm-name');
  await worldcupUi(page, 'screen').skip.tap();
  await expect(worldcupUi(page, 'screen').today(13)).toBeVisible();
  await expect(page.locator('.wcm-screen')).toHaveAttribute(
    'data-phase',
    'ready',
  );
  const before = await names.allTextContents();
  await page.setViewportSize(LANDSCAPE);
  await expectBox(page, '.wcm', [0, 0, 863, 360 - 58]);
  expect(await names.allTextContents()).toEqual(before);
  await expectBox(page, '.wcm-card', [16, null, 831, 152]);
  const { skip } = worldcupUi(page, 'screen');
  await skip.scrollIntoViewIfNeeded();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await page.setViewportSize(PORTRAIT);
  expect(await names.allTextContents()).toEqual(before);
  await expectBox(page, '.wcm-card', [16, null, 358, 168]);
});
async function openZoneComparison(page: Page) {
  await page.goto('/map-exploration/fixtures');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('압구정');
  await page.getByRole('option').first().tap();
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).tap();
  await expect(
    page.getByText('압구정 단지끼리예요. 하루 60판에서 빠져요.'),
  ).toBeVisible();
}
test('keeps the ten cells of a zone comparison in their box at 320', async ({
  page,
}) => {
  await openZoneComparison(page);
  await page.setViewportSize({ width: 320, height: 460 });
  const box = (await page.locator('.wcm-box').boundingBox())!;
  const cells = page.locator('.wcm-box .wcw-cells > span');
  await expect(cells).toHaveCount(10);
  for (const cell of await cells.all()) {
    const area = (await cell.boundingBox())!;
    expect(area.x).toBeGreaterThanOrEqual(box.x + 16);
    expect(area.x + area.width).toBeLessThanOrEqual(box.x + box.width - 16);
    expect(area.height).toBeCloseTo(area.width, 1);
  }
});
test('ends a zone comparison on the sheet of the zone', async ({ page }) => {
  await openZoneComparison(page);
  await expectBox(page, '.wcm-box', [16, 52, 358, 96]);
  await expectBox(page, '.wcw-cells > span', [32, 71, 29, 29]);
  await expectBox(page, '.wcw-cells > span', [65, 71, 29, 29], 1);
  await expectBox(page, '.wcm-box > p', [32, 113, null, 16]);
  const { skip } = worldcupUi(page, 'screen');
  for (let round = 1; round <= 10; round += 1) {
    await expect(skip).toHaveAttribute('aria-disabled', 'false');
    await skip.tap();
    await expect(page.locator('.wcw-cells [data-state=skipped]')).toHaveCount(
      round,
    );
  }
  await page.getByRole('button', { name: '지도 보기' }).tap();
  await expect(page.locator('.wcm')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: '압구정', exact: true }),
  ).toBeVisible();
  await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
});
test('explains itself in the three steps of the design', async ({ page }) => {
  await page.goto('/worldcup?scenario=me');
  await tab(page, '월드컵').tap();
  await expectBox(page, '#worldcup-title', [16, 16, 358, 60]);
  await expectBox(page, '.wcw-intro-body', [16, 88, 358, 44]);
  await expectBox(page, '.wcm .wcw-button', [16, 844 - 58 - 16 - 48, 358, 48]);
  await page.getByRole('button', { name: '다음' }).tap();
  await expectBox(page, '.wcw-example', [25, null, 152, 152]);
  await expectBox(page, '.wcw-example', [213, null, 152, 152], 1);
  await page.getByRole('button', { name: '다음' }).tap();
  await expectBox(page, '.wcw-type', [25, null, 340, 211]);
  await page.getByRole('button', { name: '10판 시작하기' }).tap();
  await expect(page.locator('.wcm-card')).toHaveCount(2);
});
test('stops after ten rounds and passes a notice after twenty', async ({
  page,
}) => {
  await open(page, 'end10');
  await page.locator('.wcm-card').first().tap();
  await expect(page.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  await expectBox(page, '.wcw-end-title', [16, 348, 358, 36]);
  await expectBox(page, '.wcw-countdown-bar', [16, 598, 358, 8]);

  await open(page, 'end20');
  await page.locator('.wcm-card').first().tap();
  const notice = page.locator('.wcw-toast > div');
  await expect(notice).toContainText('20판 완료!');
  const { y, height } = (await notice.boundingBox())!;
  expect(y + height).toBeLessThanOrEqual(52);
});
for (const scenario of [
  'r30',
  'r30-few',
  'r30-skipped',
  'r60-early',
  'r60-hidden-value',
  'r60-metro-area',
  'none',
])
  test(`shows all of the ${scenario} result and its button`, async ({
    page,
  }) => {
    await page.goto(`/worldcup?scenario=${scenario}`);
    await tab(page, '월드컵').tap();
    await passIntroduction(page);
    const card = page.locator('.wcr-card');
    await expect(card).toBeVisible();
    const sixty = !scenario.startsWith('r30');
    await expectBox(page, '.wcr-card', [16, sixty ? 258 : 238, 358, null]);
    const cut = () =>
      page.evaluate(() =>
        Array.from(
          document.querySelectorAll('.wcr-card, .wcr-card :is(h3, p, dd)'),
        )
          .filter(
            (node) =>
              node.scrollWidth > node.clientWidth + 1 ||
              node.scrollHeight > node.clientHeight + 1,
          )
          .map((node) => node.className || node.tagName),
      );
    // Beside or above the way to the map: mobile-record.spec.ts.
    const last = page.locator('.wcm .wcw-button').last();
    await expectBox(page, sixty ? '.wcr-actions' : '.wcm .wcw-button', [
      16,
      null,
      358,
      null,
    ]);
    const foot = (await last.boundingBox())!;
    expect(Math.round(foot.y + foot.height)).toBe(770);
    expect(await cut()).toEqual([]);
    if (sixty) {
      const places = await page
        .locator('.wcr-stats > div')
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { x, y } = node.getBoundingClientRect();
            return [Math.round(x), Math.round(y)];
          }),
        );
      expect(new Set(places.map(([x]) => x)).size).toBe(2);
      expect(new Set(places.map(([, y]) => y)).size).toBe(2);
    }
    // On a low screen the button moves down with the card.
    await page.setViewportSize({ width: 360, height: 640 });
    expect(await cut()).toEqual([]);
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    const end = (await card.boundingBox())!;
    expect((await last.boundingBox())!.y).toBeGreaterThanOrEqual(
      end.y + end.height,
    );
  });
test('shares the result of sixty rounds from the sheet of the phone', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const shared: unknown[] = [];
    Object.assign(window, { shared });
    navigator.canShare = () => true;
    navigator.share = (data) => {
      shared.push({
        title: data?.title,
        url: data?.url,
        files: data?.files?.map(({ name }) => name),
      });
      return Promise.resolve();
    };
  });
  await page.goto('/worldcup?scenario=r60');
  // The image is drawn before the press.
  await tab(page, '월드컵').tap();
  await passIntroduction(page);
  await expectBox(page, '.wcm .wcw-button', [16, 722, 175, 48]);
  const last = () =>
    page.evaluate(() => (window as unknown as { shared: unknown[] }).shared);
  await expect(async () => {
    await page.getByRole('button', { name: '공유하기' }).tap();
    expect((await last()).at(-1)).toEqual({
      title: '민심급지도',
      url: `${new URL(page.url()).origin}/?worldcup=start`,
      files: ['minsim-60-result.png'],
    });
  }).toPass();
});
