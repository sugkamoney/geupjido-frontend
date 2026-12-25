import { expect, test } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  dimmed,
  expectCounts,
  expectRound,
  isCompact,
  names,
  openGeneralWithGame,
  shownNames,
  skip,
  skipAndAdvance,
  skipButton,
  tiers,
} from '../helpers/worldcup';

test(
  'UC-WC-004 잘 모르겠어요로 넘기면 담기지 않고 다음 판으로 간다',
  uc('UC-WC-004'),
  async ({ page, isMobile }) => {
    // 넘긴 뒤 피드백 구간에서 흐림이 없는지를 봐야 한다. 시계를 멈춰 다음 판 전환 전에 확인한다
    // (멈추지 않으면 toHaveCount(0)가 재시도 중 다음 판으로 넘어간 화면에서 통과해 회귀를 놓친다).
    await page.clock.install();
    const game = await openGeneralWithGame(page, isMobile);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1_000);
    await skip(page);
    await expect(tiers(page)).toHaveCount(2);
    await expect(dimmed(page)).toHaveCount(0);
    await expectCounts(page, { picks: 0, set: 1 });
    if (isCompact(page))
      await expect(page.locator('.worldcup-picks-feedback')).toHaveText(
        '넘긴 판은 담기지 않아요',
      );
    // 아직 전환 전: 같은 판에서 급지 공개·흐림 없음이 확인됐다.
    await expectRound(page, game.matchups[0]);
    await page.clock.resume();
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
    await skipButton(page).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(names(page)).toHaveText(before);
  },
);
