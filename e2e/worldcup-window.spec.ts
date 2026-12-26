import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, '1101px 이상에서만 쓰는 창');
test.beforeEach(({ page }) =>
  page.setViewportSize({ width: 1280, height: 800 }),
);

/** Opens the example worldcup. `intro: false` starts at the first match. */
async function open(page: Page, scenario = 'mixed', intro = false) {
  if (!intro)
    await page.addInitScript(() => {
      localStorage.setItem('geupjido.worldcup.intro.v1', '1');
      localStorage.setItem('geupjido.worldcup.intro.v2', '1');
    });
  await page.goto(`/worldcup?scenario=${scenario}`);
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page.getByRole('button', { name: '월드컵 시작', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
const cards = (page: Page) => page.locator('.wcw-card');
const skip = (page: Page) =>
  page.getByRole('button', { name: '둘 다 잘 모르겠어요' });
const mapButton = (page: Page) => page.locator('.wcw-map-open');
/** Position inside the window, which holds still while its cards slide in. */
async function place(page: Page, target: Locator) {
  const frame = (await page.locator('.wcw').boundingBox())!;
  const box = (await target.boundingBox())!;
  return [box.x - frame.x, box.y - frame.y, box.width, box.height].map(
    Math.round,
  );
}
/** Stops the page clock, so only `runFor` moves the timers of a pick. */
async function freeze(page: Page) {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
}
/** Clicks where the target is, also while it is locked. */
async function press(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
const expectPlace = (page: Page, target: Locator) =>
  expect.poll(() => place(page, target));

test('the window sits in the middle with the rail, cards and button of the design', async ({
  page,
}) => {
  await open(page);
  await expect(cards(page)).toHaveCount(2);
  const frame = (await page.locator('.wcw').boundingBox())!;
  expect([frame.x, frame.y, frame.width, frame.height]).toEqual([
    116, 80, 1048, 640,
  ]);
  await expectPlace(page, page.locator('.wcw-rail')).toEqual([0, 0, 264, 640]);
  await expectPlace(page, cards(page).nth(0)).toEqual([312, 170, 320, 320]);
  await expectPlace(page, cards(page).nth(1)).toEqual([680, 170, 320, 320]);
  await expectPlace(page, skip(page)).toEqual([800, 522, 200, 48]);
  await expectPlace(page, page.locator('.wcw-close')).toEqual([
    996, 20, 32, 32,
  ]);
  await expectPlace(page, mapButton(page)).toEqual([20, 576, 224, 44]);
  // The old twenty-cell board stays out.
  await expect(page.locator('.worldcup-picks')).toHaveCount(0);
});

test('a second click moves on at once and the pick is saved only once', async ({
  page,
}) => {
  await open(page);
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await freeze(page);
  await cards(page).first().click();
  await page.clock.runFor(200);
  await expect(cards(page).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1 / 10', { exact: true })).toBeVisible();
  // Nothing moves before 0.7 seconds, and the click on the card did not count.
  await page.clock.runFor(400);
  await expect(cards(page).first()).toHaveAttribute('aria-pressed', 'true');
  await press(page, cards(page).nth(1));
  await page.clock.runFor(200);
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('2');
  await expect(page.getByText('1 / 10', { exact: true })).toBeVisible();
  // The timer of the first pick is gone: the second match stays.
  await page.clock.runFor(3000);
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('2');
});

test('the keyboard picks, moves on and reaches both cards first', async ({
  page,
}) => {
  await open(page);
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await freeze(page);
  await page.locator('#worldcup-title').focus();
  await page.keyboard.press('Tab');
  await expect(cards(page).nth(0)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cards(page).nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await expect(cards(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('2');
  await expect(page.locator('#worldcup-title')).toBeFocused();
});

test('a long name shrinks to one line and the short example keeps 26px', async ({
  page,
}) => {
  await open(page);
  const name = page.locator('.wcw-name').first();
  const size = () => name.evaluate((n) => getComputedStyle(n).fontSize);
  await expect.poll(size).toBe('26px');
  await page.goto('about:blank');
  await open(page, 'long');
  await expect.poll(size).toBe('17px');
  expect((await name.boundingBox())!.height).toBeLessThanOrEqual(36);
});

test('a low screen scrolls to the close button and the action', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page);
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await skip(page).scrollIntoViewIfNeeded();
  await expect(skip(page)).toBeInViewport({ ratio: 1 });
  await skip(page).click();
  await expect(page.locator('[data-state=skipped]')).toHaveCount(1);
  const close = page.getByRole('button', { name: '월드컵 닫기' });
  await close.scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the narrow play takes over the same game at 1100px and back', async ({
  page,
}) => {
  await open(page);
  await cards(page).first().click();
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('2');
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('.worldcup-card')).toHaveCount(2);
  await expect(page.locator('.wcw')).toHaveCount(0);
  await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
  await page.setViewportSize({ width: 1101, height: 800 });
  await expect(cards(page)).toHaveCount(2);
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('2');
});

const V2 = 'geupjido.worldcup.intro.v2';
test('three steps explain the window once and leave the old record alone', async ({
  page,
}) => {
  await page.goto('/worldcup');
  await page.evaluate(() =>
    localStorage.setItem('geupjido.worldcup.intro.v1', '1'),
  );
  await open(page, 'mixed', true);
  await expect(page.locator('.wcw-rail')).toHaveCount(0);
  await expectPlace(page, page.locator('.wcw-button')).toEqual([
    364, 522, 320, 48,
  ]);
  await expectPlace(page, page.locator('.wcw-map-art')).toEqual([
    164, 220, 720, 244,
  ]);
  // The focus stays on the one button, so Enter alone walks through.
  await expect(page.getByRole('button', { name: '다음' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', {
      name: '두 단지 중 더 살고 싶은 곳을 골라 주세요',
    }),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  const art = page.locator('.wcw-type img');
  await expect
    .poll(() => art.evaluate((n: HTMLImageElement) => n.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: '10판 시작하기' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(page.locator('#worldcup-title')).toBeFocused();
  expect(await page.evaluate((key) => localStorage.getItem(key), V2)).toBe('1');
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
  await page.reload();
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page.getByRole('button', { name: '월드컵 시작', exact: true }).click();
  await expect(cards(page)).toHaveCount(2);
});

test('a held Enter moves one step and never answers the first match', async ({
  page,
}) => {
  await open(page, 'mixed', true);
  await expect(page.getByRole('button', { name: '다음' })).toBeFocused();
  // Every further `down` of the same key is a repeat.
  const hold = async () => {
    for (let n = 0; n < 5; n++) await page.keyboard.down('Enter');
  };
  for (const step of [2, 3]) {
    await hold();
    await expect(
      page.getByRole('img', { name: `${step} / 3 단계` }),
    ).toBeVisible();
    await page.keyboard.up('Enter');
  }
  await hold();
  await expect(cards(page)).toHaveCount(2);
  await hold();
  await page.keyboard.up('Enter');
  await expect(page.locator('.wcw')).toHaveAttribute('data-phase', 'ready');
  await expect(page.getByText('0 / 10', { exact: true })).toBeVisible();
});

test('ten rounds stop for three seconds and then go on', async ({ page }) => {
  await open(page, 'end10');
  await expect(page.getByText('9 / 30', { exact: true })).toBeVisible();
  await cards(page).first().click();
  await expect(page.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  await expect(page.locator('#worldcup-title')).toBeFocused();
  await expect(page.getByText('10곳을 모두 골랐어요.')).toBeVisible();
  await expectPlace(page, page.locator('.wcw-set-house')).toEqual([
    607, 195, 100, 117,
  ]);
  await expectPlace(page, page.locator('.wcw-countdown-bar')).toEqual([
    460, 562, 393, 8,
  ]);
  await expect(cards(page)).toHaveCount(2, { timeout: 6000 });
  await expect(page.getByText('0 / 10', { exact: true })).toBeVisible();
});

test('twenty rounds only pass by with a notice', async ({ page }) => {
  await open(page, 'end20');
  await cards(page).first().click();
  const toast = page.locator('.wcw-toast');
  await expect(toast).toContainText('20판 완료!');
  await expect(toast).toContainText('10판만 더 하면 30판 결과가 나와요');
  await expect(page.getByText('0 / 10', { exact: true })).toBeVisible();
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await expect(toast).toBeEmpty();
});

test('thirty rounds show their result and sixty lead to the type', async ({
  page,
}) => {
  await open(page, 'end30');
  await cards(page).first().click();
  await expect(page.getByRole('heading', { name: '30판 결과' })).toBeVisible();
  await expect(page.locator('#worldcup-title')).toBeFocused();
  await expect(
    page.getByRole('heading', { name: '급지 순서와 같은 쪽을 주로 골랐어요' }),
  ).toBeVisible();
  await expect(page.getByText('60판 결과까지')).toBeVisible();
  await expectPlace(page, page.locator('.wcr-card')).toEqual([
    312, 170, 688, 320,
  ]);
  await expectPlace(page, page.locator('.wcr-house')).toEqual([
    800, 210, 176, 206,
  ]);
  await expectPlace(page, page.locator('.wcr-stats')).toEqual([
    324, 404, 664, 74,
  ]);
  await page.getByRole('button', { name: '10판 더 비교하기' }).click();
  await expect(cards(page)).toHaveCount(2);
  await page.goto('about:blank');
  await open(page, 'end60');
  await cards(page).first().click();
  await expect(page.getByRole('heading', { name: '60판 완료!' })).toBeVisible();
  await page.getByRole('button', { name: '내 급지 감각 보기' }).click();
  await expect(page.locator('#worldcup-title')).toBeFocused();
  await expect(
    page.getByRole('heading', { name: '입지 근본파' }),
  ).toBeVisible();
  await expect(page.getByText('30 / 30', { exact: true })).toBeVisible();
  await expectPlace(page, page.locator('.wcr-card')).toEqual([
    312, 170, 688, 320,
  ]);
  await expectPlace(page, page.locator('.wcr-art')).toEqual([
    758, 200, 218, 188,
  ]);
  await expectPlace(page, page.locator('.wcr-stats')).toEqual([
    324, 388, 664, 90,
  ]);
  await expect(cards(page)).toHaveCount(0);
});

for (const [scenario, title] of [
  ['end10', '10판 완료!'],
  ['end30', '30판 결과'],
] as const)
  test(`the narrow play goes on when ${scenario} is on screen`, async ({
    page,
  }) => {
    await open(page, scenario);
    await cards(page).first().click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect(page.locator('.worldcup-play')).toHaveAttribute(
      'data-phase',
      'ready',
    );
    await expect(page.locator('.worldcup-card')).toHaveCount(2);
  });

test('the narrow play shows the daily limit after sixty rounds', async ({
  page,
}) => {
  await open(page, 'r60');
  await expect(
    page.getByRole('heading', { name: '입지 근본파' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('.worldcup-play')).toHaveAttribute(
    'data-phase',
    'limit',
  );
  await expect(
    page.getByText(/오늘 일반 월드컵을 모두 마쳤어요/),
  ).toBeVisible();
});

test('reduced motion keeps only the bar of the countdown', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'end10');
  await cards(page).first().click();
  await expect(page.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((item) => (item as CSSAnimation).animationName)
      .filter((name) => name?.startsWith('wcw-')),
  );
  expect(running).toEqual(['wcw-countdown']);
});

test('the sixty-round result saves a 1080 × 1920 image and copies the link', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'r60');
  const save = page.getByRole('button', { name: '이미지 저장' });
  const copy = page.getByRole('button', { name: '링크 복사' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    save.click(),
  ]);
  expect(download.suggestedFilename()).toBe('minsim-60-result.png');
  const file = await readFile(await download.path());
  expect(file.subarray(1, 4).toString()).toBe('PNG');
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1920]);
  await expect(page.getByText('이미지를 저장했어요')).toBeVisible();
  await copy.click();
  await expect(page.getByText('링크를 복사했어요')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${new URL(page.url()).origin}/?worldcup=start`,
  );
  await page.goto('about:blank');
  await open(page, 'none');
  await expect(copy).toBeVisible();
  await expect(save).toHaveCount(0);
});

test('the selection map has the sizes and colours of the design', async ({
  page,
}) => {
  await open(page, 'map');
  await mapButton(page).click();
  const records = page.locator('.wcs-record');
  await expect(records).toHaveCount(4);
  await expectPlace(page, page.locator('.wcs-history')).toEqual([
    0, 0, 500, 640,
  ]);
  for (const [index, top] of [100, 216, 332, 448].entries())
    await expectPlace(page, records.nth(index)).toEqual([20, top, 460, 108]);
  await expectPlace(page, page.locator('.wcs-map > svg')).toEqual([
    532, 92, 484, 340,
  ]);
  expect((await place(page, page.locator('.wcs-legend'))).slice(0, 2)).toEqual([
    532, 500,
  ]);
  await expectPlace(
    page,
    page.getByRole('button', { name: '비교 계속하기' }),
  ).toEqual([20, 576, 224, 44]);
  await expectPlace(page, page.getByRole('button', { name: '이전' })).toEqual([
    360, 56, 36, 36,
  ]);
  await expectPlace(page, page.getByRole('button', { name: '다음' })).toEqual([
    452, 56, 36, 36,
  ]);
  const fill = (band: string) =>
    page
      .locator(`.wcs-map [data-band="${band}"]`)
      .first()
      .evaluate((path) => getComputedStyle(path).fill);
  expect(await fill('NO_COMPARISON')).toBe('rgb(233, 235, 238)');
  expect(await fill('LOW_SAMPLE')).toBe('rgb(174, 184, 198)');
  expect(await fill('BELOW_30')).toBe('rgb(187, 213, 253)');
  expect(await fill('FROM_30_TO_BELOW_70')).toBe('rgb(85, 156, 254)');
  expect(await fill('AT_LEAST_70')).toBe('rgb(3, 85, 164)');
});

test('a zone of the map opens its records and the play goes on after it', async ({
  page,
}) => {
  await open(page, 'map');
  await mapButton(page).click();
  const title = page.locator('.wcs-head h3');
  await expect(title).toHaveText('비교 기록 100');
  await page.getByRole('button', { name: '다음' }).click();
  await expect(page.getByText('2 / 25', { exact: true })).toBeVisible();
  // A few pixels beside a zone that is itself only a few pixels high.
  const zone = page.getByRole('button', { name: /^압구정, 비교/ });
  const box = (await zone.boundingBox())!;
  await page.mouse.click(box.x - 4, box.y + 2);
  await expect(title).toHaveText(/^압구정 기록 \d+$/);
  await expect(page.getByText('1 / 13', { exact: true })).toBeVisible();
  await expect(page.locator('.wcs-bubble')).toHaveText(
    /^압구정비교 \d+판 중 \d+판 선택\d+%$/,
  );
  const outline = page.locator('.wcs-selected');
  await expect(outline).toHaveCSS('stroke', 'rgb(22, 24, 28)');
  await expect(outline).toHaveCSS('stroke-width', '2px');
  await page.getByRole('button', { name: '전체 기록 보기' }).click();
  await expect(title).toHaveText('비교 기록 100');
  await page.getByRole('button', { name: '비교 계속하기' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(mapButton(page)).toBeFocused();
  await cards(page).first().click();
  await expect(page.getByRole('heading', { name: '60판 완료!' })).toBeVisible();
});

test('the keyboard reaches the map once and walks its zones', async ({
  page,
}) => {
  await open(page, 'map');
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await mapButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#worldcup-title')).toHaveText('내 선택 지도');
  await expect(page.locator('#worldcup-title')).toBeFocused();
  await expect(page.locator('.wcs-map [tabindex="0"]')).toHaveCount(1);
  await expect(page.locator('.wcs-record')).toHaveCount(4);
  const zones = page.locator('.wcs-map path[role="button"]:focus');
  // Every other stop is a real button, so one Tab leaves the map again.
  for (let n = 0; n < 12 && !(await zones.count()); n++)
    await page.keyboard.press('Tab');
  await expect(zones).toHaveCount(1);
  await expect(page.locator('.wcs-focus')).toBeVisible();
  const first = await zones.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(zones).not.toHaveAttribute('aria-label', first!);
  const name = (await zones.getAttribute('aria-label'))!.split(',')[0]!;
  await page.keyboard.press('Space');
  await expect(page.locator('.wcs-head h3')).toHaveText(
    new RegExp(`^${name} 기록 `),
  );
  await expect(zones).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '월드컵 닫기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a pick saved behind the map leaves the open zone and page as they are', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'map');
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  // The save waits for the clock.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await cards(page).first().click();
  await mapButton(page).click();
  await page.getByRole('button', { name: /^압구정, 비교/ }).press('Enter');
  const next = page.getByRole('button', { name: '다음' });
  await next.click();
  const at = page.getByText('2 / 13', { exact: true });
  await expect(at).toBeVisible();
  await expect(
    page.getByRole('button', { name: '비교 계속하기' }),
  ).toBeVisible();
  await page.clock.runFor(1000);
  // Saved: it was the last round of the day.
  await expect(
    page.getByRole('button', { name: '내일 다시 할 수 있어요' }),
  ).toBeVisible();
  await expect(page.locator('.wcs-head h3')).toHaveText(/^압구정 기록 \d+$/);
  await expect(at).toBeVisible();
  await expect(page.locator('.wcs-selected')).toBeVisible();
  await expect(next).toBeFocused();
  await page.getByRole('button', { name: '전체 기록 보기' }).click();
  await expect(page.locator('.wcs-record').first()).toContainText(
    '압구정 검토 단지 6',
  );
});

test('a held Enter neither opens a record nor answers the match behind the map', async ({
  page,
}) => {
  await open(page);
  await expect(cards(page).first()).toHaveAttribute('aria-disabled', 'false');
  await mapButton(page).focus();
  for (let n = 0; n < 5; n++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  const back = page.getByRole('button', { name: '비교 계속하기' });
  await expect(back).toBeVisible();
  await back.focus();
  for (let n = 0; n < 5; n++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByText('0 / 10', { exact: true })).toBeVisible();
});

test('a low screen reaches every button of the selection map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page, 'map');
  await mapButton(page).click();
  await expect(page.locator('.wcs-record')).toHaveCount(4);
  const buttons = page.getByRole('dialog').locator('button');
  for (const button of await buttons.all()) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await page.getByRole('button', { name: '비교 계속하기' }).click();
  await expect(cards(page)).toHaveCount(2);
});

test('the narrow play takes the place of the selection map at 1100px', async ({
  page,
}) => {
  await open(page);
  await mapButton(page).click();
  await expect(page.locator('.wcs-map')).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.locator('.worldcup-card')).toHaveCount(2);
  await expect(page.locator('.wcs')).toHaveCount(0);
});
