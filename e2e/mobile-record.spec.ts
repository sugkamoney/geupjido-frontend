import { expect, test, type Page } from '@playwright/test';
import { routes } from './helpers/live-map';
import { fontsLoaded } from './helpers/map-layout';
import { passIntroduction } from './helpers/worldcup-ui';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 863, height: 360 };

test.skip(({ isMobile }) => !isMobile, 'My record as a tab of a phone');
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(PORTRAIT);
});

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
/** Opens my record of the example on its own day, 2026-11-20 in Korea. */
async function open(page: Page, scenario = 'me') {
  await page.clock.setFixedTime('2026-11-20T03:00:00Z');
  await page.goto(`/worldcup?scenario=${scenario}`);
  await tab(page, '내 기록').tap();
  await expect(page.locator('.record-today strong')).toHaveText(/\/ 60판$/);
}
async function openMap(page: Page, scenario = 'map') {
  await open(page, scenario);
  await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
  await mapIsRead(page);
}
async function mapIsRead(page: Page) {
  await expect(page.locator('.wcs-record').first()).toBeVisible();
  await expect(page.locator('.wcs-legend')).toBeVisible();
}
async function openSheet(page: Page) {
  await page.getByRole('button', { name: /^60판 결과/ }).tap();
  await expect(page.locator('.wcm-sheet .wcr-card')).toBeVisible();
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
/** Scrolls the map screen and waits until the page has heard of it. */
const scrollTo = (page: Page, y: number) =>
  page.locator('.wcs').evaluate(async (node, to) => {
    node.scrollTo(0, to);
    for (let frame = 0; frame < 2; frame++)
      await new Promise((done) => requestAnimationFrame(done));
  }, y);
const top = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!.y;
/** Texts of the rounds that do not show whole. */
const cut = (page: Page) =>
  page
    .locator('.wcs-record :is(b, small, .wcs-day)')
    .evaluateAll((nodes) =>
      nodes
        .filter(
          (node) =>
            node.scrollWidth > node.clientWidth + 1 ||
            node.scrollHeight > node.clientHeight + 1,
        )
        .map((node) => node.textContent),
    );
const wide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

test('draws my record of the design at 390 × 844', async ({ page }) => {
  await open(page);
  await expect(tab(page, '내 기록')).toHaveAttribute('aria-current', 'page');
  await expectBox(page, '.shell-record', [0, 0, 390, 844 - 58]);
  await expectBox(page, '.record-avatar', [20, 16, 44, 44]);
  await expectBox(page, '.record-stats', [20, 84, 350, 74]);
  await expectBox(page, '.record-tiles', [32, 278, 326, 116]);
  await expectBox(page, '.record-continue', [20, 418, 350, 48]);
  await expect(page.getByRole('button', { name: /닫기$/ })).toHaveCount(0);
  await page.setViewportSize(LANDSCAPE);
  await page.locator('.record-note').scrollIntoViewIfNeeded();
  await expect(page.locator('.record-note')).toBeInViewport({ ratio: 1 });
  expect(await wide(page)).toBe(false);
});
test('opens the last result in a sheet over the tab bar', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.share = () => Promise.resolve();
  });
  await open(page);
  await openSheet(page);
  // 599 in Figma, with the 34 of the home indicator.
  await expectBox(page, '.bottom-sheet-panel', [0, 279, 390, 565]);
  await expectBox(page, '.wcm-sheet h2', [16, 315, null, 28]);
  await expectBox(page, '.wcm-sheet .ui-close-active > *', [354, 319, 20, 20]);
  await expectBox(page, '.wcm-sheet .wcr-sub', [16, 345, null, 20]);
  await expectBox(page, '.wcm-sheet .wcr-card', [16, 381, 358, 383]);
  await expectBox(page, '.wcm-sheet .wcw-button', [16, 780, 358, 48]);
  await expect(page.locator('.wcm-sheet .wcr-sub')).toHaveText(/^11월 19일/);
  await page.getByRole('button', { name: '60판 결과 닫기' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openSheet(page);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(tab(page, '내 기록')).toHaveAttribute('aria-current', 'page');
});
test('scrolls inside the sheet on a low screen', async ({ page }) => {
  await page.setViewportSize(LANDSCAPE);
  await open(page);
  await openSheet(page);
  await expectBox(page, '.bottom-sheet-panel', [0, 0, 863, 360]);
  const last = page.locator('.wcm-sheet .wcw-button').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});

test('draws the selection map of the design at 390 × 844', async ({ page }) => {
  await openMap(page);
  await expect(tab(page, '내 기록')).toBeVisible();
  await expectBox(page, '.wcs-back img', [12, 18, 24, 24]);
  await expectBox(page, '#worldcup-title', [44, 16, null, 28]);
  await expectBox(page, '.wcs-sub', [16, 48, 358, 40]);
  await expectBox(page, '.wcs-map', [16, 96, 358, 260]);
  await expectBox(page, '.wcs-legend li', [16, 372, null, 16]);
  await expectBox(page, '.wcs-legend li', [136, 372, null, 16], 1);
  await expectBox(page, '.wcs-legend li', [221, 396, null, 16], 5);
  await expectBox(page, '.wcs-head h3', [16, 436, null, 28]);
  await expectBox(page, '.wcs-head p', [16, 468, null, 16]);
  await expectBox(page, '.wcs-record', [16, 496, 358, 108]);
  await expectBox(page, '.wcs-record', [16, 612, 358, 108], 1);
  await expectBox(page, '.wcs-candidate', [32, 511, null, null]);
  await expectBox(page, '.wcs-candidate', [214, 511, null, null], 1);
  await expectBox(page, '.wcs-pages > button', [109, null, 44, 44]);
  await expectBox(page, '.wcs-pages > button', [237, null, 44, 44], 1);
  expect(await wide(page)).toBe(false);
});
test('opens a zone where it is pressed on the map', async ({ page }) => {
  await openMap(page);
  // The drawing does not fill its box, which must not move the press.
  for (const size of [PORTRAIT, { width: 320, height: 568 }, LANDSCAPE]) {
    await page.setViewportSize(size);
    const zone = page.locator('.wcs-map path[role="button"]').nth(3);
    const name = (await zone.getAttribute('aria-label'))!.split(',')[0]!;
    await zone.scrollIntoViewIfNeeded();
    const area = (await zone.boundingBox())!;
    // Beside the zone, within the 12px that a press may miss it.
    await page.touchscreen.tap(
      area.x + area.width / 2,
      area.y + area.height / 2,
    );
    await expect(page.locator('.wcs-bubble strong').first()).toHaveText(name);
    await expect(page.locator('.wcs-head h3')).toContainText(`${name} 기록`);
    await page.getByRole('button', { name: '전체 기록 보기' }).tap();
    await expect(page.locator('.wcs-head h3')).toContainText('비교 기록');
  }
});
test('turns the pages without moving the screen or their buttons', async ({
  page,
}) => {
  await openMap(page);
  await scrollTo(page, 9999);
  const next = page.getByRole('button', { name: '다음', exact: true });
  const places = async () => [
    await page.locator('.wcs').evaluate((node) => node.scrollTop),
    await top(page, '.wcs-pages'),
  ];
  const before = await places();
  expect(before[0]).toBeGreaterThan(0);
  // The last page has fewer rounds than the others.
  const total = Number(
    (await page.locator('.wcs-pages > span').textContent())!.split('/ ')[1],
  );
  for (let number = 2; number <= total; number++) {
    await next.tap();
    await expect(page.locator('.wcs-pages > span')).toHaveText(
      `${number} / ${total}`,
    );
    expect(await places()).toEqual(before);
  }
});
test('starts the records of another zone at their title', async ({ page }) => {
  await openMap(page);
  const head = '.wcs-head h3';
  const scroll = () => page.locator('.wcs').evaluate((node) => node.scrollTop);
  const press = async (index: number) => {
    await page.locator('button.wcs-record').nth(index).dispatchEvent('click');
    await expect(page.locator(head)).toContainText(/(?<!비교) 기록/);
  };
  // Above the title the screen stays where it is.
  await scrollTo(page, 100);
  await expect.poll(scroll).toBe(100);
  await press(0);
  expect(await scroll()).toBe(100);
  await page.getByRole('button', { name: '전체 기록 보기' }).tap();
  await expect(page.locator(head)).toContainText('비교 기록');
  await page.setViewportSize({ width: 390, height: 520 });
  await expect(async () => {
    await scrollTo(page, 9999);
    expect(await top(page, head)).toBeLessThan(0);
  }).toPass();
  await press(0);
  await expect
    .poll(async () => Math.abs((await top(page, head)) - 16))
    .toBeLessThanOrEqual(1);
});
test('writes long names whole', async ({ page }) => {
  await routes(page);
  const name = '래미안 원베일리 신반포 센트럴자이 아크로리버파크';
  await page.route('**/worldcup/selections/history*', async (route) => {
    const { historyRecord } =
      await import('../src/features/worldcup/api/test-data');
    const [item] = historyRecord.items;
    await route.fulfill({
      json: {
        ...historyRecord,
        items: [{ ...item, left: { ...item!.left, name } }],
      },
    });
  });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await tab(page, '내 기록').tap();
    await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
    await expect(page.locator('.wcs-record')).toHaveCount(1);
    expect(await cut(page)).toEqual([]);
    const { height } = (await page.locator('.wcs-record').boundingBox())!;
    expect(height).toBeGreaterThan(108);
    // The line and the day stay under the names.
    const names = (await page.locator('.wcs-candidate').first().boundingBox())!;
    expect(await top(page, '.wcs-day')).toBeGreaterThanOrEqual(
      names.y + names.height + 8,
    );
  }
});
test('returns from the map with its button, its tab and the back button', async ({
  page,
}) => {
  await open(page, 'map');
  for (const leave of [
    () => page.getByRole('button', { name: '내 기록으로 돌아가기' }).tap(),
    () => tab(page, '내 기록').tap(),
    () => page.goBack(),
  ]) {
    await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
    await mapIsRead(page);
    await leave();
    await expect(page.locator('.wcs')).toHaveCount(0);
    await expect(page.locator('.record-today')).toBeVisible();
    await expect(tab(page, '내 기록')).toHaveAttribute('aria-current', 'page');
  }
  // Nothing is left to take back.
  await expect(page).toHaveURL(/scenario=map$/);
});

test('has the map beside the share button after sixty rounds', async ({
  page,
}) => {
  await page.goto('/worldcup?scenario=r60');
  await tab(page, '월드컵').tap();
  await passIntroduction(page);
  const toMap = page.getByRole('button', { name: '내 선택 지도' });
  for (const leave of [() => page.goBack(), () => tab(page, '월드컵').tap()]) {
    await toMap.tap();
    await mapIsRead(page);
    await expect(tab(page, '월드컵')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.wcs-back')).toHaveCount(0);
    await expectBox(page, '#worldcup-title', [16, 16, null, 28]);
    const wait = page.getByRole('button', { name: '내일 다시 할 수 있어요' });
    await expect(wait).toBeDisabled();
    await scrollTo(page, 9999);
    await expectBox(page, '.wcs-continue', [16, 722, 358, 48]);
    await leave();
    await expect(page.locator('.wcr-card')).toBeVisible();
    await expect(page.locator('.wcs')).toHaveCount(0);
  }
});
const withoutShareSheet = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(navigator, 'share', { value: undefined }),
  );
for (const share of [true, false])
  test(`puts the buttons of the result side by side ${share ? 'with' : 'without'} a share sheet`, async ({
    page,
  }) => {
    if (share)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'share', {
          value: () => Promise.resolve(),
        }),
      );
    else await withoutShareSheet(page);
    await page.goto('/worldcup?scenario=r60');
    await tab(page, '월드컵').tap();
    await passIntroduction(page);
    await expect(page.locator('.wcr-card')).toBeVisible();
    await expectBox(page, '.wcr-actions > button', [16, 722, 175, 48]);
    await expectBox(page, '.wcr-actions > button', [199, 722, 175, 48], 1);
  });
for (const [width, height] of [
  [390, 844],
  [360, 640],
] as const)
  test(`offers the image and the link in a sheet at ${width}`, async ({
    page,
  }) => {
    await withoutShareSheet(page);
    await page.setViewportSize({ width, height });
    const share = page.getByRole('button', { name: '공유하기' });
    const ways = page.getByRole('dialog', { name: '공유하기' });
    const save = ways.getByRole('button', { name: '이미지 저장' });
    const copy = ways.getByRole('button', { name: '링크 복사' });
    const say = page.locator('.worldcup-say');

    // Figma 1475:906. The 34 of the home indicator are not in this browser.
    await page.goto('/worldcup?scenario=r60');
    await tab(page, '월드컵').tap();
    await passIntroduction(page);
    await share.tap();
    await expect(ways).toBeVisible();
    const row = width - 32;
    await expectBox(page, '.wcr-share-sheet', [0, height - 160, width, 160]);
    await expectBox(page, '.wcr-share-sheet > h2', [16, height - 160, row, 40]);
    for (const [index, up] of [120, 64].entries()) {
      const target = '.wcr-share-sheet > button';
      await expectBox(page, target, [16, height - up, row, 56], index);
      await expectBox(page, `${target} svg`, [16, null, 20, 20], index);
    }
    await page.goBack();
    await expect(ways).toHaveCount(0);
    await expect(page.locator('.wcr-card')).toBeVisible();
    await expect(share).toBeFocused();
    await share.tap();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      save.tap(),
    ]);
    expect(download.suggestedFilename()).toBe('minsim-60-result.png');
    await expect(ways).toHaveCount(0);
    await expect(say).toHaveText('이미지를 저장했어요');
    await expect(say).toBeInViewport();
    await expect(share).toBeFocused();

    // Above the sheet of my record the back button and Escape close one at a
    // time.
    await open(page);
    await openSheet(page);
    await share.tap();
    await expect(ways).toBeVisible();
    await page.goBack();
    await expect(ways).toHaveCount(0);
    await expect(page.locator('.wcm-sheet .wcr-card')).toBeVisible();
    await share.tap();
    await expect(ways).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ways).toHaveCount(0);
    await expect(page.locator('.wcm-sheet .wcr-card')).toBeVisible();
    await expect(share).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.wcm-sheet')).toHaveCount(0);
    await openSheet(page);
    await share.tap();
    await copy.tap();
    await expect(ways).toHaveCount(0);
    await expect(say).toHaveText(/링크를 복사했어요|복사가 막혀 있어요/);
    await expect(share).toBeFocused();
    await page.goBack();
    await expect(page.locator('.wcm-sheet')).toHaveCount(0);
  });

test('leaves nothing open behind for another tab', async ({ page }) => {
  await openMap(page);
  await tab(page, '지도').tap();
  await expect(page.locator('.wcs')).toHaveCount(0);
  await tab(page, '내 기록').tap();
  await expect(page.locator('.record-today')).toBeVisible();
  await expect(page.locator('.wcs')).toHaveCount(0);
});
test('cuts nothing off on the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  /** What stands out of the screen, or shows only a part of its text. */
  const lost = (root: string) =>
    page.locator(root).evaluate((node) =>
      Array.from(node.querySelectorAll<HTMLElement>('*'))
        .filter((part) => {
          const box = part.getBoundingClientRect();
          // The label of the example data ends in an ellipsis on purpose.
          if (
            !box.width ||
            part.closest('svg, img, .sr-only, .worldcup-fixture-note')
          )
            return false;
          return (
            box.left < 0 ||
            box.right > window.innerWidth + 0.5 ||
            (getComputedStyle(part).overflowX !== 'visible' &&
              part.scrollWidth > part.clientWidth + 1)
          );
        })
        .map((part) => `${part.tagName}.${part.className} ${part.innerText}`),
    );
  await open(page, 'map');
  expect(await lost('.record-screen')).toEqual([]);
  await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
  await mapIsRead(page);
  expect(await lost('.wcs')).toEqual([]);
  await open(page);
  await openSheet(page);
  expect(await lost('.wcm-sheet')).toEqual([]);
  await page.goto('/worldcup?scenario=r60');
  await tab(page, '월드컵').tap();
  await passIntroduction(page);
  await expect(page.locator('.wcr-card')).toBeVisible();
  expect(await lost('.wcm')).toEqual([]);
});
test('turns the phone without leaving the map', async ({ page }) => {
  await openMap(page);
  await page.setViewportSize(LANDSCAPE);
  await expect(page.locator('.wcs')).toBeVisible();
  expect(await wide(page)).toBe(false);
  await fontsLoaded(page);
  await scrollTo(page, 9999);
  await expect(page.locator('.wcs-pages')).toBeInViewport({ ratio: 1 });
});
test('reads the record of the visitor on the real map', async ({ page }) => {
  await routes(page);
  await page.goto('/');
  await tab(page, '내 기록').tap();
  await expect(page.getByText('익명의 벚나무')).toBeVisible();
  await expect(page.getByText(/^검토용 예시/)).toHaveCount(0);
  await openSheet(page);
});
