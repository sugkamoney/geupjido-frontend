import { expect, test, type Page } from '../fixtures';
import { waitForMapReady } from '../helpers/map';
import { uc } from '../helpers/uc';

// 태블릿에서 목록과 상세를 오간다. 실제 NAVER 지도와 격리 백엔드의 가상 권역을 쓴다.
// 시드의 검증가(초기 2.0)는 표가 모이기 전이라 랭킹의 2급지 탭에 초기 급지로 있다.

const ZONE = { id: 'e2e-seoul-a', name: '검증가' };

const menu = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const ranking = (page: Page) => page.locator('#shell-ranking');
const grade = (page: Page) =>
  ranking(page).getByRole('button', { name: /^2급지/ });
const row = (page: Page) =>
  ranking(page).getByRole('button', { name: new RegExp(ZONE.name) });
const detail = (page: Page) => page.getByRole('region', { name: ZONE.name });

async function openRanking(page: Page) {
  await page.goto('/');
  await waitForMapReady(page);
  await menu(page, '랭킹').tap();
  await grade(page).tap();
  await expect(row(page)).toBeVisible();
}
async function openZone(page: Page) {
  await openRanking(page);
  await row(page).tap();
  await expect(detail(page)).toBeVisible();
  await expect(ranking(page)).toBeHidden();
}

test(
  'UC-MAP-003 랭킹에서 권역을 열고 닫으면 보던 줄로 돌아온다',
  uc('UC-MAP-003'),
  async ({ page }) => {
    await openZone(page);
    await expect(detail(page)).toContainText('민심 급지');
    await expect(detail(page)).toContainText('표가 더 모이면 급지가 나와요');
    await expect(page.locator('.shell-panel-handle')).toHaveCount(0);

    await page.getByRole('button', { name: '권역 상세 닫기' }).tap();
    await expect(detail(page)).toHaveCount(0);
    await expect(ranking(page)).toBeVisible();
    await expect(grade(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(row(page)).toBeFocused();
  },
);

test(
  'UC-MAP-003-E1 같은 메뉴는 랭킹으로 돌아오고 다른 메뉴는 그 패널을 연다',
  uc('UC-MAP-003-E1'),
  async ({ page }) => {
    await openZone(page);
    await menu(page, '랭킹').tap();
    await expect(detail(page)).toHaveCount(0);
    await expect(row(page)).toBeVisible();

    await row(page).tap();
    await expect(detail(page)).toBeVisible();
    await menu(page, '리포트').tap();
    await expect(detail(page)).toHaveCount(0);
    await expect(ranking(page)).toHaveCount(0);
    await expect(page.locator('#shell-report')).toBeVisible();
  },
);

test(
  'UC-MAP-003-E2 지도 메뉴는 랭킹만 닫고 상세를 지도 기준으로 남긴다',
  uc('UC-MAP-003-E2'),
  async ({ page }) => {
    await openZone(page);
    await menu(page, '지도').tap();
    await expect(ranking(page)).toHaveCount(0);
    await expect(detail(page)).toBeVisible();
    await expect(detail(page)).toContainText('초기 급지');
    await expect(detail(page)).not.toContainText(
      '표가 더 모이면 급지가 나와요',
    );
  },
);

test(
  'UC-MAP-003-E3 세로에서는 스위치와 칩이 둘째 줄로 내려간다',
  uc('UC-MAP-003-E3'),
  async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openZone(page);
    const box = async (selector: string) =>
      (await page.locator(selector).boundingBox())!;
    await expect(async () => {
      const search = await box('.shell-search-input-row');
      const basis = await box('.map-basis-switch');
      const chip = await box('.map-status-summary');
      expect([search.x, search.y, search.width]).toEqual([408, 16, 344]);
      expect([basis.x, basis.y]).toEqual([408, 68]);
      expect([chip.x + chip.width, chip.y]).toEqual([752, 68]);
      expect(basis.x + basis.width).toBeLessThanOrEqual(chip.x - 8);
    }).toPass({ timeout: 10_000 });
  },
);

test(
  'UC-MAP-003-E4 권역 조회가 실패하면 랭킹에서 다시 시도한다',
  uc('UC-MAP-003-E4'),
  async ({ page }) => {
    // 백엔드는 이 장애를 만들 수 없어 이 요청만 바꾼다. 다시 시도할 때는 실제 응답이다.
    const zone = `**/api/v1/map/zones/${ZONE.id}`;
    await page.route(zone, (route) => route.fulfill({ status: 500 }));
    await openRanking(page);
    await row(page).tap();
    const retry = page.getByRole('button', { name: '권역 다시 시도' });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect(detail(page)).toHaveCount(0);
    await expect(ranking(page)).toBeVisible();
    await page.unroute(zone);
    await retry.tap();
    await expect(detail(page)).toBeVisible();
    await expect(ranking(page)).toBeHidden();
  },
);
