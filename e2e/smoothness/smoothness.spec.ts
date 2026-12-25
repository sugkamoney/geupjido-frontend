import { test, type Page } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
  searchRecord,
} from '../../src/features/map-exploration/api/test-data';
import { mapStatusFixture } from '../../src/features/map-status/map-status-card.fixture';
import { responseBody } from '../../src/features/ranking/api/test-data';
import {
  gameRecord,
  progressRecord,
} from '../../src/features/worldcup/api/test-data';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../../src/features/weekly-report/fixtures';
import { analyze, collect, mark, probeInit } from './probe';

// Realistic network: every API answer takes LATENCY ms.
const LATENCY = Number(process.env.PROBE_LATENCY ?? 250);
const { latest } = weeklyReportDetailFixtures;
const report = {
  ...latest,
  risenZones: [
    {
      ...latest.risenZones[0]!,
      zoneId: zoneRecord.id,
      zoneName: '리포트 상승 권역',
    },
  ],
  cityChanges: [{ ...latest.cityChanges[0]!, cityId: cityRecord.id }],
};
const delay = () => new Promise((r) => setTimeout(r, LATENCY));

async function routes(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    await delay();
    let json: unknown;
    let status = 200;
    if (path.startsWith('/api/v1/map/'))
      json = path.endsWith('/cities')
        ? [cityRecord]
        : path.endsWith('/zones')
          ? [zoneRecord]
          : path.endsWith('/complexes')
            ? [pinRecord]
            : path.endsWith('/search')
              ? searchRecord
              : path.endsWith('/status')
                ? mapStatusFixture
                : detailRecord;
    else if (path === '/api/v1/reports')
      json = weeklyReportListFixtures.PUBLISHED;
    else if (path.startsWith('/api/v1/reports/')) json = report;
    else if (path.startsWith('/api/v1/rankings/')) json = responseBody();
    else if (path.endsWith('/timeline')) json = { items: [] };
    else if (path.endsWith('/progress')) json = progressRecord;
    else if (path.startsWith('/api/v1/worldcup/')) {
      json = gameRecord();
      if (req.method() === 'POST') status = 201;
    } else {
      status = 404;
      json = { code: 'NOT_FOUND' };
    }
    await route.fulfill({ status, json }).catch(() => {});
  });
}

const results: Record<string, unknown> = {};
const record = (name: string, value: unknown) => {
  results[name] = value;
  console.log(`\n### ${name}\n${JSON.stringify(value, null, 1)}`);
};

// Playwright requires a destructured fixtures argument here.
// eslint-disable-next-line no-empty-pattern
test.afterAll(({}, info) => {
  mkdirSync('test-results/smoothness', { recursive: true });
  writeFileSync(
    `test-results/smoothness/${info.project.name}.json`,
    JSON.stringify(results, null, 2),
  );
});

test.beforeEach(async ({ page, browserName, isMobile }) => {
  await page.addInitScript(probeInit);
  await routes(page);
  // Mobile: a mid-range phone CPU (4x slower) to surface stutter.
  if (isMobile && browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
});

async function settle(page: Page, ms = 2500) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(ms);
}

for (const path of [
  '/',
  '/map-exploration',
  '/map-exploration/fixtures',
  '/worldcup',
]) {
  test(`reload ${path}: first paint to settled, then idle`, async ({
    page,
  }) => {
    const loads = [];
    await page.goto(path);
    for (let i = 0; i < 3; i++) {
      if (i) await page.reload();
      await settle(page, 1000);
      await mark(page, 'idle-start');
      await page.waitForTimeout(2500);
      const d = await collect(page);
      const idleStart = d.marks.find((m) => m.name === 'idle-start')!.t;
      loads.push({
        load: analyze(d, 0, idleStart),
        idle: analyze(d, idleStart),
      });
    }
    record(`reload ${path}`, loads);
  });
}

async function openWorldcup(page: Page) {
  const visibleButton = (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .filter({ visible: true })
      .first();
  await visibleButton('월드컵').click({ timeout: 4000 });
  // The compact play explains itself in one step, the window in three.
  for (const name of [
    '월드컵 시작',
    '시작하기',
    '다음',
    '다음',
    '10판 시작하기',
  ]) {
    const b = visibleButton(name);
    if (
      await b.waitFor({ timeout: 1500 }).then(
        () => true,
        () => false,
      )
    )
      await b.click();
  }
  await page
    .locator('.worldcup-card, .wcw-card')
    .first()
    .waitFor({ timeout: 4000 });
}

async function step(page: Page, name: string, action: () => Promise<void>) {
  await mark(page, `${name}:start`);
  await action();
  await settle(page, 1200);
  await mark(page, `${name}:end`);
}

test('in-app transitions on the live map', async ({ page, isMobile }) => {
  await page.goto('/');
  await settle(page);
  const menu = page.locator('nav').first();
  const steps: string[] = [];
  const run = async (name: string, action: () => Promise<void>) => {
    try {
      await step(page, name, action);
      steps.push(name);
    } catch (e) {
      steps.push(`${name} (skipped: ${(e as Error).message.split('\n')[0]})`);
    }
  };
  const click = (loc: ReturnType<Page['locator']>) =>
    loc.filter({ visible: true }).first().click({ timeout: 4000 });

  const map = page.locator('.exploration-map').first();
  const box = await map.boundingBox();
  const cx = box!.x + box!.width / 2;
  const cy = box!.y + box!.height / 2;

  await run('pan map', async () => {
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 20; i++)
      await page.mouse.move(cx - i * 12, cy - i * 6);
    await page.mouse.up();
  });
  await run('zoom in', async () => {
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, -300);
      await page.waitForTimeout(120);
    }
  });
  await run('zoom out', async () => {
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(120);
    }
  });
  await run('open zone label', () => click(page.locator('.exploration-label')));
  await run('close zone detail', () =>
    click(page.getByRole('button', { name: '권역 상세 닫기' })),
  );
  await run('search', async () => {
    const box = page.getByRole('combobox', { name: '지역 검색' });
    await box.click();
    await box.pressSequentially('압구', { delay: 80 });
  });
  await run('close search', () => page.keyboard.press('Escape'));
  if (!isMobile) {
    await run('open report', () =>
      click(menu.getByRole('button', { name: '리포트', exact: true })),
    );
    await run('switch to ranking', () =>
      click(menu.getByRole('button', { name: '랭킹' })),
    );
    await run('ranking grade tab', () =>
      click(page.getByRole('button', { name: /^2급지/ })),
    );
    await run('worldcup panel', () =>
      click(menu.getByRole('button', { name: '월드컵', exact: true })),
    );
    await run('worldcup panel to ranking', () =>
      click(menu.getByRole('button', { name: '랭킹' })),
    );
    await run('back to map', () =>
      click(menu.getByRole('button', { name: '지도', exact: true })),
    );
    await run('open map status card', () =>
      click(page.getByRole('button', { name: '초기 급지 지도 상태' })),
    );
    await run('close map status card', () => page.keyboard.press('Escape'));
  }
  await run('open worldcup', async () => {
    await openWorldcup(page);
  });
  await run('pick a card', () =>
    click(page.locator('.worldcup-card, .wcw-card')),
  );
  await run('close worldcup', () =>
    click(page.getByRole('button', { name: '월드컵 닫기' })),
  );
  // The live timeline refreshes on window focus (and every minute).
  await run('window focus refresh', () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
    }),
  );

  const d = await collect(page);
  const out: Record<string, unknown> = { steps };
  for (const name of steps) {
    const s = d.marks.find((m) => m.name === `${name}:start`);
    const e = d.marks.find((m) => m.name === `${name}:end`);
    if (s && e) out[name] = analyze(d, s.t, e.t);
  }
  record('transitions', out);
});

// Visual confirmation: rapid screenshots across a transition (run with PROBE_LATENCY=600 --grep frames).
async function burst(
  page: Page,
  name: string,
  action: () => Promise<unknown>,
  n = 12,
) {
  const d = `test-results/smoothness/frames/${test.info().project.name}/${name}`;
  mkdirSync(d, { recursive: true });
  const done = action();
  for (let i = 0; i < n; i++)
    await page
      .screenshot({ path: `${d}/${String(i).padStart(2, '0')}.png` })
      .catch(() => {});
  await done;
}

test('frames: reload, report, ranking, worldcup close', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await settle(page, 800);
  await burst(page, 'reload', () => page.reload());
  await settle(page, 800);
  if (!isMobile) {
    const menu = page.locator('nav').first();
    await burst(page, 'open-report', () =>
      menu.getByRole('button', { name: '리포트', exact: true }).click(),
    );
    await settle(page, 800);
    await burst(page, 'switch-ranking', () =>
      menu.getByRole('button', { name: '랭킹' }).click(),
    );
    await settle(page, 800);
    await menu.getByRole('button', { name: '지도', exact: true }).click();
    await settle(page, 800);
  }
  await openWorldcup(page);
  await settle(page, 800);
  await burst(page, 'close-worldcup', () =>
    page
      .getByRole('button', { name: '월드컵 닫기' })
      .filter({ visible: true })
      .first()
      .click(),
  );
});
