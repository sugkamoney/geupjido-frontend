import { expect, test, type Page } from '../fixtures';
import { setPublication } from '../helpers/control';
import { waitForMapReady } from '../helpers/map';
import { uc } from '../helpers/uc';

// 모바일 랭킹에서 연 권역을 지도에서 본다. 실제 NAVER 지도와 격리 백엔드의 가상 권역을 쓴다.
// 검증가(초기 2.0)를 민심 1.4로 발표해 랭킹의 첫 화면인 1급지 탭에 나오게 한다.

const ZONE = { id: 'e2e-seoul-a', name: '검증가', vote: '1.4' };

test.skip(({ isMobile }) => !isMobile, 'UC-MAP-002는 모바일 배치의 화면');
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setPublication(page, {
    zoneId: ZONE.id,
    state: 'PUBLISHED',
    tier: 1.4,
    validVotes: 50,
    participantCount: 10,
    crossZoneVotes: 20,
    nextScheduledAt: null,
  });
});

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('button', { name, exact: true });
const basis = (page: Page) =>
  page
    .getByRole('radiogroup', { name: '급지 기준' })
    .getByRole('radio', { checked: true });
const list = (page: Page) => page.locator('.ranking-panel');
const row = (page: Page) =>
  list(page).getByRole('button', { name: new RegExp(ZONE.name) });
const sheet = (page: Page) => page.getByRole('region', { name: ZONE.name });
const label = (page: Page) =>
  page.getByRole('button', { name: `권역 ${ZONE.name}`, exact: true });
const showOnMap = (page: Page) =>
  page.getByRole('button', { name: '지도에서 보기' });

async function openRanking(page: Page) {
  await page.goto('/');
  await waitForMapReady(page);
  await expect(basis(page)).toHaveText('초기');
  await tab(page, '랭킹').tap();
  await expect(row(page)).toBeVisible();
}

test(
  'UC-MAP-002 랭킹에서 연 권역을 지도에서 보고 뒤로 가기로 시트만 닫는다',
  uc('UC-MAP-002'),
  async ({ page }) => {
    await openRanking(page);
    await row(page).tap();
    await expect(sheet(page)).toBeVisible();
    await expect(list(page)).toBeVisible();
    const tile = page.locator('.zone-grade-tile');
    await expect(tile).toContainText('민심 급지');
    await expect(tile).toContainText(ZONE.vote);

    await showOnMap(page).tap();
    await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
    await expect(basis(page)).toHaveText('민심');
    await expect(
      page.getByRole('button', { name: '상세 펼치기' }),
    ).toBeVisible();
    await expect(showOnMap(page)).toHaveCount(0);
    await expect(label(page)).toContainText(ZONE.vote);
    await expect(async () => {
      const [mark, area] = await Promise.all([
        label(page).boundingBox(),
        sheet(page).boundingBox(),
      ]);
      expect(Math.abs(mark!.x + mark!.width / 2 - 195)).toBeLessThanOrEqual(4);
      expect(mark!.y).toBeGreaterThan(0);
      expect(mark!.y + mark!.height).toBeLessThanOrEqual(area!.y);
    }).toPass({ timeout: 10_000 });

    const address = page.url();
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
    await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
    expect(page.url()).toBe(address);
  },
);

test(
  'UC-MAP-002-E1 지도에서 연 시트에는 [지도에서 보기]가 없다',
  uc('UC-MAP-002-E1'),
  async ({ page }) => {
    await page.goto('/');
    await waitForMapReady(page);
    await page
      .getByRole('group', { name: '지도 표시 단위' })
      .getByRole('button', { name: '권역' })
      .tap();
    await label(page).tap();
    await expect(sheet(page)).toBeVisible();
    await expect(showOnMap(page)).toHaveCount(0);
  },
);

test(
  'UC-MAP-002-E2 목록 위 시트에서 뒤로 가기를 누르면 누른 줄로 돌아온다',
  uc('UC-MAP-002-E2'),
  async ({ page }) => {
    await openRanking(page);
    await row(page).tap();
    await expect(sheet(page)).toBeVisible();
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
    await expect(tab(page, '랭킹')).toHaveAttribute('aria-current', 'page');
    await expect(row(page)).toBeFocused();
  },
);

for (const { width, height } of [
  { width: 360, height: 640 },
  { width: 863, height: 360 },
])
  test(
    `UC-MAP-002-E3 ${width}×${height}에서 넘치지 않고 [지도에서 보기]를 누를 수 있다`,
    uc('UC-MAP-002-E3'),
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openRanking(page);
      expect(
        await list(page).evaluate(
          (node) => node.scrollWidth - node.clientWidth,
        ),
      ).toBe(0);
      await row(page).tap();
      await expect(showOnMap(page)).toBeInViewport({ ratio: 1 });
      await showOnMap(page).tap();
      await expect(tab(page, '지도')).toHaveAttribute('aria-current', 'page');
      await expect(sheet(page)).toBeVisible();
    },
  );

test(
  'UC-MAP-002-E4 권역 조회가 실패하면 랭킹에서 다시 시도한다',
  uc('UC-MAP-002-E4'),
  async ({ page }) => {
    // 백엔드는 이 장애를 만들 수 없어 이 요청만 바꾼다. 다시 시도할 때는 실제 응답이다.
    const zone = `**/api/v1/map/zones/${ZONE.id}`;
    await page.route(zone, (route) => route.fulfill({ status: 500 }));
    await openRanking(page);
    await row(page).tap();
    const retry = page.getByRole('button', { name: '권역 다시 시도' });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect(sheet(page)).toHaveCount(0);
    await page.unroute(zone);
    await retry.tap();
    await expect(sheet(page)).toBeVisible();
    await expect(showOnMap(page)).toBeVisible();
  },
);
