import { expect, test, type Page } from '../fixtures';
import {
  expectShared,
  openSixtyResult,
  playButton,
  stubSheet,
} from '../helpers/share';
import { uc } from '../helpers/uc';
import {
  cards,
  close,
  expectRound,
  expectRounds,
  openGeneralWithGame,
  openZoneDetail,
  pick,
  readProgress,
  readZones,
  skip,
  zoneNames,
} from '../helpers/worldcup';
import { passIntroduction } from '../../helpers/worldcup-ui';

// 태블릿의 월드컵 창과 내 기록. 가로 1024×768에서 시작하고 세로는 창 크기를 바꿔 본다.
// 자리와 크기는 fixture E2E(e2e/tablet-worldcup.spec.ts)가 본다.

const PORTRAIT = { width: 768, height: 1024 };
const LANDSCAPE = { width: 1024, height: 768 };

const day = (page: Page) =>
  page.getByRole('complementary', { name: '오늘 진행' });
const recordMenu = (page: Page) =>
  page.getByRole('button', { name: '내 기록', exact: true });
const recordPanel = (page: Page) => page.locator('#shell-record');

test(
  'UC-WC-021 태블릿을 돌려도 하던 판이 그대로이고 내 기록에 판 수가 보인다',
  uc('UC-WC-021'),
  async ({ page }) => {
    const game = await openGeneralWithGame(page, false);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectRound(page, game.matchups[1]);
    expect((await skip(page)).ok()).toBe(true);
    await expectRound(page, game.matchups[2]);
    await expectRounds(page, 2);

    await page.setViewportSize(PORTRAIT);
    await expect(day(page)).toContainText('2 / 60판');
    await expect(day(page)).not.toContainText('2 / 10');
    await expectRound(page, game.matchups[2]);

    await close(page);
    await recordMenu(page).tap();
    await expect(recordPanel(page)).toContainText('2 / 60판');
    await expect(recordPanel(page).locator('dl')).toContainText('누적 비교2판');
    await expect(recordPanel(page).locator('dl')).toContainText(
      '오늘 남은 판58판',
    );
  },
);

test(
  'UC-WC-021-E1 내 선택 지도를 열고 돌려도 그대로이고 하던 판으로 돌아온다',
  uc('UC-WC-021-E1'),
  async ({ page }) => {
    const game = await openGeneralWithGame(page, false);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectRound(page, game.matchups[1]);
    await page.setViewportSize(PORTRAIT);
    await playButton(page, '내 선택 지도').tap();
    const names = page.locator('.wcs-record .wcs-name b');
    const { left, right } = game.matchups[0];
    await expect(names).toHaveText([left.name, right.name]);

    await page.setViewportSize(LANDSCAPE);
    await expect(names).toHaveText([left.name, right.name]);
    await expect(page.locator('.wcs-map > svg')).toBeVisible();
    await playButton(page, '비교 계속하기').tap();
    await expectRound(page, game.matchups[1]);
  },
);

test(
  'UC-WC-021-E2 60판 결과의 [공유하기]가 공유 창에 시작 링크를 넘긴다',
  uc('UC-WC-021-E2'),
  async ({ page }) => {
    await stubSheet(page, 'open');
    const { shareImageAvailable } = await openSixtyResult(page, false);
    await expect(playButton(page, '이미지 저장')).toHaveCount(0);
    await expect(playButton(page, '링크 복사')).toHaveCount(0);
    await expectShared(page, shareImageAvailable);
  },
);

test(
  'UC-WC-021-E2 공유 창이 없으면 이미지 저장과 링크 복사가 보인다',
  uc('UC-WC-021-E2'),
  async ({ page }) => {
    await stubSheet(page, 'missing');
    const { shareImageAvailable } = await openSixtyResult(page, false);
    await expect(playButton(page, '공유하기')).toHaveCount(0);
    await expect(playButton(page, '링크 복사')).toBeVisible();
    await expect(playButton(page, '이미지 저장')).toHaveCount(
      shareImageAvailable ? 1 : 0,
    );
  },
);

test(
  'UC-WC-021-E3 권역 상세가 내 기록을 가렸다가 닫으면 돌아온다',
  uc('UC-WC-021-E3'),
  async ({ page }) => {
    const [zone] = await readZones(page);
    await page.goto('/');
    await recordMenu(page).tap();
    await expect(recordPanel(page)).toContainText('0 / 60판');
    await openZoneDetail(page, zone!.zoneName);
    await expect(recordPanel(page)).toBeHidden();
    await page.getByRole('button', { name: '권역 상세 닫기' }).tap();
    await expect(recordPanel(page)).toBeVisible();
    await expect(recordPanel(page)).toContainText('0 / 60판');
  },
);

test(
  'UC-WC-021-E4 세로의 권역 비교는 10칸을 보이고 오늘 판 수에 들어가지 않는다',
  uc('UC-WC-021-E4'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await page.setViewportSize(PORTRAIT);
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).tap();
    await passIntroduction(page);
    await expect(cards(page)).toHaveCount(2);
    await expect(zoneNames(page)).toHaveText([zone!.zoneName, zone!.zoneName]);
    await expect(day(page)).toContainText(
      `${zone!.zoneName} 단지끼리예요. 하루 60판에서 빠져요.`,
    );
    const cells = day(page).locator('.wcw-cells [data-state]');
    await expect(cells).toHaveCount(10);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expect(
      day(page).locator('.wcw-cells [data-state=picked]'),
    ).toHaveCount(1);
    expect((await readProgress(page)).completedRounds).toBe(0);
  },
);
