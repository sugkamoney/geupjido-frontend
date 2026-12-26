import { expect, test, type Locator, type Page } from '@playwright/test';
import { detailRecord } from '../src/features/map-exploration/api/test-data';
import { report, routes } from './helpers/live-map';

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
const mapTile = (page: Page) =>
  page.getByRole('button', { name: '내 선택 지도 열기' });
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

test('the selection map opens at its size and gives the focus back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // Before the first round, and with a hundred of them.
  for (const [scenario, records] of [
    ['mixed', 0],
    ['map-full', 4],
  ] as const) {
    await open(page, scenario);
    await mapTile(page).click();
    await expect(page.locator('#worldcup-title')).toHaveText('내 선택 지도');
    await expect(page.locator('#worldcup-title')).toBeFocused();
    await expect(page.locator('.wcs-map')).toBeVisible();
    await expect(page.locator('.wcs-record')).toHaveCount(records);
    expect(await page.locator('.wcw').boundingBox()).toEqual({
      x: 116,
      y: 112,
      width: 1048,
      height: 576,
    });
    const frame = page.locator('.wcw');
    await expectPlace(frame, page.locator('.wcw-close'), [996, 20, 32, 32]);
    // Nothing reaches past the lower edge, which the design moved up.
    for (const part of await page
      .locator('.wcs-record, .wcs-legend, .wcs-bubble, .wcs-empty')
      .all()) {
      const [, top, , height] = await place(frame, part);
      expect(top! + height!).toBeLessThanOrEqual(576 - 16);
    }
    await expect(
      page.getByRole('dialog').getByRole('button', { name: '비교 계속하기' }),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(mapTile(page)).toBeFocused();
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
    mapTile(page),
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

test.describe('on the real map', () => {
  const rail = (page: Page) =>
    page.getByRole('navigation', { name: '주 메뉴' });
  const reportPanel = (page: Page) =>
    page.getByRole('region', { name: '리포트 패널' });

  test('one panel at a time opens from the rail', async ({ page }) => {
    const requests = await routes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const button = (name: string) =>
      rail(page).getByRole('button', { name, exact: true });
    await expect(rail(page).getByRole('button')).toHaveText([
      '지도',
      '월드컵',
      '랭킹',
      '리포트',
      '내 기록',
    ]);
    await expect(page.locator('.shell-avatar')).toHaveCount(0);
    const panels = {
      랭킹: page.locator('#shell-ranking'),
      리포트: reportPanel(page),
      '내 기록': panel(page),
    };
    // Every way from one panel to another.
    for (const name of [
      '내 기록',
      '랭킹',
      '내 기록',
      '리포트',
      '랭킹',
      '리포트',
      '내 기록',
    ] as const) {
      await button(name).click();
      for (const [other, target] of Object.entries(panels)) {
        await expect(target).toHaveCount(other === name ? 1 : 0);
        await expect(button(other)).toHaveAttribute(
          'aria-pressed',
          String(other === name),
        );
      }
    }
    await expect(page.getByText('19 / 60판')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await expect(button('내 기록')).toBeFocused();
    expect(requests).toContain('/api/v1/worldcup/me');
  });

  for (const [width, height, x] of [
    [1920, 1080, 470],
    [1440, 900, 420],
    [1280, 800, 400],
  ] as const)
    test(`the windows open over a zone detail at ${width}`, async ({
      page,
    }) => {
      await routes(page);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.getByRole('button', { name: '리포트', exact: true }).click();
      await reportPanel(page)
        .getByRole('region', { name: '많이 올라간 권역' })
        .getByRole('button', {
          name: new RegExp(report.risenZones[0]!.zoneName),
        })
        .click();
      const detail = page.locator('.shell-detail');
      await expect(
        detail.getByRole('heading', { name: detailRecord.zone.name }),
      ).toBeVisible();
      await menu(page).click();
      await expect(panel(page)).toBeVisible();
      await expect(detail).toBeVisible();
      expect((await detail.boundingBox())!.x).toBe(x);
      expect(await overflowing(panel(page))).toEqual([]);
      for (const [target, title] of [
        [tile(page), '내 급지 감각'],
        [mapTile(page), '내 선택 지도'],
      ] as const) {
        await target.click();
        await expect(page.locator('#worldcup-title')).toHaveText(title);
        // The window is what the pointer meets above both panels.
        const box = (await page.locator('.wcw').boundingBox())!;
        expect(
          await page.evaluate(
            ([left, top]) =>
              !!document.elementFromPoint(left!, top!)?.closest('.wcw'),
            [box.x + 4, box.y + box.height / 2],
          ),
        ).toBe(true);
        await expect(page.getByText(/이어하기/)).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(target).toBeFocused();
        await expect(detail).toBeVisible();
      }
    });

  test('has no menu for it up to 1100px', async ({ page }) => {
    await routes(page);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto('/map-exploration');
    await expect(
      rail(page).getByRole('button', { name: '리포트', exact: true }),
    ).toBeVisible();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('.shell-avatar')).toBeVisible();
    await page.setViewportSize({ width: 1101, height: 800 });
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('.shell-avatar')).toHaveCount(0);
  });
});
