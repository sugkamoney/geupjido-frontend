import { expect, test, type Page } from '@playwright/test';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
} from '../src/features/map-exploration/api/test-data';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import { responseBody } from '../src/features/ranking/api/test-data';
import {
  gameRecord,
  progressRecord,
} from '../src/features/worldcup/api/test-data';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../src/features/weekly-report/fixtures';

const { latest } = weeklyReportDetailFixtures;
// Point the published rows at the synthetic map catalog served below.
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

async function routes(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/')) requests.push(path);
  });
  await page.route('**/api/v1/map/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/cities')
        ? [cityRecord]
        : path.endsWith('/zones')
          ? [zoneRecord]
          : path.endsWith('/complexes')
            ? [pinRecord]
            : path.endsWith('/status')
              ? mapStatusFixture
              : detailRecord,
    });
  });
  await page.route('**/api/v1/reports', (route) =>
    route.fulfill({ json: weeklyReportListFixtures.PUBLISHED }),
  );
  await page.route(`**/api/v1/reports/${latest.reportId}`, (route) =>
    route.fulfill({ json: report }),
  );
  await page.route('**/api/v1/rankings/zones*', (route) =>
    route.fulfill({ json: responseBody() }),
  );
  let created = false;
  await page.route('**/api/v1/worldcup/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (request.method() === 'POST') {
      created = true;
      return route.fulfill({ status: 201, json: gameRecord() });
    }
    return created
      ? route.fulfill({ json: gameRecord() })
      : route.fulfill({ status: 404, json: { code: 'GAME_NOT_FOUND' } });
  });
  return requests;
}

const viewports = [
  [1920, 1080],
  [1280, 720],
] as const;

test.describe('desktop report panel', () => {
  test.skip(({ isMobile }) => isMobile, 'The report menu is desktop-only.');

  for (const [width, height] of viewports) {
    for (const state of ['COLLECTING', 'DELAYED'] as const) {
      test(`lays out the ${state} report at ${width}x${height}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        // The delay notice starts more than 30 minutes after the release time.
        await page.clock.setFixedTime(
          state === 'DELAYED' ? '2026-11-29T12:31:00Z' : '2026-11-03T12:00:00Z',
        );
        await routes(page);
        await page.route('**/api/v1/reports', (route) =>
          route.fulfill({ json: weeklyReportListFixtures[state] }),
        );
        await page.goto('/map-exploration');
        await page.getByRole('button', { name: '리포트', exact: true }).click();
        const panel = page.getByRole('region', { name: '리포트', exact: true });
        if (state === 'COLLECTING') {
          await expect(panel.getByRole('status')).toContainText(
            '11월 8일 (일) 오후 9시',
          );
          await expect(panel.getByText('5일 뒤')).toBeVisible();
          // Figma text/primary; the page default for paragraphs is grey.
          await expect(
            panel.getByText('첫 리포트를 준비하고 있어요'),
          ).toHaveCSS('color', 'rgb(22, 24, 28)');
          await expect(
            panel.getByRole('region', { name: '지금까지' }),
          ).toContainText('민심 급지 나온 곳');
        } else {
          await expect(
            panel.getByText('11월 29일 리포트가 늦어지고 있어요'),
          ).toHaveCSS('color', 'rgb(22, 24, 28)');
          await expect(
            panel
              .getByRole('navigation', { name: '주차 탐색' })
              .getByText('지난 리포트', { exact: true }),
          ).toBeVisible();
          // The notice sits between the week navigation and the summary.
          const nav = await panel
            .getByRole('navigation', { name: '주차 탐색' })
            .boundingBox();
          const notice = await panel.getByRole('status').boundingBox();
          const summary = await panel
            .getByRole('heading', { name: '요약' })
            .boundingBox();
          expect(notice!.y).toBeGreaterThan(nav!.y + nav!.height);
          expect(summary!.y).toBeGreaterThan(notice!.y + notice!.height);
        }
        const compare = panel.getByRole('button', { name: '비교하러 가기' });
        await compare.scrollIntoViewIfNeeded();
        await expect(compare).toBeInViewport({ ratio: 1 });
        expect(
          await panel.evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBe(0);
        if (process.env.REPORT_SHOTS) {
          await panel.getByRole('group').evaluate((el) => (el.scrollTop = 0));
          await panel.evaluate((el) => (el.scrollTop = 0));
          await page.screenshot({
            path: `${process.env.REPORT_SHOTS}/${state}-${width}.png`,
          });
        }
      });
    }
  }

  for (const [width, height] of viewports) {
    test(`opens, switches and closes from the rail at ${width}x${height}`, async ({
      page,
    }) => {
      await routes(page);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const menu = page.getByRole('navigation', { name: '주 메뉴' });
      const reportButton = menu.getByRole('button', {
        name: '리포트',
        exact: true,
      });
      const rankingButton = menu.getByRole('button', { name: '랭킹' });
      const panel = page.getByRole('region', { name: '리포트 패널' });

      await reportButton.click();
      await expect(panel).toBeFocused();
      await expect(reportButton).toHaveAttribute('aria-pressed', 'true');
      await expect(
        panel.getByRole('heading', { name: '리포트' }),
      ).toBeVisible();
      await expect(panel.getByText(latest.summary)).toBeVisible();
      await page.screenshot({
        path: test.info().outputPath(`report-${width}.png`),
      });
      expect(await panel.boundingBox()).toMatchObject({
        x: 64,
        y: 0,
        width: width === 1920 ? 390 : 320,
        height,
      });
      // The report body scrolls inside the fixed-height panel.
      const body = panel.getByRole('group', { name: '리포트 내용' });
      await expect
        .poll(
          async () =>
            (await body.boundingBox())!.y + (await body.boundingBox())!.height,
        )
        .toBeLessThanOrEqual(height + 1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
      ).toBe(false);

      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(reportButton).toBeFocused();
      await expect(reportButton).toHaveAttribute('aria-pressed', 'false');

      await reportButton.click();
      await rankingButton.click();
      await expect(panel).toBeHidden();
      await expect(page.locator('#shell-ranking')).toBeVisible();
      await expect(rankingButton).toHaveAttribute('aria-pressed', 'true');
      await reportButton.click();
      await expect(page.locator('#shell-ranking')).toBeHidden();
      await expect(panel).toBeVisible();
      await menu.getByRole('button', { name: '월드컵', exact: true }).click();
      await expect(panel).toBeHidden();
      await expect(
        page.getByRole('region', { name: '월드컵 타임라인 패널' }),
      ).toBeVisible();

      await reportButton.click();
      await page.getByRole('button', { name: '패널 접기' }).click();
      await expect(panel).toBeHidden();
      await expect(reportButton).toBeFocused();
      await page.getByRole('button', { name: '패널 펼치기' }).click();
      await expect(panel).toBeVisible();
      await menu.getByRole('button', { name: '지도', exact: true }).click();
      await expect(panel).toBeHidden();
    });
  }

  test('moves from report rows to the map and starts the Worldcup', async ({
    page,
  }) => {
    const requests = await routes(page);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    await page.getByRole('button', { name: '리포트', exact: true }).click();
    const panel = page.getByRole('region', { name: '리포트 패널' });
    await panel
      .getByRole('region', { name: '많이 올라간 권역' })
      .getByRole('button', { name: /리포트 상승 권역/ })
      .click();
    const detail = page.locator('.shell-detail');
    await expect(
      detail.getByRole('heading', { name: detailRecord.zone.name }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: '권역 상세 닫기' }),
    ).toBeFocused();
    await expect(panel).toBeVisible();
    expect((await detail.boundingBox())?.x).toBe(470);
    expect(requests).toContain(`/api/v1/map/zones/${zoneRecord.id}`);

    await page.getByRole('button', { name: '권역 상세 닫기' }).click();
    await expect(detail).toBeHidden();
    await expect(
      page.getByRole('button', { name: '리포트', exact: true }),
    ).toBeFocused();

    const map = page.getByRole('region', { name: '지도' });
    const zoom = async () => Number(await map.getAttribute('data-zoom'));
    await page.getByRole('button', { name: '지도 전체 보기' }).click();
    await expect.poll(zoom).toBeLessThan(12.5);
    await panel
      .getByRole('region', { name: '구별로 보면' })
      .getByRole('button', {
        name: new RegExp(report.cityChanges[0]!.cityName),
      })
      .click();
    // A city row fits the existing gu bounds into the zone display range.
    await expect.poll(zoom).toBeGreaterThanOrEqual(12.55);
    await expect(detail).toBeHidden();
    await expect(panel).toBeVisible();

    const compare = panel.getByRole('button', { name: '비교하러 가기' });
    await compare.click();
    const intro = page.getByRole('button', { name: '시작하기', exact: true });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    if (await intro.isVisible()) await intro.click();
    await expect(dialog.locator('.worldcup-card')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(compare).toBeFocused();
  });

  for (const [width, height] of viewports) {
    test(`keeps the map status card clear of the report at ${width}x${height}`, async ({
      page,
    }) => {
      await routes(page);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const summary = page.locator('.map-status-summary');
      await expect(summary).toContainText('5 / 6곳');
      await page.getByRole('button', { name: '리포트', exact: true }).click();
      const panel = page.getByRole('region', { name: '리포트 패널' });
      await panel
        .getByRole('region', { name: '많이 올라간 권역' })
        .getByRole('button', { name: /리포트 상승 권역/ })
        .click();
      await expect(page.locator('.shell-detail')).toBeVisible();
      await expect(summary).toBeVisible();
      const obstacles = await Promise.all(
        ['.shell-left-panel', '.shell-detail', '.shell-search-input-row'].map(
          (selector) => page.locator(selector).boundingBox(),
        ),
      );
      const card = (await summary.boundingBox())!;
      for (const box of obstacles) {
        expect(box).not.toBeNull();
        const overlaps =
          card.x < box!.x + box!.width &&
          box!.x < card.x + card.width &&
          card.y < box!.y + box!.height &&
          box!.y < card.y + card.height;
        expect(overlaps).toBe(false);
      }
    });
  }
});

test('mobile web keeps the existing shell without the report menu', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile web report placement is deferred.');
  const requests = await routes(page);
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: '주 메뉴' });
  await expect(menu.getByRole('button', { name: '랭킹' })).toBeVisible();
  await expect(menu.getByRole('button', { name: /리포트/ })).toHaveCount(0);
  await menu.getByRole('button', { name: '랭킹' }).click();
  await expect(page.getByRole('dialog', { name: '랭킹' })).toBeVisible();
  await page.getByRole('button', { name: '랭킹 닫기' }).click();
  await expect(menu.getByRole('button', { name: '랭킹' })).toBeFocused();
  expect(requests.filter((path) => path.startsWith('/api/v1/reports'))).toEqual(
    [],
  );
});
