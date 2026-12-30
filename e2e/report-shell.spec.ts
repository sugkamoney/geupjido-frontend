import { expect, test } from '@playwright/test';
import {
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';
import { weeklyReportListFixtures } from '../src/features/weekly-report/fixtures';
import { latest, report, routes } from './helpers/live-map';
import { passIntroduction, worldcupUi } from './helpers/worldcup-ui';

const viewports = [
  [1920, 1080],
  [1280, 720],
] as const;

test.describe('desktop report panel', () => {
  test.skip(
    ({ isMobile }) => isMobile,
    'See mobile-lists.spec.ts for a phone.',
  );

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

  for (const [width, height] of viewports) {
    test(`keeps the zone in its place across the panels at ${width}x${height}`, async ({
      page,
    }) => {
      await routes(page);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const menu = page.getByRole('navigation', { name: '주 메뉴' });
      const open = (name: string) =>
        menu.getByRole('button', { name, exact: true }).click();
      await open('리포트');
      await page
        .getByRole('region', { name: '리포트 패널' })
        .getByRole('button', { name: /리포트 상승 권역/ })
        .first()
        .click();
      const detail = page.locator('.shell-detail');
      const search = page.locator('.ui-search-field');
      const panel = page.locator('.shell-left-panel');
      await expect(detail).toBeVisible();
      const places: { name: string; gap: number; search: number }[] = [];
      for (const name of ['월드컵', '랭킹', '리포트', '내 기록']) {
        await open(name);
        await expect(
          menu.getByRole('button', { name, exact: true }),
        ).toHaveAttribute('aria-pressed', 'true');
        const { x, width: size } = (await panel.boundingBox())!;
        places.push({
          name,
          gap: (await detail.boundingBox())!.x - (x + size),
          search: (await search.boundingBox())!.x,
        });
      }
      expect(places).toEqual(
        places.map(({ name }) => ({
          name,
          gap: 16,
          search: places[1]!.search,
        })),
      );
    });
  }

  test('draws the lines of the panels and the zone as in the design', async ({
    page,
  }) => {
    await routes(page);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: '주 메뉴' });
    const open = (name: string) =>
      menu.getByRole('button', { name, exact: true }).click();
    await open('리포트');
    const panel = page.locator('.shell-left-panel');
    await expect(panel.locator('.weekly-report__header')).toHaveCSS(
      'border-bottom-color',
      'rgb(230, 232, 236)',
    );
    await panel
      .getByRole('button', { name: /리포트 상승 권역/ })
      .first()
      .click();

    // Figma 934:5603
    const detail = page.locator('.shell-detail');
    const name = detail.getByRole('heading', { level: 2 });
    await expect(name).toHaveCSS('font-size', '24px');
    const title = detail.locator('.shell-list-title');
    await expect(title).toHaveCSS('border-bottom-width', '0px');
    const row = detail.locator('.exploration-rank-row').first();
    await expect(row.locator('.exploration-rank-name')).toHaveCSS(
      'font-weight',
      '400',
    );
    const zone = (await detail.boundingBox())!;
    const titleBox = (await title.boundingBox())!;
    expect((await name.boundingBox())!.y - zone.y).toBe(20);
    expect(titleBox.height).toBe(60);
    const place = { x: zone.x + 16, y: titleBox.y + 60, width: 328 };
    expect(await row.boundingBox()).toMatchObject(place);
    // A scrollbar that takes room, as on Windows, stands in the 16 at the right.
    await page.addStyleTag({
      content: '.shell-panel-list::-webkit-scrollbar { width: 15px }',
    });
    expect(
      await detail
        .locator('.shell-panel-list')
        .evaluate((list) => list.clientWidth),
    ).toBe(345);
    expect(await row.boundingBox()).toMatchObject(place);

    // One line at the right of every panel, whoever paints it.
    for (const label of ['월드컵', '랭킹', '리포트', '내 기록']) {
      await open(label);
      await expect(
        menu.getByRole('button', { name: label, exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      const lines = await panel.evaluate((host) => {
        const edge = host.getBoundingClientRect().right;
        return [host, ...Array.from(host.querySelectorAll('*'))]
          .filter((node) => node.getBoundingClientRect().right > edge - 2)
          .map((node) => parseFloat(getComputedStyle(node).borderRightWidth))
          .reduce((sum, width) => sum + width, 0);
      });
      expect(lines, label).toBe(1);
    }
  });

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
    const dialog = page.getByRole('dialog');
    await passIntroduction(page);
    await expect(worldcupUi(page, 'window').cards).toHaveCount(2);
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
      await expect(summary).toContainText('초기 급지');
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

test('mobile web loads the report only when its tab opens', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The tab bar of a phone. See mobile-lists.spec.ts.');
  const requests = await routes(page);
  const reports = () =>
    requests.filter((path) => path.startsWith('/api/v1/reports'));
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: '주 메뉴' });
  await menu.getByRole('button', { name: '랭킹' }).click();
  await expect(page.locator('#shell-ranking')).toBeVisible();
  expect(reports()).toEqual([]);
  await menu.getByRole('button', { name: '리포트' }).click();
  await expect(page.locator('#shell-ranking')).toHaveCount(0);
  await expect(page.getByText(latest.summary)).toBeVisible();
  expect(reports()).toEqual([
    '/api/v1/reports',
    `/api/v1/reports/${latest.reportId}`,
  ]);
});
