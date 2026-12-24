import { expect, test, type Page } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import { timelineRecord } from '../src/features/worldcup/api/test-data';

/** Figma 1209:8504. Desktop widths 1101–1919; below and above are unchanged. */
const city = {
  ...cityRecord,
  bounds: { west: 126.98, south: 37.47, east: 127.05, north: 37.53 },
};

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, 'The narrow desktop layout has no mobile counterpart.');
  await page.route('**/api/v1/worldcup/**', (route) =>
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
        ? [zoneRecord]
        : path.endsWith('/complexes')
          ? []
          : path.endsWith('/search')
            ? { cities: [], zones: [], complexes: [] }
            : path.endsWith('/status')
              ? mapStatusFixture
              : { ...detailRecord, zone: zoneRecord, complexes: [] };
    await route.fulfill({ json });
  });
});

const parts = {
  panel: '.shell-left-panel',
  detail: '.shell-detail',
  search: '.ui-search-field',
  basis: '.map-basis-switch',
  toast: '.map-basis-toast',
  chip: '.map-status-summary',
  popover: '.map-status-panel',
  vote: '.map-vote-button',
  controls: '.shell-map-controls',
} as const;
type Part = keyof typeof parts;
type Rect = { x: number; y: number; width: number; height: number };

/** Rounded boxes of the parts on screen, read in one frame. */
const boxes = (page: Page) =>
  page.evaluate((selectors) => {
    const found: Record<string, Rect> = {};
    for (const [name, selector] of Object.entries(selectors)) {
      const node = document.querySelector(selector);
      if (!node?.getClientRects().length) continue;
      const box = node.getBoundingClientRect();
      found[name] = {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    }
    return found;
  }, parts) as Promise<Partial<Record<Part, Rect>>>;

const openZone = async (page: Page) => {
  await page.getByRole('button', { name: '구 예시구' }).click();
  await page.getByRole('button', { name: '권역 예시권역' }).click();
  await expect(page.locator(parts.detail)).toBeVisible();
};
const openRanking = async (page: Page) => {
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.locator(parts.panel)).toBeVisible();
};
const ready = async (page: Page) => {
  await expect(page.locator('.map-status-trigger')).toContainText('초기 급지');
  await page.evaluate(() => document.fonts.ready);
};

/**
 * Unrounded widths of the parts sized by their text. Systems draw the same
 * font a few px wider or narrower, so edges below follow from these.
 */
const textWidths = async (page: Page) => {
  const [chip, basis] = await page.evaluate(
    (selectors) =>
      selectors.map(
        (selector) =>
          document.querySelector(selector)!.getBoundingClientRect().width,
      ),
    [parts.chip, parts.basis],
  );
  return {
    basis: basis!,
    /** Whole px that the search leaves on top of the design's 115 and 158. */
    chipExtra: Math.max(0, Math.ceil(chip!) - 115),
    basisExtra: Math.max(0, Math.ceil(basis!) - 158),
  };
};

/** Stands in for a system that draws the font wider or narrower. */
const setLetterSpacing = (page: Page, letterSpacing: string) =>
  page.addStyleTag({
    content: `* { letter-spacing: ${letterSpacing} !important; }`,
  });

function expectNoOverlap(found: Partial<Record<Part, Rect>>, label: string) {
  const list = Object.entries(found);
  for (const [index, [a, one]] of list.entries())
    for (const [b, two] of list.slice(index + 1))
      expect(
        one.x < two.x + two.width &&
          two.x < one.x + one.width &&
          one.y < two.y + two.height &&
          two.y < one.y + one.height,
        `${label}: ${a} overlaps ${b}`,
      ).toBe(false);
}

for (const [width, height, expected] of [
  [
    1440,
    900,
    {
      panel: { x: 64, y: 0, width: 340, height: 900 },
      detail: { x: 420, y: 16, width: 320, height: 868 },
      search: { x: 748, y: 16, width: 300, height: 44 },
      basis: { x: 1056, y: 16, height: 44 },
      vote: { x: 1344, y: 72, width: 80, height: 80 },
    },
  ],
  [
    1280,
    800,
    {
      panel: { x: 64, y: 0, width: 320, height: 800 },
      detail: { x: 400, y: 16, width: 300, height: 768 },
      search: { x: 708, y: 16, width: 260, height: 44 },
      basis: { x: 976, y: 16, height: 44 },
      vote: { x: 1184, y: 72, width: 80, height: 80 },
    },
  ],
] as const) {
  test(`ranking + zone detail matches the design at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await openZone(page);
    await openRanking(page);
    await expect.poll(() => boxes(page)).toMatchObject(expected);
    const { chip, basis } = await boxes(page);
    expect(chip).toMatchObject({ y: 16, height: 44 });
    expect(chip!.x + chip!.width).toBe(width - 16);
    expect(chip!.x - basis!.x - basis!.width).toBeGreaterThanOrEqual(8);
    // Its five drawn characters may each round by half a pixel.
    expect(chip!.width).toBeGreaterThanOrEqual(115 - 3);
    expect(chip!.width).toBeLessThanOrEqual(115 + 3);
    await expect(page.locator('.map-vote-bubble')).toBeHidden();
    await expect(page.locator(parts.vote)).toHaveAccessibleDescription(
      '민심 급지는 표로 정해져요. 한 표 보태 볼까요?',
    );
    await expect(
      page.getByRole('combobox', { name: '지역 검색' }),
    ).toHaveAttribute('placeholder', '권역, 구, 단지 검색');
  });
}

/** Opens and closes the panels in the order that visits all four sets. */
async function visitPanelSets(
  page: Page,
  check: (panels: 'none' | 'detail' | 'both' | 'ranking') => Promise<void>,
) {
  await check('none');
  await openZone(page);
  await check('detail');
  await openRanking(page);
  await check('both');
  await page.getByRole('button', { name: '권역 상세 닫기' }).click();
  await check('ranking');
}

test('the switch centers in the free map and else sits beside the search', async ({
  page,
}) => {
  // Measured in the 12/24 handoff HTML (?scr=1440, ?scr=1280). A lone detail
  // starts at 76 here and at 80 there, so its center is 2 to the left. With
  // both panels open there is no room to center: 8 beside the search.
  for (const [width, height, search, center] of [
    [1440, 900, 300, { none: 760, detail: 922, both: null, ranking: 930 }],
    [1280, 800, 260, { none: 680, detail: 832, both: null, ranking: 840 }],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    const half = (await textWidths(page)).basis / 2;
    await visitPanelSets(page, async (panels) => {
      const middle = center[panels];
      await expect
        .poll(async () => {
          const found = await boxes(page);
          if (!found.search || !found.basis) return null;
          return {
            search: found.search.width,
            x: middle
              ? found.basis.x
              : found.basis.x - found.search.x - found.search.width,
            y: found.basis.y,
          };
        }, `${width} ${panels}`)
        .toEqual({ search, x: middle ? Math.round(middle - half) : 8, y: 16 });
      expectNoOverlap(await boxes(page), `${width} ${panels}`);
    });
  }
});

for (const letterSpacing of ['-0.02em', '0', '0.05em']) {
  test(`the chip and the switch keep their rule at the edge widths, letter spacing ${letterSpacing}`, async ({
    page,
  }) => {
    const load = async (width: number) => {
      await page.setViewportSize({ width, height: 720 });
      await page.goto('/');
      await ready(page);
      await setLetterSpacing(page, letterSpacing);
    };
    await load(1280);
    const { chipExtra, basisExtra } = await textWidths(page);
    // The switch leaves the row only when the search would go under 160.
    const lastDropped = 1172 + chipExtra + basisExtra;
    for (const width of [
      1919,
      1439,
      1200,
      lastDropped + 1,
      lastDropped,
      1101,
    ]) {
      await load(width);
      await visitPanelSets(page, async (panels) => {
        const at = `${width} ${panels}`;
        const dropped = panels === 'both' && width <= lastDropped;
        await expect
          .poll(async () => {
            const { search, basis, chip } = await boxes(page);
            if (!search || !basis || !chip) return null;
            return {
              chip: [chip.x + chip.width, chip.y],
              basis: dropped
                ? [basis.x - search.x, basis.y]
                : [basis.x - search.x - search.width >= 8, basis.y],
              search: search.width >= 160,
              // A dropped switch gives its room to the search.
              alone: dropped
                ? search.width === Math.min(260, width - 847 - chipExtra)
                : chip.x - basis.x - basis.width >= 7,
            };
          }, at)
          .toEqual({
            chip: [width - 16, 16],
            basis: dropped ? [0, 68] : [true, 16],
            search: true,
            alone: true,
          });
        expectNoOverlap(await boxes(page), at);
        if (width === 1200 && panels === 'both')
          await expect(
            page.getByRole('combobox', { name: '지역 검색' }),
          ).toHaveAttribute('placeholder', '권역, 단지 검색');
      });
    }
  });
}

test('the popover opens 8 below the chip and pushes the vote button', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1101, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await openZone(page);
    await openRanking(page);
    // At 1101 it ends 8 right of the dropped switch, which starts at 708.
    const panel =
      width === 1101
        ? Math.round(width - 16 - 708 - 8 - (await textWidths(page)).basis)
        : 440;
    await page.locator('.map-status-trigger').click();
    await expect
      .poll(async () => {
        const { popover, vote } = await boxes(page);
        if (!popover || !vote) return null;
        return {
          y: popover.y,
          right: popover.x + popover.width,
          width: popover.width,
          gap: vote.y - popover.y - popover.height,
          vote: vote.x,
        };
      })
      .toEqual({
        y: 68,
        right: width - 16,
        width: panel,
        gap: 12,
        vote: width - 96,
      });
    expectNoOverlap(await boxes(page), `${width} popover`);
    await page.keyboard.press('Escape');
    await expect(page.locator('.map-status-trigger')).toBeFocused();
  }
});

test('a chip with an error text keeps its right edge, open or closed', async ({
  page,
}) => {
  await page.route('**/api/v1/map/status', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  // Unrounded: a 2px shift must not hide in rounding.
  const edges = () =>
    page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const chip = box('.map-status-summary');
      return {
        chip: [chip.left, chip.right, chip.top],
        voteRight: box('.map-vote-button').right,
        gap: Math.min(
          ...['.map-basis-switch', '.ui-search-field']
            .map(box)
            .filter(({ top, bottom }) => top < chip.bottom && bottom > chip.top)
            .map(({ right }) => chip.left - right),
        ),
      };
    });
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1223, 800],
    [1101, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.map-status-trigger')).toHaveText(
      '불러오지 못했어요',
    );
    await page.evaluate(() => document.fonts.ready);
    for (const panels of ['none', 'ranking + detail']) {
      if (panels !== 'none') {
        await openZone(page);
        await openRanking(page);
      }
      const at = `${width} ${panels}`;
      await expect
        .poll(async () => (await edges()).chip[1], at)
        .toBeCloseTo(width - 16, 1);
      const closed = await edges();
      expect(closed.voteRight, at).toBeCloseTo(width - 16, 1);
      expect(closed.gap, at).toBeGreaterThanOrEqual(8);
      await page.locator('.map-status-trigger').click();
      await expect(page.locator(parts.popover)).toBeVisible();
      const open = await edges();
      expect(open.chip, at).toEqual(closed.chip);
      expect(open.voteRight, at).toBeCloseTo(width - 16, 1);
      await page.keyboard.press('Escape');
    }
  }
});

test('only the screen width picks the chip, also while the popover is open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto('/');
  await ready(page);
  // Wide text: the card that turns into the chip must be measured again.
  await setLetterSpacing(page, '0.05em');
  await openZone(page);
  await openRanking(page);
  const layout = async () => {
    const { panel, detail, search, chip } = await boxes(page);
    return [panel?.width, detail?.width, search?.width, chip?.width === 256];
  };
  await expect.poll(layout).toEqual([390, 360, 340, true]);
  await page.setViewportSize({ width: 1919, height: 900 });
  await expect.poll(async () => (await layout())[3]).toBe(false);
  const { chipExtra, basisExtra } = await textWidths(page);
  const lastDropped = 1172 + chipExtra + basisExtra;
  await page.setViewportSize({ width: 1920, height: 900 });
  await expect.poll(layout).toEqual([390, 360, 340, true]);
  await page.locator('.map-status-trigger').click();
  for (const [width, expected] of [
    [1919, [340, 320, 300, false]],
    [1624, [340, 320, 300, false]],
    [1440, [340, 320, 300, false]],
    [1439, [320, 300, 260, false]],
    [lastDropped + 1, [320, 300, 160, false]],
    [lastDropped, [320, 300, 260, false]],
    [1101, [320, 300, 254 - chipExtra, false]],
    [1920, [390, 360, 340, true]],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(layout, `${width}`).toEqual(expected);
    await expect(page.locator(parts.popover)).toBeVisible();
    // The chip can step aside for a frame while the switch is still moving.
    await expect
      .poll(async () => {
        const { chip } = await boxes(page);
        return chip && [chip.x + chip.width, chip.y];
      }, `${width}`)
      .toEqual([width - 16, 16]);
  }
  // 768–1100 keeps its review layout until it has a design.
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect.poll(async () => (await boxes(page)).panel?.width).toBe(390);
});

test('search results stay readable under the short field', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await ready(page);
  await openZone(page);
  await openRanking(page);
  await page.getByRole('combobox', { name: '지역 검색' }).fill('없는 곳');
  const results = page.locator('.shell-search-results');
  await expect(results).toBeVisible();
  expect((await results.boundingBox())!.width).toBe(260);
  const { chip, vote } = await boxes(page);
  expect(chip!.y).toBe(16);
  expect(vote).toMatchObject({ x: 1184, y: 72 });
});

test('ranking filters keep the 20 inset and one line in the narrow panel', async ({
  page,
}) => {
  await page.route('**/api/v1/rankings/zones*', (route) =>
    route.fulfill({ json: responseBody() }),
  );
  await page.goto('/');
  await openRanking(page);
  const metrics = () =>
    page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const [first, second, third] = Array.from(
        document.querySelectorAll('.ranking-sort'),
      ).map((node) => node.getBoundingClientRect());
      return {
        inset: first!.x - box('.shell-left-panel').x,
        padding: getComputedStyle(document.querySelector('.ranking-sort')!)
          .paddingLeft,
        gap: Math.round(second!.x - first!.right),
        oneLine: third!.y === first!.y && box('.ranking-region').y === first!.y,
      };
    });
  await expect(page.locator('.ranking-sort').first()).toBeVisible();
  for (const [width, padding, gap] of [
    [1440, '8px', 4],
    [1280, '6px', 3],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(metrics, `${width}`)
      .toEqual({ inset: 20, padding, gap, oneLine: true });
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect
    .poll(metrics)
    .toEqual({ inset: 20, padding: '12px', gap: 8, oneLine: true });
});

test('the collecting note keeps one line and its gaps at every panel width', async ({
  page,
}) => {
  await page.route('**/api/v1/rankings/zones*', (route) => {
    const tab = new URL(route.request().url()).searchParams.get('tab');
    return route.fulfill({
      json: {
        ...responseBody(),
        tab,
        zones: [
          {
            zoneId: zoneRecord.id,
            name: '예시권역',
            cityName: '예시구',
            regionName: '서울',
            rankingBasis: 'INITIAL',
            tier: null,
            rank: null,
            rankTotal: 27,
            previousTier: null,
            tierDelta: null,
            movement: 'NONE',
            validVoteCount: 46,
            participantCount: 10,
            crossZoneVoteCount: 20,
          },
        ],
      },
    });
  });
  await page.goto('/');
  await ready(page);
  await openRanking(page);
  const note = page.getByText('표와 참여한 사람이 더 모이면 급지가 나와요.');
  await expect(page.locator('.ranking-zone')).toBeVisible();
  await expect(note).toHaveCount(0);
  await page.getByRole('button', { name: /^모으는 중/ }).click();
  await expect(note).toHaveCSS('color', 'rgb(154, 160, 168)');
  for (const [width, height, panel] of [
    [1920, 1080, 390],
    [1440, 900, 340],
    [1280, 800, 320],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          const note = box('.ranking-note');
          return {
            panel: Math.round(box('.shell-left-panel').width),
            height: note.height,
            above: Math.round(note.top - box('.ranking-controls').bottom),
            below: Math.round(box('.ranking-zones').top - note.bottom),
          };
        }),
      )
      .toEqual({ panel, height: 18, above: 12, below: 4 });
  }
});

for (const [width, letterSpacing] of [
  [1101, '0'],
  [1101, '0.03em'],
  [1172, '0'],
  [1173, '0'],
  [1280, '0'],
  [1300, '0'],
  [1440, '0'],
  [1919, '0'],
] as const) {
  test(`the basis toast covers no other part at ${width}, letter spacing ${letterSpacing}`, async ({
    page,
  }) => {
    // Reduced motion: the toast appears in place without the slide-in.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 720 });
    await page.goto('/');
    await ready(page);
    await setLetterSpacing(page, letterSpacing);
    await visitPanelSets(page, async (panels) => {
      for (const [name, text] of [
        ['민심 급지', '민심 급지를 보고 있어요회색은 모으는 중이에요'],
        ['초기 급지', '초기 급지를 보고 있어요'],
      ] as const) {
        const at = `${width} ${panels} ${name}`;
        await page.getByRole('radio', { name }).click();
        await expect(page.locator(parts.toast)).toHaveText(text);
        const found = await boxes(page);
        const { toast, basis, search, vote } = found;
        expectNoOverlap(found, at);
        expect(toast!.y - basis!.y - basis!.height, at).toBe(12);
        // Search and detail share the left limit: 8 right of the detail.
        expect(toast!.x, at).toBeGreaterThanOrEqual(search!.x);
        const right = toast!.x + toast!.width;
        expect(right, at).toBeLessThanOrEqual(vote!.x - 8);
        // The ends keep 12 (16 after the text in the row) unless it fills the room.
        const ends = await page.locator(parts.toast).evaluate((node) => {
          const box = node.getBoundingClientRect();
          return [
            node.firstElementChild!.getBoundingClientRect().left - box.left,
            box.right - node.lastElementChild!.getBoundingClientRect().right,
          ].map(Math.round);
        });
        const dropped = basis!.y > search!.y;
        if (toast!.width < vote!.x - 8 - search!.x - 1)
          expect(ends, at).toEqual([12, dropped ? 12 : 16]);
        // It leaves the switch's center only as far as those limits ask.
        const centered = basis!.x + basis!.width / 2 - toast!.width / 2;
        const limited = Math.max(
          search!.x,
          Math.min(centered, vote!.x - 8 - toast!.width),
        );
        expect(Math.abs(toast!.x - limited), at).toBeLessThanOrEqual(1);
      }
    });
  });
}

test('the basis toast is centered again outside the narrow widths', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 1080 });
  await page.goto('/');
  await ready(page);
  await openZone(page);
  await openRanking(page);
  const vote = page.getByRole('radio', { name: '민심 급지' });
  const initial = page.getByRole('radio', { name: '초기 급지' });
  /** How far the toast's center is from the switch's. */
  const offset = async () => {
    const { toast, basis } = await boxes(page);
    return toast && basis
      ? Math.abs(toast.x + toast.width / 2 - basis.x - basis.width / 2)
      : null;
  };
  await vote.click();
  await expect.poll(offset).toBeGreaterThan(8);
  for (const width of [1920, 1100]) {
    await page.setViewportSize({ width, height: 1080 });
    await initial.click();
    await vote.click();
    await expect.poll(offset, `${width}`).toBeLessThanOrEqual(1);
  }
});

test('the timeline intro picture is not cropped by the narrow panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const picture = page.locator('.shell-timeline-intro > img');
  // The space is held before the picture arrives, so visible is not loaded.
  await expect
    .poll(() => picture.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
  const ratios = await picture.evaluate((node: HTMLImageElement) => [
    node.naturalWidth / node.naturalHeight,
    node.clientWidth / node.clientHeight,
  ]);
  expect(Math.abs(ratios[0]! - ratios[1]!)).toBeLessThan(0.05);
});

test('a late timeline intro picture does not push the list down', async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  // The list shows from five entries on.
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({
      json: { items: Array.from({ length: 5 }, () => timelineRecord.items[0]) },
    }),
  );
  await page.route('**/worldcup-intro.png', async (route) => {
    await held;
    await route.continue();
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const list = page.getByLabel('타임라인 목록');
  const top = async () => (await list.boundingBox())!.y;
  const picture = page.locator('.shell-timeline-intro > img');
  const loadedWidth = () =>
    picture.evaluate((node: HTMLImageElement) => node.naturalWidth);
  await expect(list).toBeVisible();
  expect(await loadedWidth()).toBe(0);
  const before = await top();
  release();
  await expect.poll(loadedWidth).toBeGreaterThan(0);
  expect(await top()).toBe(before);
});
