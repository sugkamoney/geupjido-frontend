import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import {
  cards,
  dialog,
  expectRound,
  openGeneralWithGame,
  shownNames,
  skip,
  skipAndAdvance,
} from '../helpers/worldcup';

test(
  'UC-WC-004 잘 모르겠어요로 넘기면 담기지 않고 다음 판으로 간다',
  uc('UC-WC-004'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    await skip(page);
    const play = dialog(page);
    await expect(play.locator('[aria-label^="권역 급지"]')).toHaveCount(2);
    await expect(play.locator('.worldcup-card[data-dimmed=true]')).toHaveCount(
      0,
    );
    await expect(play.getByText('아직 담긴 선택이 없어요')).toBeVisible();
    await expect(play.locator('.worldcup-picks-feedback')).toHaveText(
      '넘긴 판은 담기지 않아요',
    );
    await expectRound(page, game.matchups[1]);
  },
);

test(
  'UC-WC-004-E1 연달아 넘겨도 매번 다음 판으로 간다',
  uc('UC-WC-004-E1'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    for (let round = 1; round <= 3; round++) {
      await skipAndAdvance(page);
      await expectRound(page, game.matchups[round]);
    }
  },
);

test(
  'UC-WC-004-E2 넘기기 요청이 500이면 다음 판이 생기지 않는다',
  uc('UC-WC-004-E2'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    const before = await shownNames(page);
    await page.route(
      '**/api/v1/worldcup/games/current/rounds/*/skip',
      (route) =>
        route.fulfill({
          status: 500,
          json: { code: 'INTERNAL', message: 'x' },
        }),
    );
    await page.getByRole('button', { name: '잘 모르겠어요' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(cards(page).locator('h3')).toHaveText(before);
  },
);
