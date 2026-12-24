import { expect, test, type Page } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';

/** Figma 1209:8504. Desktop widths 1101–1623; below and above are unchanged. */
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
  await expect(page.locator(parts.chip)).toContainText('5 / 6곳');
  await page.evaluate(() => document.fonts.ready);
};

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
      search: { x: 708, y: 16, width: 193, height: 44 },
      basis: { x: 909, y: 16, height: 44 },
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
    const { chip } = await boxes(page);
    expect(chip).toMatchObject({ y: 16, height: 44 });
    expect(chip!.x + chip!.width).toBe(width - 16);
    expect(chip!.width).toBeLessThanOrEqual(184);
    await expect(page.locator('.map-vote-bubble')).toBeHidden();
    await expect(page.locator(parts.vote)).toHaveAccessibleDescription(
      '내 한 표로 민심 급지를 바꿀 수 있어요. 투표해 볼까요?',
    );
    await expect(
      page.getByRole('combobox', { name: '지역 검색' }),
    ).toHaveAttribute(
      'placeholder',
      width === 1280 ? '권역, 단지 검색' : '권역, 구, 단지 검색',
    );
  });
}

test('the chip and the switch keep their rule whatever panels are open', async ({
  page,
}) => {
  for (const [width, height] of [
    [1623, 900],
    [1440, 900],
    [1280, 720],
    [1247, 720],
    [1246, 720],
    [1101, 720],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    const check = async (label: string, dropped = false) => {
      const at = `${width} ${label}`;
      await expect
        .poll(async () => {
          const { search, basis, chip } = await boxes(page);
          if (!search || !basis || !chip) return null;
          return {
            chip: [chip.x + chip.width, chip.y],
            basis: dropped
              ? [basis.x - search.x, basis.y]
              : [basis.x - search.x - search.width, basis.y],
          };
        }, at)
        .toEqual({
          chip: [width - 16, 16],
          basis: dropped ? [0, 68] : [8, 16],
        });
      expectNoOverlap(await boxes(page), at);
    };
    await check('no panel');
    await openZone(page);
    await check('detail');
    await openRanking(page);
    await check('ranking + detail', width <= 1246);
    await page.getByRole('button', { name: '권역 상세 닫기' }).click();
    await check('ranking');
  }
});

test('the popover opens 8 below the chip and pushes the vote button', async ({
  page,
}) => {
  for (const [width, height, panel] of [
    [1440, 900, 440],
    [1280, 800, 440],
    [1101, 800, 211],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await openZone(page);
    await openRanking(page);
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

test('a chip wider than the design keeps its right edge, open or closed', async ({
  page,
}) => {
  await page.route('**/api/v1/map/status', (route) =>
    route.fulfill({
      json: {
        ...mapStatusFixture,
        zoneCount: 282,
        initialTierZoneCount: 282,
        missingInitialTierZoneCount: 0,
        collectingZoneCount: 282 - mapStatusFixture.voteBasedZoneCount,
        initialGradeCounts: [30, 60, 90, 60, 42].map((count, index) => ({
          grade: index + 1,
          count,
        })),
      },
    }),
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
    [1101, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator(parts.chip)).toContainText('282 / 282곳');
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
  await page.setViewportSize({ width: 1624, height: 900 });
  await page.goto('/');
  await ready(page);
  await openZone(page);
  await openRanking(page);
  const layout = async () => {
    const { panel, detail, search, chip } = await boxes(page);
    return [panel?.width, detail?.width, search?.width, chip?.width === 256];
  };
  await expect.poll(layout).toEqual([390, 360, 340, true]);
  await page.locator('.map-status-trigger').click();
  for (const [width, expected] of [
    [1623, [340, 320, 300, false]],
    [1440, [340, 320, 300, false]],
    [1439, [320, 300, 300, false]],
    [1246, [320, 300, 300, false]],
    [1101, [320, 300, 181, false]],
    [1624, [390, 360, 340, true]],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(layout, `${width}`).toEqual(expected);
    await expect(page.locator(parts.popover)).toBeVisible();
    const { chip } = await boxes(page);
    expect([chip!.x + chip!.width, chip!.y], `${width}`).toEqual([
      width - 16,
      16,
    ]);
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
  expect((await results.boundingBox())!.width).toBe(300);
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

test('the basis toast stays clear of the detail under a dropped switch', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1101, height: 720 });
  await page.goto('/');
  await ready(page);
  await openZone(page);
  await openRanking(page);
  await expect.poll(async () => (await boxes(page)).basis?.y).toBe(68);
  await page.getByRole('radio', { name: '민심 급지' }).click();
  const toast = page.locator('.map-basis-toast');
  await expect(toast).toBeVisible();
  const box = (await toast.boundingBox())!;
  const { detail, vote } = await boxes(page);
  expect(box.x).toBeGreaterThanOrEqual(detail!.x + detail!.width + 8);
  expect(box.x + box.width).toBeLessThanOrEqual(vote!.x);
});

test('the timeline intro picture is not cropped by the narrow panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const picture = page.locator('.shell-timeline-intro > img');
  await expect(picture).toBeVisible();
  const ratios = await picture.evaluate((node: HTMLImageElement) => [
    node.naturalWidth / node.naturalHeight,
    node.clientWidth / node.clientHeight,
  ]);
  expect(Math.abs(ratios[0]! - ratios[1]!)).toBeLessThan(0.05);
});
