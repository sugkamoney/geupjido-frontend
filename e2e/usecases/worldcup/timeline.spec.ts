import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { uc } from '../helpers/uc';
import {
  openGeneral,
  openZoneDetail,
  pick,
  readZones,
} from '../helpers/worldcup';

// 테스트마다 /__e2e/reset으로 전체 선택 수 0에서 시작한다(fixtures.ts). 공개 타임라인이 필요한 테스트는
// 제어 API로 현재 방문자의 일반 월드컵 5판(모두 왼쪽 선택)을 만들어 둔다.

const heading = (page: Page) =>
  page.getByRole('heading', { name: '월드컵 타임라인', exact: true });

async function publicCount(page: Page): Promise<number> {
  const res = await page.request.get('/api/v1/worldcup/timeline');
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { items: unknown[] }).items.length;
}

async function pickRounds(page: Page, rounds: number) {
  await openGeneral(page, false);
  for (let i = 0; i < rounds; i++) {
    await pick(page, 0);
    await expect(page.locator('.worldcup-card[data-picked=true]')).toHaveCount(
      0,
    );
  }
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
}

/** 전체 선택 5건(현재 방문자)을 만들어 타임라인이 보이는 상태로 둔다. */
async function seedTimeline(page: Page) {
  await page.goto('/');
  await setProgress(page, 5);
  expect(await publicCount(page)).toBe(5);
  await page.reload(); // 첫 로드 때 받은 빈 타임라인을 버린다.
}

async function openPanel(page: Page) {
  await page.reload();
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await expect(page.getByLabel('월드컵 타임라인 패널')).toBeVisible();
}

test.describe('desktop timeline', () => {
  test.skip(({ isMobile }) => isMobile, '모바일 타임라인은 UC-WC-016-E5');

  test(
    'UC-WC-016-E1 전체 선택이 4건이면 타임라인 영역이 보이지 않는다',
    uc('UC-WC-016-E1'),
    async ({ page }) => {
      await page.goto('/');
      expect(await publicCount(page), '초기화 직후 전체 선택 0건').toBe(0);
      await pickRounds(page, 4);
      expect(await publicCount(page)).toBe(4);
      // 불러오는 중에도 제목·행이 없으므로, 타임라인 조회 응답을 받고 그 결과가 그려진 뒤에 단언한다.
      const loaded = page.waitForResponse(
        (r) =>
          new URL(r.url()).pathname === '/api/v1/worldcup/timeline' && r.ok(),
      );
      await openPanel(page);
      await loaded;
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      await expect(
        page.getByLabel('월드컵 타임라인 패널').getByRole('alert'),
      ).toHaveCount(0);
      await expect(heading(page)).toHaveCount(0);
      await expect(page.locator('.worldcup-timeline-row')).toHaveCount(0);
    },
  );

  test(
    'UC-WC-016 데스크톱 타임라인에 최근 선택을 보여 준다',
    uc('UC-WC-016'),
    async ({ page }) => {
      await page.goto('/');
      await pickRounds(page, 5);
      expect(await publicCount(page)).toBe(5);
      await openPanel(page);
      await expect(heading(page)).toBeVisible();
      const rows = page.locator('.worldcup-timeline-row');
      await expect(rows.first()).toBeVisible();
      expect(await rows.count()).toBeLessThanOrEqual(20);
      // 행 머리의 작성자 칸만 비교한다. 권역·단지명에 '나'가 들어가도 통과하지 않게 한다.
      await expect(rows.first().locator('header > span').first()).toHaveText(
        '나',
      );
      await expect(
        page.getByRole('button', { name: '전체', exact: true }),
      ).toBeVisible();
    },
  );

  test(
    'UC-WC-016-E2 선택 권역 결과가 비면 그 권역의 빈 목록을 안내한다',
    uc('UC-WC-016-E2'),
    async ({ page }) => {
      await seedTimeline(page);
      const empty = (await readZones(page)).find(
        (z) => z.activeComplexCount === 0,
      );
      expect(empty, '활성 단지가 없는 권역이 시드에 있어야 함').toBeTruthy();
      await openZoneDetail(page, empty!.zoneName);
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
      await page
        .getByRole('button', { name: `${empty!.zoneName}만`, exact: true })
        .click();
      await expect(heading(page)).toBeVisible();
      // 로딩(role=status)·실패(role=alert)도 .shell-empty라, 불러오기가 끝난 뒤 빈 결과 분기만 본다.
      // 안내 문구 자체는 명세에 없어 확인하지 않는다.
      const panel = page.getByLabel('월드컵 타임라인 패널');
      await expect(
        panel.locator('.worldcup-timeline[aria-busy="false"]'),
      ).toBeVisible();
      await expect(panel.locator('.worldcup-timeline-row')).toHaveCount(0);
      await expect(panel.locator('.shell-empty:not([role])')).toBeVisible();
    },
  );

  test(
    'UC-WC-016-E3 조회가 실패하면 재시도를 제공하고 예시 활동을 보이지 않는다',
    uc('UC-WC-016-E3'),
    async ({ page }) => {
      await seedTimeline(page);
      await page.route('**/api/v1/worldcup/timeline*', (route) =>
        route.fulfill({
          status: 500,
          json: { code: 'INTERNAL', message: 'x' },
        }),
      );
      await page.reload();
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(
        page.getByRole('button', { name: /다시 불러오기/ }),
      ).toBeVisible();
      await expect(page.locator('.worldcup-timeline-row')).toHaveCount(0);
      await page.unroute('**/api/v1/worldcup/timeline*');
      await page.getByRole('button', { name: /다시 불러오기/ }).click();
      await expect(
        page.locator('.worldcup-timeline-row').first(),
      ).toBeVisible();
    },
  );

  test(
    'UC-WC-016-E4 타임라인 항목의 권역을 누르면 그 권역 상세가 열린다',
    uc('UC-WC-016-E4'),
    async ({ page }) => {
      await seedTimeline(page);
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
      const cell = page.locator('.worldcup-timeline-cell').first();
      await expect(cell).toBeVisible();
      const zoneName = (await cell.getAttribute('aria-label'))!.split(' ')[0];
      await cell.click();
      await expect(
        page.getByRole('heading', { name: zoneName, exact: true }),
      ).toBeVisible();
    },
  );
});

test(
  'UC-WC-016-E5 모바일에는 타임라인 패널이 없다',
  uc('UC-WC-016-E5'),
  async ({ page, isMobile }) => {
    test.skip(!isMobile, '데스크톱은 UC-WC-016');
    await page.goto('/');
    await page.getByRole('button', { name: '월드컵', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByLabel('월드컵 타임라인 패널')).toHaveCount(0);
    await expect(heading(page)).toHaveCount(0);
  },
);
