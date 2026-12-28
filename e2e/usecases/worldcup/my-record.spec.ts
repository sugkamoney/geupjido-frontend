import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { AFTER_MIDNIGHT, BEFORE_MIDNIGHT, syncClock } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  cards,
  close,
  expectRound,
  isScreen,
  openGeneralWithGame,
  openZoneDetail,
  pick,
  readZones,
  skipAndAdvance,
  waitForPlaySettled,
  type GameRecord,
} from '../helpers/worldcup';
import { passIntroduction } from '../../helpers/worldcup-ui';

// 내 기록. 1101px 이상은 레일의 패널, 휴대폰은 탭 화면이다. 이름·번호·판 수는 서버 응답과 화면이 같은지 본다.
// 격리 백엔드는 발행 일정이 꺼져 있어 `다음 반영`이 늘 `–`다. 시각의 모양은 단위 테스트가 본다.

type MyRecord = {
  displayName: string | null;
  displayNumber: string | null;
  totalCompletedRounds: number;
  todayCompletedRounds: number;
  todayRemainingRounds: number;
  latestSixtyRoundResultDate: string | null;
};
const ME = '/api/v1/worldcup/me';

const menu = (page: Page) =>
  page.getByRole('button', { name: '내 기록', exact: true });
const panel = (page: Page) =>
  page.getByRole('region', { name: '내 기록 패널', exact: true });
const resultTile = (page: Page) =>
  panel(page).getByRole('button', { name: /^60판 결과/ });
const mapTile = (page: Page) =>
  panel(page).getByRole('button', { name: /^내 선택 지도/ });
const play = (page: Page, name = '비교 계속하기') =>
  panel(page).getByRole('button', { name, exact: true });
/** 월드컵에서 내 기록으로 돌아온다. PC는 창을 닫으면 패널이 열린 채고, 휴대폰은 탭을 누른다. */
async function backToRecord(page: Page) {
  if (isScreen(page)) await menu(page).click();
  else await close(page);
  await expect(panel(page)).toBeVisible();
}
/** 처음으로 내 기록을 연다. PC는 월드컵 창을 닫고 레일의 메뉴를 누른다. */
async function openRecord(page: Page) {
  if (!isScreen(page)) await close(page);
  await menu(page).click();
}

async function readRecord(page: Page) {
  const res = await page.request.get(ME);
  expect(res.ok()).toBe(true);
  return (await res.json()) as MyRecord;
}

/** 패널의 판 수가 서버 응답과 같고, 그 응답이 기대한 판 수인지 본다. */
async function expectRounds(page: Page, total: number, today: number) {
  await expect(panel(page).getByText(`${today} / 60판`)).toBeVisible();
  const record = await readRecord(page);
  expect(record).toMatchObject({
    totalCompletedRounds: total,
    todayCompletedRounds: today,
    todayRemainingRounds: 60 - today,
  });
  await expect(panel(page).locator('dl')).toContainText(`누적 비교${total}판`);
  await expect(panel(page).locator('dl')).toContainText(
    `오늘 남은 판${60 - today}판`,
  );
  return record;
}

/**
 * 제품 API로 오늘 60판을 고른다. `setProgress`는 전날 기록까지 지우고 새로 만들어
 * 여러 날의 누적을 볼 때 쓸 수 없다.
 */
async function playDay(page: Page) {
  const games = '/api/v1/worldcup/games';
  for (let count = 0; count < 6; count++) {
    const started = await page.request.post(games);
    expect(started.ok()).toBe(true);
    const { matchups } = (await started.json()) as GameRecord;
    for (const { roundNumber, left } of matchups) {
      const voted = await page.request.put(
        `${games}/current/rounds/${roundNumber}/vote`,
        { data: { selectedComplexId: left.complexId } },
      );
      expect(voted.ok()).toBe(true);
    }
  }
}

/** 결과 창을 열어 설명의 날짜를 보고 닫는다. */
async function expectResultOf(page: Page, day: string) {
  await resultTile(page).click();
  const dialog = page.getByRole('dialog', { name: '내 급지 감각' });
  await expect(
    dialog.getByText(`${day} 1~60판에서 고른 단지를 토대로 분석했어요.`),
  ).toBeVisible();
  await page
    .getByRole('button', {
      name: isScreen(page) ? '60판 결과 닫기' : '내 기록 창 닫기',
    })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(resultTile(page)).toBeFocused();
}

test(
  'UC-WC-018 고르고 넘긴 판이 내 기록에 있고 하던 판부터 이어서 한다',
  uc('UC-WC-018'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectRound(page, game.matchups[1]);
    await skipAndAdvance(page);
    await expectRound(page, game.matchups[2]);
    await openRecord(page);
    const record = await expectRounds(page, 2, 2);
    await expect(
      panel(page).getByRole('heading', { name: record.displayName! }),
    ).toBeVisible();
    await expect(
      panel(page).getByText(`#${record.displayNumber}, 익명 참여 중`),
    ).toBeVisible();
    await expect(resultTile(page)).toContainText('58판 후 열림');
    await expect(resultTile(page)).toBeDisabled();

    await play(page).click();
    await expectRound(page, game.matchups[2]);
    expect((await pick(page, 1)).ok()).toBe(true);
    await backToRecord(page);
    await expectRounds(page, 3, 3);
    // 휴대폰은 누른 탭에 포커스가 있다.
    await expect(isScreen(page) ? menu(page) : play(page)).toBeFocused();
  },
);

test(
  'UC-WC-018-E1 처음 온 방문자는 0판을 보고 여기서 월드컵을 시작한다',
  uc('UC-WC-018-E1'),
  async ({ page }) => {
    await page.goto('/');
    await menu(page).click();
    const record = await expectRounds(page, 0, 0);
    expect(record).toMatchObject({ displayName: null, displayNumber: null });
    await expect(
      panel(page).getByText('월드컵을 시작하면 이름이 생겨요'),
    ).toBeVisible();
    await expect(resultTile(page)).toContainText('60판 후 열림');
    await play(page).click();
    await passIntroduction(page);
    await expect(cards(page)).toHaveCount(2);
    await backToRecord(page);
    // 게임을 시작하면 이름이 생긴다.
    await expect(
      panel(page).getByText('월드컵을 시작하면 이름이 생겨요'),
    ).toHaveCount(0);
    const { displayName } = await readRecord(page);
    await expect(
      panel(page).getByRole('heading', { name: displayName! }),
    ).toBeVisible();
  },
);

test(
  'UC-WC-018-E2 권역 단지 비교는 누적과 오늘 판 수에 들어가지 않는다',
  uc('UC-WC-018-E2'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await passIntroduction(page);
    await waitForPlaySettled(page);
    expect((await pick(page, 0)).ok()).toBe(true);
    await openRecord(page);
    const { displayName } = await expectRounds(page, 0, 0);
    expect(displayName, '비교를 시작했으니 이름은 있어야 함').toBeTruthy();
  },
);

test(
  'UC-WC-018-E3 60판을 마치면 결과를 열 수 있고 이어 하기는 눌리지 않는다',
  uc('UC-WC-018-E3'),
  async ({ page }) => {
    await syncClock(page, BEFORE_MIDNIGHT, { install: true });
    await page.goto('/');
    await setProgress(page, 60);
    await menu(page).click();
    const record = await expectRounds(page, 60, 60);
    expect(record.latestSixtyRoundResultDate).toBe('2026-12-15');
    await expect(resultTile(page)).toHaveText(/결과\s*열기$/);
    await expect(play(page, '내일 다시 할 수 있어요')).toBeDisabled();
    await expect(play(page)).toHaveCount(0);
    await expectResultOf(page, '12월 15일');
  },
);

test(
  'UC-WC-018-E4 자정이 지나면 어제 결과를 어제 날짜로 연다',
  uc('UC-WC-018-E4'),
  async ({ page }) => {
    await syncClock(page, BEFORE_MIDNIGHT, { install: true });
    await page.goto('/');
    await setProgress(page, 60);
    await syncClock(page, AFTER_MIDNIGHT);
    await menu(page).click();
    await expectRounds(page, 60, 0);
    await expect(resultTile(page)).toContainText('어제 결과 열기');
    await expect(play(page)).toBeEnabled();
    await expectResultOf(page, '12월 15일');
  },
);

test(
  'UC-WC-018-E5 다음 날 다시 60판을 마치면 결과가 그날 것으로 바뀐다',
  uc('UC-WC-018-E5'),
  async ({ page }) => {
    await syncClock(page, BEFORE_MIDNIGHT, { install: true });
    await page.goto('/');
    await setProgress(page, 60);
    await syncClock(page, AFTER_MIDNIGHT);
    await playDay(page);
    await menu(page).click();
    await expectRounds(page, 120, 60);
    await expect(resultTile(page)).toHaveText(/결과\s*열기$/);
    await expect(resultTile(page)).not.toContainText('어제');
    await expectResultOf(page, '12월 16일');
  },
);

test(
  'UC-WC-018-E6 내 기록에서 내 선택 지도를 열고 닫으면 패널로 돌아온다',
  uc('UC-WC-018-E6'),
  async ({ page }) => {
    await page.goto('/');
    await setProgress(page, 3);
    await menu(page).click();
    await mapTile(page).click();
    // PC는 창, 휴대폰은 탭 안의 화면이다.
    const map = page.locator('.wcs');
    await expect(
      map.getByRole('heading', { name: '비교 기록 3', exact: true }),
    ).toBeVisible();
    await expect(map.locator('.wcs-record')).toHaveCount(3);
    await expect(
      map.getByRole('button', { name: '비교 계속하기' }),
    ).toHaveCount(0);
    if (isScreen(page))
      await page.getByRole('button', { name: '내 기록으로 돌아가기' }).click();
    else await page.keyboard.press('Escape');
    await expect(map).toHaveCount(0);
    await expect(mapTile(page)).toBeFocused();
  },
);

test(
  'UC-WC-018-E7 내 기록 조회가 실패해도 월드컵을 시작할 수 있고 다시 시도한다',
  uc('UC-WC-018-E7'),
  async ({ page }) => {
    const fail = (url: URL) => url.pathname === ME;
    await page.route(fail, (route) =>
      route.fulfill({
        status: 500,
        json: { code: 'INTERNAL', message: 'x' },
      }),
    );
    await page.goto('/');
    await menu(page).click();
    await expect(panel(page).getByRole('alert')).toBeVisible();
    await play(page).click();
    await passIntroduction(page);
    await expect(cards(page)).toHaveCount(2);
    expect((await pick(page, 0)).ok()).toBe(true);
    await backToRecord(page);
    await expect(panel(page).getByRole('alert')).toBeVisible();
    await page.unroute(fail);
    await panel(page).getByRole('button', { name: '다시 시도' }).click();
    await expectRounds(page, 1, 1);
    await expect(panel(page).getByRole('alert')).toHaveCount(0);
  },
);

test(
  'UC-WC-018-E8 모바일은 탭 바의 내 기록에서 같은 내용을 본다',
  uc('UC-WC-018-E8'),
  async ({ page, isMobile }) => {
    test.skip(!isMobile, '모바일의 탭 화면');
    await page.goto('/');
    await setProgress(page, 60);
    await menu(page).click();
    await expect(menu(page)).toHaveAttribute('aria-current', 'page');
    const record = await expectRounds(page, 60, 60);
    await expect(
      panel(page).getByRole('heading', { name: record.displayName! }),
    ).toBeVisible();
    await expect(
      panel(page).getByRole('button', { name: /닫기$/ }),
    ).toHaveCount(0);
    // 연 것은 휴대폰의 뒤로 가기로 닫히고 내 기록이 그대로 남는다.
    await resultTile(page).click();
    const sheet = page.getByRole('dialog', { name: '내 급지 감각' });
    await expect(sheet.locator('.wcr-card')).toBeVisible();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await mapTile(page).click();
    await expect(page.locator('.wcs-record').first()).toBeVisible();
    await expect(menu(page)).toBeVisible();
    await page.goBack();
    await expect(page.locator('.wcs')).toHaveCount(0);
    await expect(resultTile(page)).toBeVisible();
  },
);
