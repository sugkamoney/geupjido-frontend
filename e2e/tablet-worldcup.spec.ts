import { expect, test, type Locator, type Page } from '@playwright/test';
import { routes } from './helpers/live-map';

/** Figma 1445:31088. The project is 1024×768 with a touch screen. */
const LANDSCAPE = { width: 1024, height: 768 };
const PORTRAIT = { width: 768, height: 1024 };
/** 44 on a touch screen, around the 32 of the design. */
const CLOSE = { beside: [934, 14, 44, 44], above: [670, 10, 44, 44] };
const both = [
  ['on its side', LANDSCAPE],
  ['upright', PORTRAIT],
] as const;

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

const menu = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name, exact: true });
const cards = (page: Page) => page.locator('.wcw-card');
const mapButton = (page: Page) => page.locator('.wcw-map-open');

/** Opens the example worldcup at the first match, or at its explanation. */
async function play(page: Page, scenario = 'mixed', intro = false) {
  if (!intro)
    await page.addInitScript(() =>
      localStorage.setItem('geupjido.worldcup.intro.v2', '1'),
    );
  await page.goto(`/worldcup?scenario=${scenario}`);
  await menu(page, '월드컵').tap();
  await page.getByRole('button', { name: '월드컵 시작', exact: true }).tap();
  await expect(page.getByRole('dialog')).toBeVisible();
}
/** Opens the selection map of the worldcup. */
async function playMap(page: Page, scenario = 'map') {
  await play(page, scenario);
  await mapButton(page).tap();
  await expect(page.locator('.wcs-record')).toHaveCount(4);
  await expect(page.locator('.wcs-legend')).toBeVisible();
}
/** Opens my record of the example on its own day, 2026-11-20 in Korea. */
async function record(page: Page, scenario = 'me') {
  await page.clock.setFixedTime('2026-11-20T03:00:00Z');
  await page.goto(`/worldcup?scenario=${scenario}`);
  await menu(page, '내 기록').tap();
  await expect(page.locator('.record-today strong')).toHaveText(/\/ 60판$/);
}
async function recordResult(page: Page, scenario = 'me') {
  await record(page, scenario);
  await page.getByRole('button', { name: /^60판 결과/ }).tap();
  await expect(page.locator('.wcr-card')).toBeVisible();
}
async function recordMap(page: Page) {
  await record(page, 'map');
  await page.getByRole('button', { name: '내 선택 지도 열기' }).tap();
  await expect(page.locator('.wcs-record')).toHaveCount(4);
}
/** The system sheet of a tablet, which this browser does not have. */
const withShareSheet = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: (data: ShareData) => {
        (window as unknown as { shared: unknown }).shared = {
          url: data.url,
          files: data.files?.map((file) => file.name),
        };
        return Promise.resolve();
      },
    });
  });
/** Within a pixel of `[left, top, width, height]` in the window. */
async function expectPlace(
  page: Page,
  target: Locator,
  want: (number | null)[],
) {
  await expect(async () => {
    const frame = (await page.locator('.wcw').boundingBox())!;
    const box = (await target.boundingBox())!;
    const got = [box.x - frame.x, box.y - frame.y, box.width, box.height];
    want.forEach((value, side) => {
      if (value !== null)
        expect(
          Math.abs(got[side]! - value),
          `${target}: ${got} ≠ ${want}`,
        ).toBeLessThanOrEqual(1);
    });
  }).toPass({ timeout: 5000 });
}
async function expectWindow(page: Page, width: number, height: number) {
  const screen = page.viewportSize()!;
  await expect(async () => {
    const box = (await page.locator('.wcw').boundingBox())!;
    const want = [
      (screen.width - width) / 2,
      (screen.height - height) / 2,
      width,
      height,
    ];
    [box.x, box.y, box.width, box.height].forEach((value, side) =>
      expect(
        Math.abs(value - want[side]!),
        `${JSON.stringify(box)} ≠ ${want}`,
      ).toBeLessThanOrEqual(1),
    );
  }).toPass({ timeout: 5000 });
}
/** Parts of the window that lie over each other, though they should not. */
const overlaps = (page: Page, selectors: string[]) =>
  page.evaluate((names) => {
    const boxes = names.flatMap((name) =>
      Array.from(document.querySelectorAll(name))
        .filter((node) => node.checkVisibility())
        .map((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          // The words of a line, not the width that is left for them.
          const text = node.matches('h2, p, span, strong');
          return [name, (text ? range : node).getBoundingClientRect()] as const;
        }),
    );
    return boxes.flatMap(([a, one], i) =>
      boxes
        .slice(i + 1)
        .filter(
          ([, two]) =>
            one.left < two.right &&
            two.left < one.right &&
            one.top < two.bottom &&
            two.top < one.bottom,
        )
        .map(([b]) => `${a} × ${b}`),
    );
  }, selectors);
/** Parts that the edge of the window cuts off. */
const cutOff = (page: Page) =>
  page.locator('.wcw').evaluate((frame) => {
    const edge = frame.getBoundingClientRect();
    return Array.from(
      frame.querySelectorAll(
        'h2, h3, p, strong, small, button, dl, .wcw-card, .wcr-card, .wcs-record, .wcs-legend',
      ),
    )
      .filter((node) => !node.matches('.sr-only') && node.checkVisibility())
      .filter((node) => {
        const box = node.getBoundingClientRect();
        return (
          box.width > 0 &&
          (box.left < edge.left - 1 ||
            box.right > edge.right + 1 ||
            box.top < edge.top - 1 ||
            box.bottom > edge.bottom + 1)
        );
      })
      .map((node) => `${node.tagName}.${node.className}`);
  });

for (const [name, open, landscape, portrait] of [
  ['the worldcup', play, [992, 640], [728, 670]],
  ['its selection map', playMap, [992, 640], [728, 854]],
  ['the last result', recordResult, [728, 446], [728, 446]],
  ['the map of my record', recordMap, [992, 576], [728, 792]],
] as const)
  test(`${name} opens in the middle at the sizes of the design`, async ({
    page,
  }) => {
    await open(page);
    await expectWindow(page, landscape[0], landscape[1]);
    await expect.poll(() => cutOff(page)).toEqual([]);
    await page.setViewportSize(PORTRAIT);
    await expectWindow(page, portrait[0], portrait[1]);
    await expect.poll(() => cutOff(page)).toEqual([]);
  });

test('the widths between the designs take the narrower one', async ({
  page,
}) => {
  await play(page);
  for (const [width, height, frame] of [
    [1280, 800, 1048],
    [1279, 800, 992],
    [1024, 768, 992],
    [1023, 768, 728],
    [768, 1024, 728],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => (await page.locator('.wcw').boundingBox())!.width)
      .toBe(frame);
    await expect(page.locator('.wcw-rail[data-top]')).toHaveCount(
      frame === 728 ? 1 : 0,
    );
  }
});

test('on its side the rail stays and the cards move closer', async ({
  page,
}) => {
  await play(page);
  await expectPlace(page, page.locator('.wcw-rail'), [0, 0, 264, 640]);
  await expectPlace(page, page.locator('#worldcup-title'), [284, 84, null, 30]);
  await expectPlace(page, cards(page).nth(0), [284, 170, 320, 320]);
  await expectPlace(page, cards(page).nth(1), [652, 170, 320, 320]);
  await expectPlace(
    page,
    button(page, '둘 다 잘 모르겠어요'),
    [772, 522, 200, 48],
  );
  await expectPlace(page, button(page, '월드컵 닫기'), CLOSE.beside);
  await expectPlace(page, mapButton(page), [20, 576, 224, 44]);
  // The count of the goal ends with its bar.
  await expectPlace(page, page.locator('.wcw-goal > i'), [20, 552, 224, 8]);
  const [count, bar] = await Promise.all(
    ['small', 'i'].map((part) =>
      page.locator(`.wcw-goal > ${part}`).boundingBox(),
    ),
  );
  expect(
    Math.abs(count!.x + count!.width - bar!.x - bar!.width),
  ).toBeLessThanOrEqual(1);
});

test('upright the day stands above the cards', async ({ page }) => {
  await page.setViewportSize(PORTRAIT);
  await play(page, 'end30');
  await expectPlace(page, page.locator('.wcw-rail'), [0, 0, 728, 136]);
  await expect(page.getByText('29 / 60판', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('img', { name: /^오늘 60판 중 29판을 했어요/ }),
  ).toBeVisible();
  await expectPlace(page, page.locator('.wct'), [20, 41, 688, null]);
  await expectPlace(page, page.locator('.wct-bar').nth(0), [20, 98, 342, 8]);
  await expectPlace(page, page.locator('.wct-bar').nth(1), [366, 98, 342, 8]);
  await expectPlace(page, page.locator('.wct-thirty'), [344, 51, 40, 47]);
  await expectPlace(page, page.locator('.wct-sixty'), [668, 51, 40, 47]);
  await expectPlace(page, page.locator('#worldcup-title'), [20, 152, null, 30]);
  await expectPlace(page, cards(page).nth(0), [20, 238, 320, 320]);
  await expectPlace(page, cards(page).nth(1), [388, 238, 320, 320]);
  await expectPlace(
    page,
    button(page, '둘 다 잘 모르겠어요'),
    [508, 590, 200, 48],
  );
  await expectPlace(page, button(page, '월드컵 닫기'), CLOSE.above);
  // In Figma the arrow of this button lies under the close button.
  await expectPlace(page, mapButton(page), [null, 14, null, 36]);
  expect(
    await overlaps(page, [
      // Its larger touch area may lie over the picture.
      '.wcw-close .ui-close-active',
      '.wcw-map-open',
      '.wcw-rail > strong',
      '.wct-thirty',
      '.wct-sixty',
    ]),
  ).toEqual([]);
  // The thirtieth round opens the first result of the track.
  await cards(page).first().tap();
  await expect(page.getByRole('heading', { name: '30판 결과' })).toBeVisible();
  await expect(page.locator('.wct-thirty')).not.toHaveAttribute(
    'data-house',
    'none',
  );
  await expectPlace(page, page.locator('.wcr-card'), [20, 238, 688, 320]);
});

test('upright a comparison of one zone has its ten cells there', async ({
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await page.addInitScript(() =>
    localStorage.setItem('geupjido.worldcup.intro.v2', '1'),
  );
  await page.goto('/worldcup');
  const search = page.getByRole('combobox');
  await search.fill('압구정');
  await page.getByRole('option').first().tap();
  await page
    .getByRole('button', { name: '이 권역 단지 비교하기' })
    .tap({ timeout: 10_000 });
  await expect(cards(page)).toHaveCount(2);
  await expect(page.locator('.wct')).toHaveCount(0);
  await expect(
    page.getByText('압구정 단지끼리예요. 하루 60판에서 빠져요.'),
  ).toBeVisible();
  const cells = page.locator('.wcw-cells > span');
  await expect(cells).toHaveCount(10);
  await expectPlace(page, cells.nth(0), [20, 80, 32, 32]);
  await expectPlace(page, cells.nth(1), [60, 80, 32, 32]);
  await expectPlace(page, cells.nth(9), [380, 80, 32, 32]);
  await expectPlace(page, cards(page).nth(0), [20, 238, 320, 320]);
});

for (const [name, size] of both)
  test(`the explanation and the end screens fit ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await play(page, 'mixed', true);
    const { width } = (await page.locator('.wcw').boundingBox())!;
    const action = page.locator('.wcw-intro .wcw-button');
    for (let step = 0; step < 3; step++) {
      await expectPlace(page, action, [(width - 320) / 2, null, 320, 48]);
      const art = page.locator('.wcw-map-art, .wcw-examples, .wcw-type');
      const frame = (await page.locator('.wcw').boundingBox())!;
      const box = (await art.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(frame.x + 16);
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + width - 16);
      expect(
        await overlaps(page, [
          '.wcw-close',
          '.wcw-intro h2',
          '.wcw-intro-body',
          '.wcw-map-art, .wcw-examples, .wcw-type',
          '.wcw-dots > i',
          '.wcw-intro .wcw-button',
        ]),
      ).toEqual([]);
      await action.tap();
    }
    await expect(cards(page)).toHaveCount(2);
    for (const [scenario, title] of [
      ['end10', '10판 완료!'],
      ['end60', '60판 완료!'],
    ] as const) {
      await page.goto('about:blank');
      await play(page, scenario);
      await cards(page).first().tap();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect.poll(() => cutOff(page)).toEqual([]);
    }
    await page.goto('about:blank');
    await play(page, 'end20');
    await cards(page).first().tap();
    await expect(page.locator('.wcw-toast')).toContainText('20판 완료!');
    expect(
      await overlaps(page, ['.wcw-toast > div', '.wcw-close', '.wct-thirty']),
    ).toEqual([]);
  });

test('upright the map stands above four rounds in two columns', async ({
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await playMap(page);
  await expectPlace(page, page.locator('#worldcup-title'), [20, 20, null, 30]);
  await expectPlace(page, page.locator('.wcs-sub'), [20, 54, null, 20]);
  await expectPlace(page, page.locator('.wcs-map > svg'), [20, 86, 688, 290]);
  const marks = page.locator('.wcs-legend li');
  for (const [index, left] of [20, 140, 240, 380, 500, 605].entries())
    await expectPlace(page, marks.nth(index), [left, 396, null, 16]);
  await expectPlace(page, page.locator('.wcs-history'), [0, 432, 728, 422]);
  await expectPlace(page, page.locator('.wcs-head'), [20, 452, null, 28]);
  await expectPlace(page, button(page, '이전'), [588, 448, 36, 36]);
  await expectPlace(page, button(page, '다음'), [680, 448, 36, 36]);
  const records = page.locator('.wcs-record');
  await expectPlace(page, records.nth(0), [20, 500, 340, null]);
  await expectPlace(page, records.nth(1), [368, 500, 340, null]);
  const [first, second, third, fourth] = await Promise.all(
    [0, 1, 2, 3].map(async (n) => (await records.nth(n).boundingBox())!),
  );
  expect(first!.height).toBeGreaterThanOrEqual(108);
  // The two of a row are as tall as each other.
  expect(second!.height).toBe(first!.height);
  expect([third!.x, fourth!.x]).toEqual([first!.x, second!.x]);
  expect(third!.y - first!.y - first!.height).toBe(8);
  await expectPlace(page, button(page, '비교 계속하기'), [20, 790, 224, 44]);
  // The Tab key follows what is on screen.
  await page.locator('.wcs-map [tabindex="0"]').focus();
  for (const target of [button(page, '다음'), records.first()]) {
    for (let n = 0; n < 2; n++) {
      if (await target.evaluate((node) => node === document.activeElement))
        break;
      await page.keyboard.press('Tab');
    }
    await expect(target).toBeFocused();
  }
});

test('on its side the map leaves the margin of the window', async ({
  page,
}) => {
  await playMap(page);
  await expectPlace(page, page.locator('.wcs-history'), [0, 0, 500, 640]);
  await expectPlace(page, page.locator('.wcs-map > svg'), [532, 92, 440, 340]);
  await expectPlace(page, page.locator('.wcs-legend'), [532, 500, null, null]);
  await expectPlace(page, button(page, '월드컵 닫기'), CLOSE.beside);
  await expectPlace(page, button(page, '비교 계속하기'), [20, 576, 224, 44]);
});

for (const [name, size] of both) {
  test(`a zone of the map opens its records ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await playMap(page);
    await page.getByRole('button', { name: /^압구정, 비교/ }).press('Enter');
    await expect(page.locator('.wcs-head h3')).toHaveText(/^압구정 기록 \d+$/);
    await expect(page.locator('.wcs-bubble')).toBeVisible();
    await expect.poll(() => cutOff(page)).toEqual([]);
    expect(
      await overlaps(page, [
        '.wcs-head h3',
        '.wcs-head p',
        '.wcs-all',
        '.wcs-pages > button',
        '.wcs-record',
        '.wcs-bubble',
        '.wcs-legend',
        '.wcw-close',
      ]),
    ).toEqual([]);
  });

  test(`long names stay whole or end in dots ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await play(page, 'long');
    await expect(cards(page)).toHaveCount(2);
    await cards(page).first().tap();
    await expect(page.locator('.wcw')).toHaveAttribute('data-phase', 'ready');
    await mapButton(page).tap();
    await expect(page.locator('.wcs-record')).toHaveCount(1);
    expect(
      await page
        .locator('.wcs-record :is(b, small)')
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (node) =>
                node.scrollWidth > node.clientWidth + 1 &&
                getComputedStyle(node).textOverflow !== 'ellipsis',
            )
            .map((node) => node.textContent),
        ),
    ).toEqual([]);
    await expect.poll(() => cutOff(page)).toEqual([]);
  });

  test(`the description of every type has three lines ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    // Three lines of 22, clear of the four metrics below them and the art beside.
    for (const type of [
      'r60',
      'r60-new-build',
      'r60-large-complex',
      'r60-hidden-value',
      'r60-seoul',
      'r60-metro-area',
    ]) {
      await page.goto('about:blank');
      await play(page, type);
      const text = page.locator('.wcr-sixty > p');
      await expect(text).toContainText(/\d+판 중 \d+판에서/);
      const [line, metrics, art] = await Promise.all([
        text.boundingBox(),
        page.locator('.wcr-stats').boundingBox(),
        page.locator('.wcr-art').boundingBox(),
      ]);
      expect(line!.height, type).toBe(66);
      expect(line!.y + line!.height, type).toBeLessThan(metrics!.y);
      expect(line!.x + line!.width, type).toBeLessThan(art!.x);
    }
  });

  test(`one button shares the result ${name}`, async ({ page }) => {
    await withShareSheet(page);
    await page.setViewportSize(size);
    for (const open of [
      () => play(page, 'r60'),
      () => recordResult(page, 'me'),
    ]) {
      await open();
      const card = page.locator('.wcr-card');
      await expect(card).toBeVisible();
      const share = button(page, '공유하기');
      await expect(share).toBeVisible();
      await expect(button(page, '이미지 저장')).toHaveCount(0);
      await expect(button(page, '링크 복사')).toHaveCount(0);
      // At the end of the description, as wide as the card.
      const [box, edge, text] = await Promise.all([
        share.boundingBox(),
        card.boundingBox(),
        page.locator('.wcr-sub').boundingBox(),
      ]);
      expect(Math.abs(box!.x + box!.width - 8 - edge!.x - 688)).toBeLessThan(2);
      expect(Math.abs(box!.y + 16 - text!.y - 10)).toBeLessThan(2);
      expect(await overlaps(page, ['.wcr-sub', '.wcr-share > button'])).toEqual(
        [],
      );
      await expect(async () => {
        await share.tap();
        expect(
          await page.evaluate(() => Reflect.get(window, 'shared')),
        ).toEqual({
          url: `${new URL(page.url()).origin}/?worldcup=start`,
          files: ['minsim-60-result.png'],
        });
      }).toPass({ timeout: 10_000 });
      await page.goto('about:blank');
    }
  });

  test(`without a share sheet a menu has both ways to share ${name}`, async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'share', { value: undefined }),
    );
    await page.setViewportSize(size);
    const share = button(page, '공유하기');
    const save = button(page, '이미지 저장');
    const copy = button(page, '링크 복사');
    const say = page.locator('.worldcup-say');
    for (const open of [
      () => play(page, 'r60'),
      () => recordResult(page, 'me'),
    ]) {
      await open();
      await expect(share).toBeVisible();
      await expect(save).toHaveCount(0);
      await share.tap();
      // Figma 1475:897: below the button, at the end of the card.
      const [area, edge, press] = await Promise.all([
        page.locator('.wcr-share-menu').boundingBox(),
        page.locator('.wcr-card').boundingBox(),
        share.boundingBox(),
      ]);
      expect([area!.width, area!.height]).toEqual([176, 104]);
      expect(area!.x + 176).toBeCloseTo(edge!.x + edge!.width, 0);
      expect(area!.y).toBeCloseTo(press!.y + press!.height + 8, 0);
      const first = (await save.boundingBox())!;
      expect([first.width, first.height]).toEqual([176, 48]);
      expect(first.y).toBeCloseTo(area!.y + 4, 0);
      const icon = (await save.locator('svg').boundingBox())!;
      expect([icon.x - area!.x, icon.width]).toEqual([16, 20]);

      // Only the menu closes, and the window stays.
      const card = page.locator('.wcr-card');
      for (const close of [
        () => page.keyboard.press('Escape'),
        () => share.tap(),
        () => card.tap({ position: { x: 40, y: 40 } }),
      ]) {
        await expect(save).toBeVisible();
        await close();
        await expect(save).toHaveCount(0);
        await expect(card).toBeVisible();
        await share.tap();
      }
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        save.tap(),
      ]);
      expect(download.suggestedFilename()).toBe('minsim-60-result.png');
      await expect(say).toHaveText('이미지를 저장했어요');
      await expect(save).toHaveCount(0);
      await expect(share).toBeFocused();
      await share.tap();
      await copy.tap();
      await expect(say).toHaveText(/링크를 복사했어요|복사가 막혀 있어요/);
      await expect(copy).toHaveCount(0);
      await expect(share).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.goto('about:blank');
    }
  });
}

test('the result of a desktop keeps its two buttons', async ({ page }) => {
  await withShareSheet(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await play(page, 'r60');
  await expect(button(page, '이미지 저장')).toBeVisible();
  await expect(button(page, '링크 복사')).toBeVisible();
  await expect(button(page, '공유하기')).toHaveCount(0);
});

for (const [width, height] of [
  [768, 1024],
  [1100, 800],
  [1279, 800],
] as const)
  test(`my record is in the menu of the real map at ${width}`, async ({
    page,
  }) => {
    await routes(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.shell-avatar')).toHaveCount(0);
    await menu(page, '내 기록').tap();
    const panel = page.locator('#shell-record');
    await expect(page.getByText('19 / 60판')).toBeVisible();
    expect((await panel.boundingBox())!.width).toBe(320);
    for (const [target, title] of [
      [page.getByRole('button', { name: /^60판 결과/ }), '내 급지 감각'],
      [page.getByRole('button', { name: '내 선택 지도 열기' }), '내 선택 지도'],
    ] as const) {
      await target.tap();
      await expect(page.locator('#worldcup-title')).toHaveText(title);
      await button(page, '내 기록 창 닫기').tap();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(target).toBeFocused();
      await expect(panel).toBeVisible();
    }
  });

for (const [width, height] of [
  [1024, 640],
  [944, 656],
] as const)
  test(`every button is in reach on ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const reach = async () => {
      const buttons = page.getByRole('dialog').getByRole('button');
      expect(await buttons.count()).toBeGreaterThan(1);
      for (const target of await buttons.all()) {
        await target.scrollIntoViewIfNeeded();
        await expect(target).toBeInViewport({ ratio: 1 });
      }
    };
    await play(page, 'map');
    await expect(cards(page)).toHaveCount(2);
    await reach();
    await mapButton(page).tap();
    await expect(page.locator('.wcs-record')).toHaveCount(4);
    await reach();
    await button(page, '비교 계속하기').tap();
    await button(page, '월드컵 닫기').tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await recordResult(page);
    await reach();
    await recordMap(page);
    await reach();
  });

test('turning the tablet keeps the match, the zone and the page', async ({
  page,
}) => {
  await play(page, 'map');
  await expect(cards(page)).toHaveCount(2);
  const names = page.locator('.wcw-name');
  const before = await names.allTextContents();
  await page.setViewportSize(PORTRAIT);
  await expect(page.locator('.wct')).toBeVisible();
  expect(await names.allTextContents()).toEqual(before);
  await mapButton(page).tap();
  await page.getByRole('button', { name: /^압구정, 비교/ }).press('Enter');
  const title = page.locator('.wcs-head h3');
  await expect(title).toHaveText(/^압구정 기록 \d+$/);
  await button(page, '다음').tap();
  const at = page.getByText('2 / 13', { exact: true });
  await expect(at).toBeVisible();
  for (const size of [LANDSCAPE, PORTRAIT, LANDSCAPE]) {
    await page.setViewportSize(size);
    await expect(page.locator('.wcs')).toHaveAttribute(
      'data-layout',
      size === LANDSCAPE ? 'split' : 'tall',
    );
    await expect(title).toHaveText(/^압구정 기록 \d+$/);
    await expect(at).toBeVisible();
    await expect(page.locator('.wcs-selected')).toBeVisible();
  }
  await button(page, '비교 계속하기').tap();
  expect(await names.allTextContents()).toEqual(before);
});

test('turning the tablet keeps the result and the window of my record', async ({
  page,
}) => {
  await play(page, 'end60');
  await cards(page).first().tap();
  await button(page, '내 급지 감각 보기').tap();
  const type = page.getByRole('heading', { name: '입지 근본파' });
  await expect(type).toBeVisible();
  await page.setViewportSize(PORTRAIT);
  await expect(type).toBeVisible();
  await expect(page.locator('.wct-sixty[data-type]')).toBeVisible();
  await page.setViewportSize(LANDSCAPE);
  await expect(type).toBeVisible();
  await recordMap(page);
  await button(page, '다음').tap();
  await expect(page.getByText('2 / 25', { exact: true })).toBeVisible();
  await page.setViewportSize(PORTRAIT);
  await expect(page.getByText('2 / 25', { exact: true })).toBeVisible();
  await expect(page.locator('#shell-record')).toBeVisible();
});

test('the focus stays on the button in use when the tablet turns', async ({
  page,
}) => {
  await playMap(page);
  const next = button(page, '다음');
  await next.tap();
  await expect(page.getByText('2 / 25', { exact: true })).toBeVisible();
  await next.focus();
  for (const layout of ['tall', 'split']) {
    await page.setViewportSize(layout === 'tall' ? PORTRAIT : LANDSCAPE);
    await expect(page.locator('.wcs')).toHaveAttribute('data-layout', layout);
    await expect(next).toBeFocused();
  }
});

test('the focus stays on what shares when a large tablet turns', async ({
  page,
}) => {
  await withShareSheet(page);
  const [upright, side] = [
    { width: 1024, height: 1366 },
    { width: 1366, height: 1024 },
  ];
  for (const open of [() => play(page, 'r60'), () => recordResult(page)]) {
    await page.setViewportSize(upright);
    await open();
    await button(page, '공유하기').focus();
    await page.setViewportSize(side);
    await expect(button(page, '이미지 저장')).toBeFocused();
    await button(page, '링크 복사').focus();
    await page.setViewportSize(upright);
    await expect(button(page, '공유하기')).toBeFocused();
  }
});

test('the focus of a window goes to my record when the width becomes a phone', async ({
  page,
}) => {
  for (const open of [recordResult, recordMap]) {
    await page.setViewportSize(LANDSCAPE);
    await open(page);
    await button(page, '내 기록 창 닫기').focus();
    await page.setViewportSize({ width: 700, height: 768 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(menu(page, '내 기록')).toBeFocused();
  }
});
