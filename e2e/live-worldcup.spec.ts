import { expect, test, type Page } from '@playwright/test';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
  searchRecord,
} from '../src/features/map-exploration/api/test-data';
import {
  gameRecord,
  historyRecord,
  progressRecord,
  timelineRecord,
  zoneSelectionRecord,
} from '../src/features/worldcup/api/test-data';
import outlineFile from '../src/features/worldcup/selection-map/zone-outlines.json' with { type: 'json' };
import { passIntroduction, worldcupUi } from './helpers/worldcup-ui';

/** The window does not open for a zone with a single complex. */
const pairDetail = {
  ...detailRecord,
  zone: { ...zoneRecord, complexCount: 2 },
  complexes: ['complex-a', 'complex-b'].map((id) => ({
    ...detailRecord.complexes[0]!,
    id,
  })),
};
async function mapRoutes(page: Page, detail: unknown = detailRecord) {
  await page.route('**/api/v1/map/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/cities')
        ? [cityRecord]
        : path.endsWith('/zones')
          ? [zoneRecord]
          : path.endsWith('/complexes')
            ? [pinRecord]
            : path.endsWith('/search')
              ? searchRecord
              : detail,
    });
  });
}
async function open(page: Page, isMobile: boolean) {
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  if (!isMobile)
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
  await passIntroduction(page);
}

test('live general game resumes, votes, skips, refreshes read models and survives page reload', async ({
  page,
  isMobile,
}) => {
  await mapRoutes(page);
  let game = gameRecord(),
    writes = 0,
    progressReads = 0,
    timelineReads = 0;
  const methods: string[] = [];
  await page.route('**/api/v1/worldcup/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    methods.push(`${request.method()} ${path}`);
    if (path.endsWith('/progress')) {
      progressReads++;
      return route.fulfill({
        json: {
          ...progressRecord,
          completedRounds: game.selections.length + game.skips.length,
          remainingRounds: 60 - game.selections.length - game.skips.length,
          roundsUntilNextMilestone:
            30 - game.selections.length - game.skips.length,
        },
      });
    }
    if (path.endsWith('/timeline')) {
      timelineReads++;
      return route.fulfill({
        json: {
          items: Array.from({ length: 5 }, () => timelineRecord.items[0]),
        },
      });
    }
    if (request.method() === 'PUT') {
      writes++;
      const n = Number(path.split('/').at(-2));
      if (path.endsWith('/vote')) {
        expect(request.postDataJSON()).toEqual({
          selectedComplexId: `left-${n}`,
        });
        game = {
          ...game,
          selections: [
            ...game.selections,
            {
              roundNumber: n,
              selectedComplexId: `left-${n}`,
              selectedAt: '2026-11-20T01:00:00Z',
            },
          ],
        };
      } else {
        expect(request.postData()).toBeNull();
        game = {
          ...game,
          skips: [
            ...game.skips,
            { roundNumber: n, skippedAt: '2026-11-20T01:00:00Z' },
          ],
        };
      }
      game.nextRoundNumber = n + 1;
      game.roundResult = {
        roundNumber: n,
        available: true,
        leftPercent: 53,
        rightPercent: 47,
      };
    }
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        json: game,
      });
    if (!methods.some((m) => m.startsWith('POST')))
      return route.fulfill({ status: 404, json: { code: 'GAME_NOT_FOUND' } });
    return route.fulfill({ json: game });
  });
  await page.goto('/');
  await open(page, isMobile);
  const dialog = page.getByRole('dialog');
  const ui = worldcupUi(page, isMobile);
  await expect(ui.cards).toHaveCount(2);
  if (isMobile) {
    await expect(
      dialog.getByText('대표 거래 15.00억', { exact: true }),
    ).toHaveCount(2);
    await expect(
      dialog.getByText('계약일 2026-10-01', { exact: true }),
    ).toHaveCount(2);
  } else
    await expect(dialog.locator('.wcw-price')).toHaveText([
      '최근 거래15.0억',
      '최근 거래15.0억',
    ]);
  await page.screenshot({
    path: test.info().outputPath('live-worldcup.png'),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('gjd_uid');
  await ui.pick('왼쪽단지').click();
  await expect(dialog.getByText('53%', { exact: true })).toBeVisible();
  await expect(ui.picks(1)).toBeVisible();
  await expect(ui.today(1)).toBeVisible();
  await expect(ui.skip).toBeEnabled();
  await ui.skip.click();
  await expect(ui.today(2)).toBeVisible();
  await expect(ui.picks(1, 2)).toBeVisible();
  await dialog.getByRole('button', { name: '월드컵 닫기' }).click();
  await page.reload();
  await open(page, isMobile);
  await expect(ui.pick('왼쪽단지')).toBeEnabled();
  await ui.pick('왼쪽단지').click();
  await expect(ui.today(3)).toBeVisible();
  expect(writes).toBe(3);
  expect(methods.filter((m) => m.startsWith('POST'))).toHaveLength(1);
  // The window counts on from one read a visit.
  if (isMobile) expect(progressReads).toBeGreaterThan(2);
  else expect(progressReads).toBe(2);
  expect(timelineReads).toBeGreaterThan(2);
});

test('zone comparison offers server alternatives and uses a separate vote route', async ({
  page,
  isMobile,
}) => {
  await mapRoutes(page, isMobile ? detailRecord : pairDetail);
  let scope = 'zone-a';
  const writes: string[] = [];
  await page.route('**/api/v1/worldcup/**', (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    if (path.endsWith('/alternatives'))
      return route.fulfill({
        json: [
          { ...zoneSelectionRecord, zoneId: 'zone-b', zoneName: '대안권역' },
        ],
      });
    if (path.endsWith('/zones'))
      return route.fulfill({
        json: [
          { ...zoneSelectionRecord, canStart: false, activeComplexCount: 4 },
          { ...zoneSelectionRecord, zoneId: 'zone-b', zoneName: '대안권역' },
        ],
      });
    if (request.method() === 'GET')
      return route.fulfill({ status: 404, json: { code: 'GAME_NOT_FOUND' } });
    if (request.method() === 'POST') {
      scope = 'zone-b';
      return route.fulfill({ status: 201, json: gameRecord(0, scope) });
    }
    writes.push(path);
    const result = gameRecord(1, scope);
    result.roundResult = {
      roundNumber: 1,
      available: false,
      leftPercent: null,
      rightPercent: null,
    };
    return route.fulfill({ json: result });
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('예시');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
  await passIntroduction(page);
  await expect(
    page.getByText('이 권역은 비교할 단지가 아직 부족해요.'),
  ).toBeVisible();
  await page.getByRole('button', { name: '예시구 대안권역 비교하기' }).click();
  const ui = worldcupUi(page, isMobile);
  await ui.pick('왼쪽단지').click();
  await expect(ui.picks(1)).toBeVisible();
  expect(writes).toEqual([
    '/api/v1/worldcup/zones/zone-b/games/current/rounds/1/vote',
  ]);
  // A zone comparison never counts toward the general rounds.
  if (isMobile) await expect(ui.today(0)).toBeVisible();
  else {
    await expect(page.getByText(/하루 60판에서 빠져요/)).toBeVisible();
    await expect(page.getByText(/판 결과까지/)).toHaveCount(0);
  }
});

test('a zone with a single complex only says so on desktop', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '1100px 이하는 창을 열어 대체 권역을 안내함');
  await mapRoutes(page);
  const requests: string[] = [];
  await page.route('**/api/v1/worldcup/**', (route) => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: { items: [] } });
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('예시');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
  const notice = page.getByText('아직 이 권역에는 비교할 단지가 한 곳뿐이에요');
  await expect(notice).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  expect(requests.filter((path) => !path.endsWith('/timeline'))).toEqual([]);
});

test('the tenth round continues into a new set and the daily cap has a clear ending', async ({
  page,
  isMobile,
}) => {
  await mapRoutes(page);
  let game = gameRecord(9),
    starts = 0;
  const sentRounds: number[] = [];
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    if (method === 'POST') {
      starts++;
      if (starts === 1) {
        game = gameRecord();
        game.matchups = game.matchups.map((r) => ({
          ...r,
          left: { ...r.left, name: '다음세트단지' },
        }));
      } else
        return route.fulfill({
          status: 429,
          json: { code: 'DAILY_GAME_LIMIT_REACHED' },
        });
    }
    if (method === 'PUT') {
      const name = game.matchups[0]!.left.name;
      const n = Number(path.split('/').at(-2));
      sentRounds.push(n);
      game = gameRecord(n);
      game.matchups = game.matchups.map((r) => ({
        ...r,
        left: { ...r.left, name },
      }));
      game.roundResult = {
        roundNumber: Number(path.split('/').at(-2)),
        available: false,
        leftPercent: null,
        rightPercent: null,
      };
    }
    return route.fulfill({ json: game });
  });
  await page.goto('/');
  await open(page, isMobile);
  const ui = worldcupUi(page, isMobile);
  await ui.pick('왼쪽단지').click();
  await expect(ui.pick('다음세트단지')).toBeEnabled();
  for (let n = 1; n <= 10; n++) {
    await expect(ui.pick('다음세트단지')).toBeEnabled();
    await ui.pick('다음세트단지').click();
  }
  await expect(
    page.getByText('오늘 일반 월드컵을 모두 마쳤어요.', { exact: false }),
  ).toBeVisible();
  expect(starts).toBe(2);
  expect(sentRounds).toEqual([10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  await expect(ui.skip).toHaveCount(0);
});

test('timeline read failure never falls back to sample activity', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '모바일 타임라인 패널은 제공하지 않음');
  await mapRoutes(page);
  await page.route('**/api/v1/worldcup/**', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await expect(
    page.getByText('타임라인을 불러오지 못했어요.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('검토용 예시', { exact: false })).toHaveCount(0);
});

test('conflicts resync without a new pick and a lost vote response is recovered without repeating PUT', async ({
  page,
  isMobile,
}) => {
  await mapRoutes(page);
  let game = gameRecord(),
    writes = 0;
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    if (route.request().method() === 'PUT') {
      writes++;
      if (writes === 1) {
        game = gameRecord(1);
        return route.fulfill({
          status: 409,
          json: { code: 'VOTE_ALREADY_RECORDED' },
        });
      }
      game = gameRecord(2);
      return route.abort('failed');
    }
    return route.fulfill({ json: game });
  });
  await page.goto('/');
  await open(page, isMobile);
  const ui = worldcupUi(page, isMobile);
  await ui.pick('오른쪽단지').click();
  await expect(
    page.getByText('다른 요청으로 진행이 바뀌어 최신 대진을 불러왔어요.'),
  ).toBeVisible();
  // The window shows the round the other request saved, not a new pick.
  await expect(ui.picks(0, 1)).toBeVisible();
  await expect(page.getByText(/골랐어요/)).toHaveCount(0);
  await ui.pick('왼쪽단지').click();
  await expect(page.getByRole('alert')).toContainText('저장 여부부터 확인해요');
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await expect(ui.picks(1, 2)).toBeVisible();
  expect(writes).toBe(2);
});

test('live cards remain usable in a short mobile viewport and return focus after closing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 460 });
  await mapRoutes(page);
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/progress')
        ? progressRecord
        : path.endsWith('/timeline')
          ? { items: [] }
          : gameRecord(),
    });
  });
  await page.goto('/');
  await open(page, true);
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.worldcup-card')).toHaveCount(2);
  await dialog
    .getByRole('button', { name: '잘 모르겠어요' })
    .scrollIntoViewIfNeeded();
  await expect(
    dialog.getByRole('button', { name: '잘 모르겠어요' }),
  ).toBeVisible();
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  await dialog.getByRole('button', { name: '월드컵 닫기' }).click();
  await expect(
    page.getByRole('button', { name: '월드컵', exact: true }),
  ).toBeFocused();
});

test('live timeline preserves scroll across zone changes and resets only when a filter chip changes', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '모바일 타임라인 패널 미제공');
  await mapRoutes(page);
  let release: (() => void) | undefined;
  await page.route('**/api/v1/worldcup/timeline*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('zoneId') === 'zone-b')
      await new Promise<void>((r) => {
        release = r;
      });
    return route.fulfill({
      json: {
        items: Array.from({ length: 20 }, () => timelineRecord.items[0]),
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const list = page.getByLabel('타임라인 목록', { exact: true });
  await expect(list.locator('.worldcup-timeline-row')).toHaveCount(20);
  await list.evaluate((node) => {
    node.scrollTop = 200;
  });
  const field = page.getByRole('combobox', { name: '지역 검색' });
  await field.fill('예시권역');
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  await page.getByRole('button', { name: '예시권역만', exact: true }).click();
  await expect(list.locator('.worldcup-timeline-row')).toHaveCount(20);
  expect(await list.evaluate((node) => node.scrollTop)).toBe(0);
  await list.evaluate((node) => {
    node.scrollTop = 200;
  });
  await page.route('**/api/v1/map/search?*', (route) =>
    route.fulfill({
      json: {
        cities: [],
        zones: [{ ...zoneRecord, id: 'zone-b', name: '다른권역' }],
        complexes: [],
      },
    }),
  );
  await page.route('**/api/v1/map/zones/zone-b', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        zone: { ...zoneRecord, id: 'zone-b', name: '다른권역' },
        complexes: [],
      },
    }),
  );
  await field.fill('다른권역');
  await page
    .getByRole('option', { name: '다른권역 예시구', exact: true })
    .click();
  await expect.poll(() => !!release).toBe(true);
  expect(await list.evaluate((node) => node.scrollTop)).toBe(200);
  release!();
  await expect(list.locator('.worldcup-timeline-row')).toHaveCount(20);
  expect(await list.evaluate((node) => node.scrollTop)).toBe(200);
  await page.getByRole('button', { name: '전체', exact: true }).click();
  await expect(list.locator('.worldcup-timeline-row')).toHaveCount(20);
  expect(await list.evaluate((node) => node.scrollTop)).toBe(0);
});

test('a delayed all-timeline navigation cannot replace a newer search selection', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '타임라인 패널은 desktop 전용');
  await mapRoutes(page);
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({
      json: { items: Array.from({ length: 5 }, () => timelineRecord.items[0]) },
    }),
  );
  let release: (() => void) | undefined;
  let finish: () => void = () => {};
  const finished = new Promise<void>((r) => {
    finish = r;
  });
  await page.route('**/api/v1/map/zones/zone-a', async (route) => {
    await new Promise<void>((r) => {
      release = r;
    });
    try {
      await route.fulfill({ json: detailRecord });
    } finally {
      finish();
    }
  });
  await page.route('**/api/v1/map/search?*', (route) =>
    route.fulfill({
      json: {
        cities: [],
        zones: [
          {
            ...zoneRecord,
            id: 'zone-b',
            name: '최신권역',
            center: { longitude: 127.3, latitude: 37.7 },
          },
        ],
        complexes: [],
      },
    }),
  );
  await page.route('**/api/v1/map/zones/zone-b', (route) =>
    route.fulfill({
      json: {
        ...detailRecord,
        zone: {
          ...zoneRecord,
          id: 'zone-b',
          name: '최신권역',
          center: { longitude: 127.3, latitude: 37.7 },
        },
        complexes: [],
      },
    }),
  );
  await page.goto('/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page
    .getByRole('button', { name: '예시권역 왼쪽단지 권역 상세', exact: true })
    .first()
    .click();
  await expect.poll(() => !!release).toBe(true);
  await page.getByRole('combobox', { name: '지역 검색' }).fill('최신권역');
  await page
    .getByRole('option', { name: '최신권역 예시구', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '최신권역', exact: true }),
  ).toBeVisible();
  const map = page.getByRole('region', { name: '지도', exact: true });
  const center = await map.getAttribute('data-center-lat');
  release!();
  await finished;
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await expect(
    page.getByRole('heading', { name: '최신권역', exact: true }),
  ).toBeVisible();
  expect(await map.getAttribute('data-center-lat')).toBe(center);
});

for (const height of [779, 780, 800, 1080])
  test(`desktop My Picks stays within the scrollable layout at height ${height}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'desktop 높이 경계');
    // The board of picks is only on the compact play.
    await page.setViewportSize({ width: 1100, height });
    await mapRoutes(page);
    await page.route('**/api/v1/worldcup/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      const game = gameRecord();
      game.matchups = game.matchups.map((r) => ({
        ...r,
        left: {
          ...r.left,
          name: '긴 단지 이름으로 여러 줄을 사용하는 월드컵 회귀 검증 아파트',
        },
        right: {
          ...r.right,
          name: '다른 긴 단지 이름으로 여러 줄을 사용하는 월드컵 회귀 검증 아파트',
        },
      }));
      return route.fulfill({
        json: path.endsWith('/progress')
          ? progressRecord
          : path.endsWith('/timeline')
            ? { items: [] }
            : game,
      });
    });
    await page.goto('/');
    await open(page, false);
    await expect(page.locator('.worldcup-card')).toHaveCount(2);
    const picks = await page.locator('.worldcup-picks').boundingBox(),
      title = await page.locator('.worldcup-picks h3').boundingBox();
    expect(picks!.y).toBeGreaterThanOrEqual(0);
    expect(title!.y).toBeGreaterThanOrEqual(0);
    await page
      .getByRole('button', { name: '잘 모르겠어요' })
      .scrollIntoViewIfNeeded();
    await expect(
      page.getByRole('button', { name: '잘 모르겠어요' }),
    ).toBeVisible();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
  });

test('fractional fifth-grade matchups load and reveal the server tier after voting', async ({
  page,
  isMobile,
}) => {
  await mapRoutes(page);
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    const voted = route.request().method() === 'PUT',
      game = gameRecord(voted ? 5 : 4);
    for (const round of game.matchups) {
      round.left.zoneTier = 5.8;
      round.right.zoneTier = round.type === 'CROSS_ZONE' ? 5.9 : 5.8;
      // The window shows this one and never the current grade of the zone.
      round.left.initialTier = 5.6;
      round.right.initialTier = 5.7;
    }
    if (voted)
      game.roundResult = {
        roundNumber: 5,
        available: true,
        leftPercent: 53,
        rightPercent: 47,
      };
    return route.fulfill({ json: game });
  });
  await page.goto('/');
  await open(page, isMobile);
  const ui = worldcupUi(page, isMobile);
  await expect(ui.pick('왼쪽단지')).toBeEnabled();
  await ui.pick('왼쪽단지').click();
  if (isMobile) {
    await expect(
      page.getByLabel('권역 급지 5.8', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel('권역 급지 5.9', { exact: true }),
    ).toBeVisible();
  } else {
    await expect(page.locator('.wcw-tier')).toHaveText([
      '초기 급지5.6',
      '초기 급지5.7',
    ]);
    await expect(page.locator('[data-house][data-tone="5"]')).toHaveCount(2);
  }
});

test('opening a scoped comparison keeps its detail and focus when an older timeline request is delayed', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '타임라인 패널은 desktop 전용');
  await mapRoutes(page, pairDetail);
  const other = { ...zoneRecord, id: 'other-zone', name: '이전 요청 권역' };
  const item = timelineRecord.items[0]!;
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({
      json: {
        items: Array.from({ length: 5 }, () => ({
          ...item,
          left: { ...item.left, zoneId: other.id, zoneName: other.name },
        })),
      },
    }),
  );
  let release: (() => void) | undefined;
  let finished!: () => void;
  const responseHandled = new Promise<void>((resolve) => {
    finished = resolve;
  });
  await page.route('**/api/v1/map/zones/other-zone', async (route) => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    try {
      await route.fulfill({ json: { ...detailRecord, zone: other } });
    } finally {
      finished();
    }
  });

  await page.goto('/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('combobox', { name: '지역 검색' }).fill(zoneRecord.name);
  await page
    .getByRole('option', { name: '예시권역 예시구', exact: true })
    .click();
  const compare = page.getByRole('button', { name: '이 권역 단지 비교하기' });
  await expect(compare).toBeVisible();
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page
    .getByRole('button', {
      name: '이전 요청 권역 왼쪽단지 권역 상세',
      exact: true,
    })
    .first()
    .click();
  await expect.poll(() => !!release).toBe(true);

  await compare.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  release!();
  await responseHandled;
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
  await expect(
    page.getByRole('heading', { name: zoneRecord.name, exact: true }),
  ).toBeVisible();
  await expect(compare).toBeFocused();
});

test('keyboard search reopening cancels a timeline selection started while search has focus', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '타임라인 패널은 desktop 전용');
  await mapRoutes(page);
  await page.route('**/api/v1/worldcup/timeline*', (route) =>
    route.fulfill({
      json: { items: Array.from({ length: 5 }, () => timelineRecord.items[0]) },
    }),
  );
  let release: (() => void) | undefined;
  let finish!: () => void;
  const responseHandled = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route('**/api/v1/map/zones/zone-a', async (route) => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    try {
      await route.fulfill({ json: detailRecord });
    } finally {
      finish();
    }
  });

  await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const field = page.getByRole('combobox', { name: '지역 검색' });
  await field.fill(zoneRecord.name);
  await field.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');

  // Move focus before mouseup starts the request, so ArrowDown reopens
  // the search without another focus or pointer event on the input.
  const card = page
    .getByRole('button', { name: '예시권역 왼쪽단지 권역 상세', exact: true })
    .last();
  await card.hover();
  await page.mouse.down();
  for (let count = 0; count < 25; count++) {
    if (await field.evaluate((input) => document.activeElement === input))
      break;
    await page.keyboard.press('Tab');
  }
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await page.mouse.up();
  await expect.poll(() => !!release).toBe(true);
  await expect(field).toBeFocused();

  const aborted = page.waitForEvent('requestfailed', (request) =>
    request.url().endsWith('/api/v1/map/zones/zone-a'),
  );
  await page.keyboard.press('ArrowDown');
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  const result = page.getByRole('option', {
    name: '예시권역 예시구',
    exact: true,
  });
  await expect(result).toBeVisible();
  await aborted;
  release!();
  await responseHandled;
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(result).toBeVisible();
  await expect(
    page.getByRole('heading', { name: zoneRecord.name, exact: true }),
  ).toHaveCount(0);
});

for (const path of ['/', '/map-exploration'])
  test(`the shared link opens the worldcup once on ${path}`, async ({
    page,
  }) => {
    await mapRoutes(page);
    await page.route('**/api/v1/worldcup/**', (route) =>
      route.fulfill({
        json: route.request().url().endsWith('/progress')
          ? progressRecord
          : route.request().url().includes('/timeline')
            ? { items: [] }
            : gameRecord(),
      }),
    );
    await page.goto(`${path}?from=a%20b&worldcup=start#place`);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path}\\?from=a%20b#place$`));
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // The page itself had no button to go back to.
    expect(
      await page.evaluate(() => {
        const { activeElement } = document;
        return (
          activeElement !== document.body &&
          !!activeElement?.getClientRects().length
        );
      }),
    ).toBe(true);
    await page.reload();
    await expect(
      page.getByRole('button', { name: '월드컵', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto('about:blank');
    await page.goBack();
    await expect(
      page.getByRole('button', { name: '월드컵', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

test('the selection map of the live page downloads its outlines again after a failure', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '1101px 이상에서만 쓰는 창');
  await mapRoutes(page);
  const zones = Object.entries(outlineFile.zones);
  const zone = ([id]: (typeof zones)[number], comparisonCount: number) => ({
    zoneId: id,
    comparisonCount,
    selectionCount: comparisonCount,
    selectionRatePercent: comparisonCount ? 100 : null,
    band: comparisonCount ? 'AT_LEAST_70' : 'NO_COMPARISON',
    hasSelection: comparisonCount > 0,
  });
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/progress')
        ? progressRecord
        : path.endsWith('/timeline')
          ? timelineRecord
          : path.endsWith('/selections/map')
            ? { zones: zones.map((item, i) => zone(item, i % 2 ? 0 : 5)) }
            : path.endsWith('/selections/history')
              ? historyRecord
              : gameRecord(),
    });
  });
  let refused = 0;
  await page.route('**/assets/zone-outlines-*.js', (route) => {
    if (refused) return route.fallback();
    refused++;
    return route.abort();
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await open(page, false);
  await page.locator('.wcw-map-open').click();
  // The records do not wait for the map.
  await expect(page.getByText('왼쪽 권역, 강남구')).toBeVisible();
  await expect(page.getByText('지도를 불러오지 못했어요.')).toBeVisible();
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.locator('.wcs-map [data-zone]')).toHaveCount(282);
  await expect(
    page.locator('.wcs-map [data-band="AT_LEAST_70"][role="button"]'),
  ).toHaveCount(141);
  expect(refused).toBe(1);
});

test('a long zone name keeps its records title clear of the buttons', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '1101px 이상에서만 쓰는 창');
  await mapRoutes(page);
  const name = '답십리·청량리·용두·제기';
  const [item] = historyRecord.items;
  await page.route('**/api/v1/worldcup/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/progress')
        ? progressRecord
        : path.endsWith('/timeline')
          ? timelineRecord
          : path.endsWith('/selections/map')
            ? { zones: [] }
            : path.endsWith('/selections/history')
              ? {
                  ...historyRecord,
                  items: [{ ...item, left: { ...item!.left, zoneName: name } }],
                }
              : gameRecord(),
    });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await open(page, false);
  await page.locator('.wcw-map-open').click();
  await page.getByRole('button', { name: `${name} 기록 보기` }).click();
  const note = page.getByText(`${name}와 다른 권역을 비교한 판만 보여요`);
  await expect(note).toBeVisible();
  const box = async (locator: ReturnType<Page['locator']>) =>
    (await locator.boundingBox())!;
  const title = await box(page.locator('.wcs-head h3'));
  const all = await box(page.getByRole('button', { name: '전체 기록 보기' }));
  const pages = await box(page.locator('.wcs-pages'));
  const text = await box(note);
  expect(title.x + title.width).toBeLessThanOrEqual(all.x);
  expect(text.x + text.width).toBeLessThanOrEqual(
    text.y < all.y + all.height ? all.x : pages.x,
  );
  expect(text.y + text.height).toBeLessThanOrEqual(
    (await box(page.locator('.wcs-record').first())).y,
  );
});
