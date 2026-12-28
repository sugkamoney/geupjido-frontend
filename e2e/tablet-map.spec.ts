import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  searchRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { responseBody } from '../src/features/ranking/api/test-data';
import { report, routes } from './helpers/live-map';
import {
  boxes,
  expectNoOverlap,
  mapRoutes,
  openRanking,
  openZone,
  parts,
  ready,
  setLetterSpacing,
  textWidths,
} from './helpers/map-layout';

/** Figma 1445:31088. The project is 1024×768 with a touch screen. */
const LANDSCAPE = { width: 1024, height: 768 };
const PORTRAIT = { width: 768, height: 1024 };

const menu = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const detail = (page: Page) => page.locator(parts.detail);
const closeZone = (page: Page) =>
  page.getByRole('button', { name: '권역 상세 닫기' });
const handle = (page: Page) => page.locator('.shell-panel-handle');
const rankedRow = (page: Page, index: number) =>
  page.getByRole('button', { name: new RegExp(`랭킹 권역 ${index}(?!\\d)`) });
const PANELS = {
  월드컵: '#shell-timeline',
  랭킹: '#shell-ranking',
  리포트: '#shell-report',
  '내 기록': '#shell-record',
} as const;

/** The real map with a ranking of 30 zones. */
async function openLists(page: Page) {
  await routes(page);
  await page.route('**/api/v1/rankings/zones*', (route) => {
    const tab = new URL(route.request().url()).searchParams.get('tab')!;
    return route.fulfill({
      json: {
        ...responseBody(),
        tab,
        gradeCounts: [1, 2, 3, 4, 5].map((grade) => ({ grade, count: 30 })),
        zones: Array.from({ length: 30 }, (_, index) => ({
          zoneId: index ? `${zoneRecord.id}-${index}` : zoneRecord.id,
          name: `랭킹 권역 ${index}`,
          cityName: '예시구',
          regionName: '서울특별시',
          rankingBasis: 'VOTE',
          rank: index + 1,
          rankTotal: 30,
          tier: Number(tab.at(-1)) + 0.4,
          previousTier: null,
          tierDelta: null,
          movement: 'NONE',
          validVoteCount: 51,
          participantCount: 11,
          crossZoneVoteCount: 21,
        })),
      },
    });
  });
  // Every ranked zone has a detail of its own.
  await page.route('**/api/v1/map/zones/*', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!;
    const { detailRecord } =
      await import('../src/features/map-exploration/api/test-data');
    await route.fulfill({
      json: { ...detailRecord, zone: { ...zoneRecord, id } },
    });
  });
}

for (const width of [1101, 1279])
  test(`${width}px has the shell of a tablet and still the worldcup window and my record`, async ({
    page,
  }) => {
    await routes(page);
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() =>
      localStorage.setItem('geupjido.worldcup.intro.v2', '1'),
    );
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-layout', 'tablet');
    await menu(page, '월드컵').click();
    await page.getByRole('button', { name: '월드컵 시작' }).click();
    const frame = page.locator('.wcw');
    await expect(page.locator('.wcw-card')).toHaveCount(2);
    const box = (await frame.boundingBox())!;
    expect([box.width, box.height]).toEqual([1048, 640]);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();

    await menu(page, '내 기록').click();
    const record = page.locator(PANELS['내 기록']);
    expect((await record.boundingBox())!.width).toBe(320);
    await record.getByRole('button', { name: /결과/ }).first().click();
    await expect(page.locator('.wcr-card')).toBeVisible();
    await page.keyboard.press('Escape');
    await record.getByRole('button', { name: /내 선택 지도/ }).click();
    await expect(page.locator('#worldcup-title')).toHaveText('내 선택 지도');
    expect((await frame.boundingBox())!.width).toBe(1048);
  });

test('every panel is 320 wide and gives its place to a zone', async ({
  page,
}) => {
  await openLists(page);
  // My record has a menu from 1101px until its tablet windows (PR 7).
  await page.setViewportSize({ width: 1101, height: 768 });
  await page.goto('/');
  for (const [name, selector] of Object.entries(PANELS)) {
    await menu(page, name).click();
    const panel = page.locator(selector);
    await expect(panel).toBeVisible();
    expect(await panel.boundingBox()).toEqual({
      x: 64,
      y: 0,
      width: 320,
      height: 768,
    });
    expect(
      await panel.evaluate((node) => node.scrollWidth - node.clientWidth),
      name,
    ).toBe(0);
  }
  await openZone(page);
  await expect(page.locator(PANELS['내 기록'])).toBeHidden();
  expect(await detail(page).boundingBox()).toEqual({
    x: 80,
    y: 16,
    width: 320,
    height: 736,
  });
});

for (const [name, size] of [
  ['landscape', LANDSCAPE],
  ['portrait', PORTRAIT],
] as const)
  test(`a zone of the ranking takes its place and gives it back, ${name}`, async ({
    page,
  }) => {
    await openLists(page);
    await page.setViewportSize(size);
    // Records every frame in which both panels can be seen.
    await page.addInitScript(() => {
      const seen = ((window as unknown as { both: number[] }).both = []);
      const look = () => {
        const [list, zone] = ['.shell-left-panel', '.shell-detail'].map(
          (selector) =>
            document
              .querySelector(selector)
              ?.checkVisibility({ visibilityProperty: true }),
        );
        if (list && zone) (seen as number[]).push(performance.now());
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto('/');
    await menu(page, '랭킹').tap();
    await page.getByRole('button', { name: /^2급지/ }).tap();
    const list = page.locator('.ranking-scroll');
    const row = rankedRow(page, 20);
    await row.scrollIntoViewIfNeeded();
    const place = await list.evaluate((node) => node.scrollTop);
    expect(place).toBeGreaterThan(0);
    await row.tap();

    await expect(detail(page)).toBeVisible();
    await expect(page.locator(PANELS['랭킹'])).toBeHidden();
    expect(await detail(page).boundingBox()).toEqual({
      x: 80,
      y: 16,
      width: 320,
      height: size.height - 32,
    });
    await expect(closeZone(page)).toBeFocused();
    await expect(handle(page)).toHaveCount(0);
    // A zone of a list shows the votes, whatever the map shows.
    await expect(detail(page)).toContainText('민심 급지');
    await expect(page.getByText(/^초기 급지는 표가 모이기 전/)).toHaveCount(0);

    await closeZone(page).tap();
    await expect(page.locator(PANELS['랭킹'])).toBeVisible();
    await expect(row).toBeFocused();
    expect(await list.evaluate((node) => node.scrollTop)).toBe(place);
    await expect(page.getByRole('button', { name: /^2급지/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      await page.evaluate(() => (window as unknown as { both: number[] }).both),
    ).toEqual([]);
  });

test('a zone of the report returns to its place in the report', async ({
  page,
}) => {
  await openLists(page);
  await page.goto('/');
  await menu(page, '리포트').tap();
  const body = page.locator('.weekly-report__body');
  const row = page
    .getByRole('region', { name: '많이 올라간 권역' })
    .getByRole('button', { name: new RegExp(report.risenZones[0]!.zoneName) });
  await row.scrollIntoViewIfNeeded();
  const place = await body.evaluate((node) => node.scrollTop);
  await row.tap();
  await expect(detail(page)).toBeVisible();
  await expect(page.locator(PANELS['리포트'])).toBeHidden();
  await closeZone(page).tap();
  await expect(row).toBeFocused();
  expect(await body.evaluate((node) => node.scrollTop)).toBe(place);
});

test('the menus take a zone away, but the map keeps it on its own basis', async ({
  page,
}) => {
  await openLists(page);
  await page.goto('/');
  await menu(page, '랭킹').tap();
  await rankedRow(page, 0).tap();
  await expect(detail(page)).toBeVisible();
  await menu(page, '랭킹').tap();
  await expect(detail(page)).toHaveCount(0);
  await expect(rankedRow(page, 0)).toBeFocused();

  await rankedRow(page, 0).tap();
  await menu(page, '리포트').tap();
  await expect(detail(page)).toHaveCount(0);
  await expect(page.locator(PANELS['랭킹'])).toHaveCount(0);
  await expect(page.locator(PANELS['리포트'])).toBeFocused();

  await menu(page, '랭킹').tap();
  await rankedRow(page, 0).tap();
  await expect(detail(page)).toContainText('민심 급지');
  await menu(page, '지도').tap();
  await expect(page.locator(PANELS['랭킹'])).toHaveCount(0);
  await expect(detail(page)).toBeVisible();
  await expect(page.getByText(/^초기 급지는 표가 모이기 전/)).toBeVisible();
});

/** Where the design has the row of the search in each state. */
const ROW = [
  [
    'landscape',
    LANDSCAPE,
    {
      none: { search: [80, 16, 260], basis: [null, 16], chip: 16 },
      ranking: { search: [400, 16, 260], basis: [668, 16], chip: 16 },
      detail: { search: [408, 16, 260], basis: [676, 16], chip: 16 },
    },
  ],
  [
    'portrait',
    PORTRAIT,
    {
      none: { search: [80, 16, 260], basis: [348, 16], chip: 16 },
      ranking: { search: [400, 16, 352], basis: [400, 68], chip: 68 },
      detail: { search: [408, 16, 344], basis: [408, 68], chip: 68 },
    },
  ],
] as const;
type State = 'none' | 'ranking' | 'detail';
async function visitStates(page: Page, check: (state: State) => Promise<void>) {
  await check('none');
  await openRanking(page);
  await check('ranking');
  await openZone(page);
  await check('detail');
}

for (const [name, size, states] of ROW)
  test(`the search, the switch and the chip stand as designed, ${name}`, async ({
    page,
  }) => {
    await mapRoutes(page);
    await page.setViewportSize(size);
    await page.goto('/');
    await ready(page);
    await visitStates(page, async (state) => {
      const { search, basis, chip } = states[state];
      await expect
        .poll(async () => {
          const found = await boxes(page);
          return (
            found.search &&
            found.basis &&
            found.chip &&
            found.vote && {
              search: [found.search.x, found.search.y, found.search.width],
              basis: [basis[0] && found.basis.x, found.basis.y],
              chip: [found.chip.x + found.chip.width, found.chip.y],
              vote: found.vote,
            }
          );
        }, state)
        .toEqual({
          search,
          basis,
          chip: [size.width - 16, chip],
          vote: { x: size.width - 96, y: chip + 56, width: 80, height: 80 },
        });
      const found = await boxes(page);
      expectNoOverlap(found, `${name} ${state}`);
      expect(found.controls).toEqual({
        x: size.width - 56,
        y: size.height - 250,
        width: 40,
        height: 234,
      });
      await expect(page.locator('.map-vote-bubble')).toBeHidden();
      await expect(
        page.getByRole('combobox', { name: '지역 검색' }),
      ).toHaveAttribute('placeholder', '권역, 구, 단지 검색');
    });
  });

for (const [width, height] of [
  [768, 1024],
  [1023, 1366],
  [1024, 640],
  [1279, 800],
] as const)
  for (const letterSpacing of ['0', '0.05em'])
    test(`nothing on the map overlaps at ${width}x${height}, letter spacing ${letterSpacing}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await mapRoutes(page);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await ready(page);
      await setLetterSpacing(page, letterSpacing);
      await visitStates(page, async (state) => {
        const at = `${width} ${state}`;
        const two = width < 1024 && state !== 'none';
        // The parts settle after the widths of the text are measured.
        await expect
          .poll(async () => {
            const { search, basis, chip } = await boxes(page);
            if (!search || !basis || !chip) return null;
            return {
              chip: [chip.x + chip.width, chip.y],
              basis: two
                ? [basis.x - search.x, basis.y]
                : [basis.x - search.x - search.width >= 8, basis.y],
              search: two ? search.x + search.width : search.width >= 200,
            };
          }, at)
          .toEqual({
            chip: [width - 16, two ? 68 : 16],
            basis: two ? [0, 68] : [true, 16],
            search: two ? width - 16 : true,
          });
        // The toast of the state before may still be there.
        const settled = async () => {
          const found = await boxes(page);
          delete found.toast;
          return found;
        };
        const found = await settled();
        expectNoOverlap(found, at);
        expect(found.vote!.y - found.chip!.y - found.chip!.height, at).toBe(12);

        // The popover opens 8 under the chip and stays clear of the panel.
        await page.locator('.map-status-trigger').click();
        await expect(page.locator(parts.popover)).toBeVisible();
        const open = await settled();
        expect(open.popover!.y, at).toBe(two ? 120 : 68);
        expect(open.popover!.x + open.popover!.width, at).toBe(width - 16);
        expect(open.chip, at).toEqual(found.chip);
        expectNoOverlap(open, `${at} popover`);
        await page.keyboard.press('Escape');

        // The toast is whole: 12 under the switch, between the panel and the
        // edge. In two rows it lies over the vote button for its 2.4 seconds.
        for (const basis of ['민심 급지', '초기 급지']) {
          await page.getByRole('radio', { name: basis }).click();
          const toast = page.locator(parts.toast);
          await expect(toast).toContainText(`${basis}를 보고 있어요`);
          const { toast: box, ...rest } = await boxes(page);
          expect(box!.y - rest.basis!.y - rest.basis!.height, at).toBe(12);
          expect(box!.x, at).toBeGreaterThanOrEqual(rest.search!.x);
          expect(box!.x + box!.width, at).toBeLessThanOrEqual(width - 16);
          if (two) delete rest.vote;
          expectNoOverlap({ toast: box, ...rest }, `${at} toast`);
        }
      });
    });

test('the toast lies over the vote button and lets it be pressed', async ({
  page,
}) => {
  await mapRoutes(page);
  await page.setViewportSize(PORTRAIT);
  await page.goto('/');
  await ready(page);
  await openRanking(page);
  await page.getByRole('radio', { name: '민심 급지' }).tap();
  const { toast, vote } = await boxes(page);
  expect(toast!.x + toast!.width).toBeGreaterThan(vote!.x);
  const top = await page.evaluate(
    ([x, y]) => {
      const region = document.querySelector<HTMLElement>(
        '.map-basis-toast-region',
      )!;
      const under = document.elementFromPoint(x!, y!);
      region.style.pointerEvents = 'auto';
      const over = document.elementFromPoint(x!, y!);
      region.style.pointerEvents = '';
      return [
        !!over?.closest('.map-basis-toast-region'),
        !!under?.closest('.map-vote-button'),
      ];
    },
    [toast!.x + toast!.width - 12, toast!.y + toast!.height / 2],
  );
  expect(top).toEqual([true, true]);
});

test('an error text widens the chip without moving its edge', async ({
  page,
}) => {
  await mapRoutes(page);
  await page.route('**/api/v1/map/status', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.locator('.map-status-trigger')).toHaveText(
      '불러오지 못했어요',
    );
    await page.evaluate(() => document.fonts.ready);
    await visitStates(page, async (state) => {
      const at = `${size.width} ${state}`;
      await expect
        .poll(async () => {
          const { chip } = await boxes(page);
          return chip && chip.x + chip.width;
        }, at)
        .toBe(size.width - 16);
      expect((await textWidths(page)).chipExtra).toBeGreaterThan(0);
      expectNoOverlap(await boxes(page), at);
    });
  }
});

test('search results open over the second row, which stays', async ({
  page,
}) => {
  await mapRoutes(page);
  await page.setViewportSize(PORTRAIT);
  await page.goto('/');
  await ready(page);
  await openRanking(page);
  await expect.poll(async () => (await boxes(page)).chip?.y).toBe(68);
  const before = await boxes(page);
  await page.getByRole('combobox', { name: '지역 검색' }).fill('없는 곳');
  const results = page.locator('.shell-search-results');
  await expect(results).toBeVisible();
  const box = (await results.boundingBox())!;
  expect([box.x, box.y, box.width]).toEqual([400, 68, 352]);
  expect(await boxes(page)).toEqual(before);
  expect(
    await page.evaluate(
      ([x, y]) =>
        !!document.elementFromPoint(x!, y!)?.closest('.shell-search-results'),
      [before.basis!.x + 20, before.basis!.y + 20],
    ),
  ).toBe(true);
});

test('a zone found by touch leaves the keyboard down when it closes', async ({
  page,
}) => {
  await openLists(page);
  await page.route('**/api/v1/map/search?*', (route) =>
    route.fulfill({ json: searchRecord }),
  );
  await page.goto('/');
  await ready(page);
  const field = page.getByRole('combobox', { name: '지역 검색' });
  for (const under of ['지도', '랭킹']) {
    await menu(page, under).tap();
    await field.fill('예시');
    await page.getByRole('listbox').getByRole('option').first().tap();
    await expect(closeZone(page)).toBeFocused();
    await closeZone(page).tap();
    await expect(detail(page)).toHaveCount(0);
    await expect(menu(page, under)).toBeFocused();
  }
});

/** Texts and boxes that reach out of the panel or are cut by an own edge. */
const cut = (panel: Locator) =>
  panel.evaluate((root) => {
    const edge = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll<HTMLElement>('*'))
      .filter((node) => {
        const box = node.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1) return false;
        const style = getComputedStyle(node);
        return (
          box.left < edge.left - 0.5 ||
          box.right > edge.right + 0.5 ||
          (style.overflowX !== 'visible' &&
            style.textOverflow !== 'ellipsis' &&
            node.scrollWidth > node.clientWidth + 1)
        );
      })
      .map((node) => node.className || node.tagName);
  });
test('no row or grid of a panel is cut at the narrowest width', async ({
  page,
}) => {
  await openLists(page);
  await page.setViewportSize(PORTRAIT);
  await page.goto('/');
  for (const name of ['월드컵', '랭킹', '리포트'] as const) {
    await menu(page, name).tap();
    const panel = page.locator(PANELS[name]);
    await expect(panel).toBeVisible();
    if (name === '랭킹') await expect(rankedRow(page, 0)).toBeVisible();
    if (name === '리포트')
      await expect(panel.getByText(report.summary)).toBeVisible();
    expect(await cut(panel), name).toEqual([]);
  }
  await page
    .getByRole('region', { name: '많이 올라간 권역' })
    .getByRole('button')
    .first()
    .tap();
  await expect(detail(page)).toBeVisible();
  expect(await cut(detail(page))).toEqual([]);
});

test('the ranking has the filters of the design, with room for a finger', async ({
  page,
}) => {
  await openLists(page);
  await page.goto('/');
  await menu(page, '랭킹').tap();
  await expect(rankedRow(page, 0)).toBeVisible();
  const box = async (target: Locator) => {
    const { x, y, width, height } = (await target.boundingBox())!;
    return [x, y, width, height].map(Math.round);
  };
  // Figma 1249:15413: the filters 222 from the top and 32 high, the rows 12
  // under them.
  const sorts = page.locator('.ranking-sort');
  expect((await box(sorts.first())).slice(0, 2)).toEqual([84, 222]);
  expect((await box(sorts.first()))[3]).toBe(32);
  expect((await box(page.locator('.ranking-region')))[3]).toBe(32);
  expect((await box(rankedRow(page, 0)))[1]).toBe(266);
  const gaps = await sorts.evaluateAll((nodes) => {
    const [a, b] = nodes.map((node) => node.getBoundingClientRect());
    return [Math.round(b!.x - a!.right), b!.y - a!.y];
  });
  expect(gaps).toEqual([3, 0]);
  // 44 to press.
  const [x, y, width, height] = await box(sorts.nth(1));
  for (const at of [y! - 5, y! + height! + 5])
    expect(
      await page.evaluate(
        ([left, top]) =>
          document.elementFromPoint(left!, top!)?.closest('.ranking-sort')
            ?.textContent,
        [x! + width! / 2, at],
      ),
    ).toBe('많이 오른 곳');
});

test('turning the tablet keeps the zone, its list and the place in it', async ({
  page,
}) => {
  await openLists(page);
  await page.goto('/');
  await menu(page, '랭킹').tap();
  await rankedRow(page, 20).scrollIntoViewIfNeeded();
  await rankedRow(page, 20).tap();
  await expect(detail(page)).toBeVisible();
  await page.setViewportSize(PORTRAIT);
  await expect(detail(page)).toBeVisible();
  await expect.poll(async () => (await boxes(page)).search?.width).toBe(344);
  await page.setViewportSize(LANDSCAPE);
  await closeZone(page).tap();
  await expect(rankedRow(page, 20)).toBeFocused();
  await expect(rankedRow(page, 20)).toBeInViewport();
});
