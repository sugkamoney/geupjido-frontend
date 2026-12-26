import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { AFTER_MIDNIGHT, BEFORE_MIDNIGHT, syncClock } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  expectRound,
  openGeneral,
  openGeneralSettled,
  openGeneralWithGame,
  openZoneDetail,
  pick,
  readZones,
  skipAndAdvance,
  waitForPlaySettled,
} from '../helpers/worldcup';
import { passIntroduction } from '../../helpers/worldcup-ui';

// 내 선택 지도(1101px 이상). 값은 서버 응답과 화면이 같은지 본다.
// 격리 백엔드의 가상 권역은 경계 파일에 없어 지도에 그려지지 않는다. 권역은 기록에서 눌러 연다.
// 색과 지도 누르기는 fixture E2E와 단위 테스트가 본다.

type HistoryItem = {
  matchType: 'CROSS_ZONE' | 'WITHIN_ZONE';
  left: { complexId: string; name: string; zoneId: string; zoneName: string };
  right: { complexId: string; name: string; zoneId: string; zoneName: string };
  selectedComplexId: string;
};
type HistoryPage = {
  items: HistoryItem[];
  totalCount: number;
  totalPages: number;
};
const HISTORY = '/api/v1/worldcup/selections/history';
const MAP = '/api/v1/worldcup/selections/map';

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, '1101px 이상 새 창의 화면');
});

const mapButton = (page: Page) =>
  page.getByRole('button', { name: '내 선택 지도', exact: true });
const records = (page: Page) => page.locator('.wcs-record');
const title = (page: Page, name: string) =>
  page
    .getByRole('region', { name: '비교 기록' })
    .getByRole('heading', { name, exact: true });

async function readHistory(page: Page, pageNumber: number) {
  const res = await page.request.get(`${HISTORY}?page=${pageNumber}`);
  expect(res.ok()).toBe(true);
  return (await res.json()) as HistoryPage;
}

/** 화면의 기록이 응답과 같은 순서·단지·고른 쪽인지 확인한다. */
async function expectRecords(page: Page, items: HistoryItem[]) {
  await expect(records(page)).toHaveCount(items.length);
  for (const [index, item] of items.entries()) {
    const record = records(page).nth(index);
    await expect(record.locator('.wcs-name b')).toHaveText([
      item.left.name,
      item.right.name,
    ]);
    const picked =
      item.left.complexId === item.selectedComplexId ? item.left : item.right;
    await expect(record.locator('[data-picked=true] .wcs-name b')).toHaveText(
      picked.name,
    );
  }
}

test(
  'UC-WC-017 판을 고른 뒤 내 선택 지도를 열면 그 판이 비교 기록 맨 위에 있고 하던 판으로 돌아온다',
  uc('UC-WC-017'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectRound(page, game.matchups[1]);
    expect((await pick(page, 1)).ok()).toBe(true);
    await expectRound(page, game.matchups[2]);
    await mapButton(page).click();
    await expect(title(page, '비교 기록 2')).toBeVisible();
    const [first, second] = game.matchups;
    await expectRecords(page, [
      {
        ...second,
        matchType: second.type,
        selectedComplexId: second.right.complexId,
      },
      {
        ...first,
        matchType: first.type,
        selectedComplexId: first.left.complexId,
      },
    ] as unknown as HistoryItem[]);
    await page.getByRole('button', { name: '비교 계속하기' }).click();
    await expectRound(page, game.matchups[2]);
  },
);

test(
  'UC-WC-017-E1 넘긴 판과 권역 단지 비교는 비교 기록에 없다',
  uc('UC-WC-017-E1'),
  async ({ page, isMobile }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openGeneral(page, isMobile);
    await skipAndAdvance(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await passIntroduction(page);
    await waitForPlaySettled(page);
    expect((await pick(page, 0)).ok()).toBe(true);
    await mapButton(page).click();
    await expect(title(page, '비교 기록 0')).toBeVisible();
    await expect(records(page)).toHaveCount(0);
  },
);

test(
  'UC-WC-017-E2 기록에서 권역을 열면 그 권역이 다른 권역과 붙은 판만 보인다',
  uc('UC-WC-017-E2'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 10);
    await openGeneralSettled(page, isMobile);
    await mapButton(page).click();
    await expect(title(page, '비교 기록 10')).toBeVisible();
    // 한 쪽이 모두 같은 권역 판일 수 있어 다른 권역 판이 있는 쪽까지 넘긴다.
    let opened: HistoryItem | undefined;
    for (let number = 1; !opened; number++) {
      const { items, totalPages } = await readHistory(page, number);
      await expectRecords(page, items);
      const index = items.findIndex((item) => item.matchType === 'CROSS_ZONE');
      if (index < 0) {
        expect(number, '다른 권역 판이 있어야 함').toBeLessThan(totalPages);
        await page.getByRole('button', { name: '다음', exact: true }).click();
        continue;
      }
      opened = items[index];
      const { left, right, selectedComplexId } = opened;
      const zone = left.complexId === selectedComplexId ? left : right;
      const response = page.waitForResponse((r) => {
        const url = new URL(r.url());
        return (
          url.pathname === HISTORY &&
          url.searchParams.get('zoneId') === zone.zoneId
        );
      });
      await records(page).nth(index).click();
      const history = (await (await response).json()) as HistoryPage;
      expect(history.totalCount).toBeGreaterThan(0);
      for (const item of history.items) {
        expect(item.matchType).toBe('CROSS_ZONE');
        expect([item.left.zoneId, item.right.zoneId]).toContain(zone.zoneId);
      }
      await expect(
        title(page, `${zone.zoneName} 기록 ${history.totalCount}`),
      ).toBeVisible();
      await expectRecords(page, history.items);
    }
    await page.getByRole('button', { name: '전체 기록 보기' }).click();
    await expect(title(page, '비교 기록 10')).toBeVisible();
  },
);

test(
  'UC-WC-017-E3 전날 고른 판은 한국 자정이 지난 뒤에도 비교 기록에 있다',
  uc('UC-WC-017-E3'),
  async ({ page, isMobile }) => {
    await syncClock(page, BEFORE_MIDNIGHT, { install: true });
    await page.goto('/');
    await setProgress(page, 3);
    await syncClock(page, AFTER_MIDNIGHT);
    await openGeneralSettled(page, isMobile);
    await mapButton(page).click();
    await expect(title(page, '비교 기록 3')).toBeVisible();
    await expect(records(page)).toHaveCount(3);
    for (const record of await records(page).all())
      await expect(record).toContainText('어제');
  },
);

test(
  'UC-WC-017-E4 60판을 마치면 결과에서 지도를 열 수 있고 이어 하기는 눌리지 않는다',
  uc('UC-WC-017-E4'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
    await openGeneralSettled(page, isMobile);
    await page.getByRole('button', { name: '내 급지 감각 보기' }).click();
    // 진행판에도 같은 버튼이 있다. 여기서는 결과 화면의 버튼을 누른다.
    await page
      .locator('.wcw-button')
      .filter({ hasText: '내 선택 지도' })
      .click();
    await expect(title(page, '비교 기록 60')).toBeVisible();
    await expect(
      page.getByRole('button', { name: '내일 다시 할 수 있어요' }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: '비교 계속하기' }),
    ).toHaveCount(0);
  },
);

test(
  'UC-WC-017-E5 지도 조회가 실패해도 기록을 볼 수 있고 지도만 다시 시도한다',
  uc('UC-WC-017-E5'),
  async ({ page, isMobile }) => {
    const fail = (url: URL) => url.pathname === MAP;
    await page.route(fail, (route) =>
      route.fulfill({ status: 500, json: { code: 'INTERNAL', message: 'x' } }),
    );
    await openGeneral(page, isMobile);
    expect((await pick(page, 0)).ok()).toBe(true);
    await mapButton(page).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
    await expect(records(page)).toHaveCount(1);
    await page.unroute(fail);
    let histories = 0;
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === HISTORY) histories++;
    });
    const again = page.waitForResponse(
      (r) => new URL(r.url()).pathname === MAP,
    );
    await page.getByRole('button', { name: '다시 시도', exact: true }).click();
    expect((await again).ok()).toBe(true);
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0);
    await expect(records(page)).toHaveCount(1);
    expect(histories, '기록은 다시 읽지 않아야 함').toBe(0);
  },
);
