import { expect, test, type Locator, type Page } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, '1101px 이상에서만 쓰는 메뉴');

/** Opens my record of the example on its own day, 2026-11-20 in Korea. */
async function open(page: Page, scenario = 'me') {
  await page.clock.setFixedTime('2026-11-20T03:00:00Z');
  await page.goto(`/worldcup?scenario=${scenario}`);
  await menu(page).click();
  await expect(page.getByText('/ 60판')).toBeVisible();
}
const menu = (page: Page) =>
  page.getByRole('button', { name: '내 기록', exact: true });
const panel = (page: Page) => page.locator('#shell-record');
const tile = (page: Page) => page.getByRole('button', { name: /^60판 결과/ });
const go = (page: Page) => page.locator('.record-continue');
/** Position inside `frame`: left, top, width and height. */
async function place(frame: Locator, target: Locator) {
  const [outer, box] = [
    (await frame.boundingBox())!,
    (await target.boundingBox())!,
  ];
  return [box.x - outer.x, box.y - outer.y, box.width, box.height];
}
async function expectPlace(frame: Locator, target: Locator, want: number[]) {
  await expect(async () => {
    const got = await place(frame, target);
    got.forEach((value, i) =>
      expect(
        Math.abs(value - want[i]!),
        `${got} ≠ ${want}`,
      ).toBeLessThanOrEqual(1),
    );
  }).toPass({ timeout: 5000 });
}
/** Texts that are cut off or reach outside their own box. */
const overflowing = (target: Locator) =>
  target.evaluate((root) =>
    [root, ...Array.from(root.querySelectorAll('*'))]
      .filter(
        (node) =>
          node instanceof HTMLElement &&
          !node.matches('.sr-only') &&
          getComputedStyle(node).display !== 'inline' &&
          node.scrollWidth > node.clientWidth,
      )
      .map((node) => `${node.tagName}.${node.className}: ${node.textContent}`),
  );

test('the panel has the lengths of the design at 1920', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page);
  const at = (selector: string, want: number[]) =>
    expectPlace(panel(page), page.locator(selector), want);
  await at('.record-avatar', [20, 24, 44, 44]);
  await at('.record-stats', [20, 92, 349, 74]);
  await at('.record-today', [20, 222, 349, 192]);
  await at('.record-tiles', [32, 286, 325, 116]);
  await at('.record-continue', [20, 426, 349, 48]);
});

for (const [width, height, rail] of [
  [1920, 1080, 390],
  [1440, 900, 340],
  [1280, 800, 320],
] as const)
  test(`nothing is cut off in the ${rail}px panel and the window of ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const scenario of ['me', 'mixed', 'r60', 'none']) {
      await open(page, scenario);
      expect(
        Math.abs((await panel(page).boundingBox())!.width - rail),
      ).toBeLessThanOrEqual(1);
      expect(await overflowing(panel(page))).toEqual([]);
      if (scenario === 'mixed') continue;
      await tile(page).click();
      const frame = page.locator('.wcw');
      await expect(page.locator('.wcr-card')).toBeVisible();
      const box = (await frame.boundingBox())!;
      expect([box.x, box.y, box.width, box.height]).toEqual([
        (width - 784) / 2,
        (height - 502) / 2,
        784,
        502,
      ]);
      await expectPlace(
        frame,
        page.locator('#worldcup-title'),
        [48, 48, 688, 30],
      );
      await expectPlace(frame, page.locator('.wcr-card'), [48, 134, 688, 320]);
      await expectPlace(frame, page.locator('.wcw-close'), [732, 20, 32, 32]);
      // The description and the buttons beside it stay apart.
      const text = (await page.locator('.wcr-sub').boundingBox())!;
      const share = (await page.locator('.wcr-share').boundingBox())!;
      expect(text.x + text.width).toBeLessThan(share.x);
    }
  });

test('a result opens from its tile and gives the focus back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(tile(page)).toHaveText(/어제 결과 열기/);
  await tile(page).click();
  await expect(page.locator('#worldcup-title')).toBeFocused();
  await expect(
    page.getByText('11월 19일 1~60판에서 고른 단지를 토대로 분석했어요.'),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await expect(tile(page)).toBeFocused();
  await tile(page).click();
  await page.getByRole('button', { name: '내 기록 창 닫기' }).click();
  await expect(tile(page)).toBeFocused();
});

test('the worldcup opens over the panel, which counts the new round', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() =>
    localStorage.setItem('geupjido.worldcup.intro.v2', '1'),
  );
  await open(page);
  await expect(page.getByText('12 / 60판')).toBeVisible();
  await go(page).click();
  await page.getByRole('button', { name: '둘 다 잘 모르겠어요' }).click();
  await expect(page.locator('.wcw-cells [data-state=current]')).toHaveText('4');
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
  await expect(page.getByText('13 / 60판')).toBeVisible();
  await expect(go(page)).toBeFocused();
});

test('every button is in reach on a low screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page);
  for (const target of [
    page.getByRole('button', { name: '내 기록 닫기' }),
    go(page),
    tile(page),
  ]) {
    await target.scrollIntoViewIfNeeded();
    await expect(target).toBeInViewport({ ratio: 1 });
  }
  await tile(page).click();
  for (const name of ['이미지 저장', '링크 복사', '내 기록 창 닫기']) {
    const target = page.getByRole('button', { name });
    await target.scrollIntoViewIfNeeded();
    await expect(target).toBeInViewport({ ratio: 1 });
  }
  await page.getByRole('button', { name: '내 기록 창 닫기' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a narrower browser takes the window, the panel and the menu away', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await tile(page).click();
  await expect(page.locator('.wcr-card')).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await expect(menu(page)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '지도', exact: true }),
  ).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  await page.setViewportSize({ width: 1101, height: 800 });
  await expect(menu(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
});
