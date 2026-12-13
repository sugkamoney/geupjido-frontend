import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import {
  cards,
  expectRound,
  nextGameResponse,
  openGeneral,
  openGeneralWithGame,
  openZoneDetail,
  pick,
  readProgress,
  readZones,
  skipAndAdvance,
  type GameRecord,
} from '../helpers/worldcup';

test(
  'UC-WC-005 새로고침 뒤 다시 열면 저장된 다음 판부터 이어간다',
  uc('UC-WC-005'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    for (const index of [0, 1] as const) {
      await pick(page, index);
      await expect(
        page.locator('.worldcup-card[data-picked=true]'),
      ).toHaveCount(0);
    }
    await skipAndAdvance(page);
    await expectRound(page, game.matchups[3]);
    await page.reload();
    await openGeneral(page, isMobile);
    await expectRound(page, game.matchups[3]);
    await expect(page.getByText('아직 담긴 선택이 없어요')).toBeVisible();
  },
);

test(
  'UC-WC-005-E1 쿠키 없는 새 브라우저는 이어하지 않고 새 게임 첫 판을 본다',
  uc('UC-WC-005-E1'),
  async ({ page, browser, baseURL, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    await skipAndAdvance(page);
    const other = await browser.newContext({
      ...test.info().project.use,
      baseURL,
    });
    const fresh = await other.newPage();
    const response = nextGameResponse(fresh);
    await openGeneral(fresh, isMobile);
    const freshGame = (await (await response).json()) as GameRecord;
    expect(freshGame.nextRoundNumber).toBe(1);
    await expectRound(fresh, freshGame.matchups[0]);
    expect(freshGame.matchups[0]).not.toEqual(game.matchups[1]);
    await other.close();
  },
);

test(
  'UC-WC-005-E2 권역 단지 비교 진행과 일반 월드컵 진행은 섞이지 않는다',
  uc('UC-WC-005-E2'),
  async ({ page, isMobile }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    const game = await openGeneralWithGame(page, isMobile);
    await skipAndAdvance(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    const before = await readProgress(page);
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await expect(cards(page)).toHaveCount(2);
    await skipAndAdvance(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    expect((await readProgress(page)).completedRounds).toBe(
      before.completedRounds,
    );
    await openGeneral(page, isMobile);
    await expectRound(page, game.matchups[1]);
  },
);
