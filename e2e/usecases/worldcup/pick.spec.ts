import { expect, test, type Page } from '@playwright/test';
import { uc } from '../helpers/uc';
import {
  cards,
  dialog,
  openGeneralWithGame,
  pick,
  shownNames,
} from '../helpers/worldcup';

type Decision = { roundResult: { available: boolean } | null };

const picked = (page: Page) => page.locator('.worldcup-card[data-picked=true]');

test(
  'UC-WC-003 대진에서 한 곳을 고르면 선택이 확정되고 다음 판으로 넘어간다',
  uc('UC-WC-003'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    const first = game.matchups[0];
    const decision = (await (await pick(page, 0)).json()) as Decision;
    const play = dialog(page);
    await expect(picked(page)).toHaveCount(1);
    await expect(picked(page).getByRole('button')).toHaveText('선택했어요');
    await expect(play.locator('.worldcup-card[data-dimmed=true]')).toHaveCount(
      1,
    );
    await expect(play.locator('[aria-label^="권역 급지"]')).toHaveCount(2);
    if (decision.roundResult?.available === false)
      await expect(play.locator('.worldcup-ratio')).toHaveCount(0);
    await expect(play.getByText('1개의 선택이 담겼어요')).toBeVisible();
    await expect(play.locator('.worldcup-picks-feedback')).toHaveText(
      new RegExp(`^‘${first.left.name}’(을|를) 담았어요$`),
    );
    await expect(cards(page).locator('h3')).toHaveText([
      game.matchups[1].left.name,
      game.matchups[1].right.name,
    ]);
  },
);

test(
  'UC-WC-003-E1 처리 중 다시 눌러도 요청은 한 번만 간다',
  uc('UC-WC-003-E1'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    let puts = 0;
    await page.route(
      '**/api/v1/worldcup/games/current/rounds/*/*',
      async (route) => {
        puts++;
        await new Promise((r) => setTimeout(r, 1_000));
        await route.continue();
      },
    );
    await cards(page).nth(0).getByRole('button').click();
    await cards(page).nth(0).click({ force: true });
    await cards(page).nth(1).click({ force: true });
    await page
      .getByRole('button', { name: '잘 모르겠어요' })
      .click({ force: true });
    await expect(picked(page)).toHaveCount(1);
    expect(puts).toBe(1);
  },
);

/** 대진이 뜬 뒤 가짜 시계를 멈춘다. 이후 선택 응답이 잡는 타이머는 runFor로만 진행된다. */
async function pauseClock(page: Page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1_000);
}

async function expectAdvanceAfter(page: Page, isMobile: boolean, ms: number) {
  await page.clock.install();
  await openGeneralWithGame(page, isMobile);
  await pauseClock(page);
  const decision = (await (await pick(page, 0)).json()) as Decision;
  expect(decision.roundResult?.available, '비율 비공개 판이어야 함').toBe(
    false,
  );
  await expect(picked(page)).toHaveCount(1);
  await page.clock.runFor(ms - 100);
  await expect(picked(page)).toHaveCount(1);
  await page.clock.runFor(200);
  await expect(picked(page)).toHaveCount(0);
}

test(
  'UC-WC-003-E2 비율 비공개 선택 뒤 0.6초에 다음 대진으로 넘어간다',
  uc('UC-WC-003-E2'),
  async ({ page, isMobile }) => {
    await expectAdvanceAfter(page, isMobile, 600);
  },
);

test(
  'UC-WC-003-E4 reduced motion이면 0.6초에 다음 대진으로 넘어간다',
  uc('UC-WC-003-E4'),
  async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expectAdvanceAfter(page, isMobile, 600);
  },
);

test(
  'UC-WC-003-E5 선택 피드백 문구는 2.4초 뒤 평소 문구로 돌아간다',
  uc('UC-WC-003-E5'),
  async ({ page, isMobile }) => {
    await page.clock.install();
    const game = await openGeneralWithGame(page, isMobile);
    await pauseClock(page);
    await pick(page, 0);
    const feedback = page.locator('.worldcup-picks-feedback');
    const message = new RegExp(
      `‘${game.matchups[0].left.name}’(을|를) 담았어요`,
    );
    await expect(feedback).toHaveText(message);
    await page.clock.runFor(2_300);
    await expect(feedback).toHaveText(message);
    await page.clock.runFor(200);
    await expect(feedback).not.toHaveText(message);
    await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
  },
);

test(
  'UC-WC-003-E6 선택 요청이 500이면 선택·담기·다음 판이 생기지 않는다',
  uc('UC-WC-003-E6'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    const before = await shownNames(page);
    await page.route(
      '**/api/v1/worldcup/games/current/rounds/*/vote',
      (route) =>
        route.fulfill({
          status: 500,
          json: { code: 'INTERNAL', message: 'x' },
        }),
    );
    await cards(page).nth(0).getByRole('button').click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(picked(page)).toHaveCount(0);
    await expect(page.getByText('아직 담긴 선택이 없어요')).toBeVisible();
    expect(await shownNames(page)).toEqual(before);
  },
);

test(
  'UC-WC-003-E7 선택 요청이 409면 최신 진행을 다시 불러오고 새 선택으로 세지 않는다',
  uc('UC-WC-003-E7'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    await page.route(
      '**/api/v1/worldcup/games/current/rounds/*/vote',
      (route) =>
        route.fulfill({
          status: 409,
          json: {
            code: 'VOTE_ALREADY_RECORDED',
            message: '이미 선택한 판입니다.',
          },
        }),
    );
    const reload = page.waitForResponse(
      (r) =>
        r.request().method() === 'GET' &&
        new URL(r.url()).pathname.endsWith('/games/current'),
    );
    await cards(page).nth(0).getByRole('button').click();
    await reload;
    await expect(page.getByText('아직 담긴 선택이 없어요')).toBeVisible();
  },
);

test(
  'UC-WC-003-E8 처리 중 닫으면 바로 닫히고 늦은 응답은 My Picks를 바꾸지 않는다',
  uc('UC-WC-003-E8'),
  async ({ page, isMobile }) => {
    await openGeneralWithGame(page, isMobile);
    await page.route(
      '**/api/v1/worldcup/games/current/rounds/*/vote',
      async (route) => {
        await new Promise((r) => setTimeout(r, 2_000));
        await route.continue();
      },
    );
    await cards(page).nth(0).getByRole('button').click();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/api/v1/worldcup/games/current/rounds/*/vote');
    await page
      .getByRole('button', {
        name: isMobile ? '월드컵' : '월드컵 시작',
        exact: true,
      })
      .click();
    await expect(cards(page)).toHaveCount(2);
    await page.waitForTimeout(2_500);
    await expect(page.getByText('아직 담긴 선택이 없어요')).toBeVisible();
  },
);
