import { expect, test, type Page } from '../fixtures';
import { setPairVisitors } from '../helpers/control';
import { uc } from '../helpers/uc';
import {
  answered,
  cards,
  dimmed,
  expectCounts,
  expectRound,
  isCompact,
  openGeneralWithGame,
  pick,
  picked,
  pickers,
  ratios,
  shownNames,
  skipButton,
  tiers,
} from '../helpers/worldcup';

type Decision = {
  roundResult: {
    available: boolean;
    leftPercent?: number | null;
    rightPercent?: number | null;
  } | null;
};

/** 고른 결과를 보여 주는 시간. 새 창은 더 짧다(ac worldcup#3). */
const feedbackTime = (page: Page) =>
  isCompact(page)
    ? { hidden: 600, visible: 1_100 }
    : { hidden: 450, visible: 700 };

/** 대진이 뜬 뒤 가짜 시계를 멈춘다. 이후 선택 응답이 잡는 타이머는 runFor로만 진행된다. */
async function pauseClock(page: Page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1_000);
}

test(
  'UC-WC-003 대진에서 한 곳을 고르면 선택이 확정되고 다음 판으로 넘어간다',
  uc('UC-WC-003'),
  async ({ page, isMobile }) => {
    // 고른 결과는 0.45초만 보일 수 있어 시계를 멈추고 본다.
    await page.clock.install();
    const game = await openGeneralWithGame(page, isMobile);
    const first = game.matchups[0];
    await pauseClock(page);
    const decision = (await (await pick(page, 0)).json()) as Decision;
    await expect(picked(page)).toHaveCount(1);
    await expect(dimmed(page)).toHaveCount(1);
    await expect(tiers(page)).toHaveCount(2);
    expect(decision.roundResult?.available, '첫 선택은 비율 비공개').toBe(
      false,
    );
    await expect(ratios(page)).toHaveCount(0);
    await expectCounts(page, { picks: 1, set: 1 });
    if (!isCompact(page)) {
      await expect(
        page.getByText('아직 고른 사람이 적어서 비율은 안 보여요.'),
      ).toBeVisible();
      await page.clock.resume();
      await expectRound(page, game.matchups[1]);
      return;
    }
    await expect(picked(page).locator('.ui-crown')).toBeVisible();
    // 명세는 ‘{이름}’만 정한다. 판 유형(같은 권역/다른 권역)에 따라 단지명 또는 권역명이 올 수 있으므로
    // 고른(왼쪽) 카드의 두 이름 중 하나인지 본다. 다른 카드 이름이면 실패한다.
    const names = [first.left.name, first.left.zoneName].map((n) =>
      n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    );
    await expect(page.locator('.worldcup-picks-feedback')).toHaveText(
      new RegExp(`^‘(${names.join('|')})’(을|를) 담았어요$`),
    );
    await page.clock.resume();
    await expectRound(page, game.matchups[1]);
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
    await pickers(page).nth(0).click();
    await cards(page).nth(0).click({ force: true });
    await cards(page).nth(1).click({ force: true });
    await skipButton(page).click({ force: true });
    await expect(picked(page)).toHaveCount(1);
    expect(puts).toBe(1);
  },
);

async function expectAdvanceAfter(
  page: Page,
  isMobile: boolean,
  /** 두 화면의 시간이 달라 페이지가 열린 뒤 정한다. */
  time: (page: Page) => number,
  {
    ratioPublic = false,
    otherVisitors = ratioPublic ? 9 : 0,
    whileFeedback,
  }: {
    ratioPublic?: boolean;
    otherVisitors?: number;
    /** 선택 피드백이 보이는 동안(시계 멈춤, 다음 대진 전환 전) 실행할 단언. */
    whileFeedback?: () => Promise<void>;
  } = {},
) {
  await page.clock.install();
  await openGeneralWithGame(page, isMobile);
  // 비율 공개 판: 제어 API로 첫 판 단지 쌍에 다른 방문자 9명(모두 왼쪽)을 넣고, 이 방문자가 오른쪽을 골라
  // 10명이 되면 왼쪽 90%·오른쪽 10%가 공개된다(백엔드 worldcup-e2e-control-api.md).
  // otherVisitors=8이면 이 방문자까지 9명이라 비공개 경계다.
  if (otherVisitors > 0)
    await setPairVisitors(page, otherVisitors, otherVisitors);
  await pauseClock(page);
  const decision = (await (
    await pick(page, otherVisitors > 0 ? 1 : 0)
  ).json()) as Decision;
  expect(
    decision.roundResult?.available,
    ratioPublic ? '비율 공개 판이어야 함' : '비율 비공개 판이어야 함',
  ).toBe(ratioPublic);
  await expect(picked(page)).toHaveCount(1);
  await whileFeedback?.();
  await page.clock.runFor(time(page) - 100);
  await expect(answered(page)).toHaveCount(1);
  await page.clock.runFor(200);
  await expect(answered(page)).toHaveCount(0);
  // 새 창은 고른 카드가 밀려나는 움직임(0.18초)이 남는다.
  await page.clock.runFor(200);
  await expect(picked(page)).toHaveCount(0);
}

test(
  'UC-WC-003-E2 비율 비공개 선택 뒤 0.6초(새 창 0.45초)에 다음 대진으로 넘어간다',
  uc('UC-WC-003-E2'),
  async ({ page, isMobile }) => {
    await expectAdvanceAfter(page, isMobile, (p) => feedbackTime(p).hidden);
  },
);

test(
  'UC-WC-003-E3 비율 공개 선택 뒤 1.1초(새 창 0.7초)에 다음 대진으로 넘어가고 그동안 두 비율 칩(합 100)이 보인다',
  uc('UC-WC-003-E3'),
  async ({ page, isMobile }) => {
    await page.clock.install();
    await openGeneralWithGame(page, isMobile);
    await setPairVisitors(page, 9, 9);
    await pauseClock(page);
    const decision = (await (await pick(page, 1)).json()) as Decision;
    expect(decision.roundResult?.available, '비율 공개 판이어야 함').toBe(true);
    const chips = ratios(page);
    await expect(chips).toHaveCount(2);
    const values = (await chips.allTextContents()).map((t) =>
      Number(t.replace(/[^0-9.]/g, '')),
    );
    expect(values[0] + values[1]).toBe(100);
    expect(values).toEqual([
      decision.roundResult!.leftPercent,
      decision.roundResult!.rightPercent,
    ]);
    await page.clock.runFor(feedbackTime(page).visible - 100);
    await expect(answered(page)).toHaveCount(1);
    await expect(chips).toHaveCount(2);
    await page.clock.runFor(200);
    await expect(answered(page)).toHaveCount(0);
  },
);

test(
  'UC-WC-003-E4 reduced motion이면 비율 공개 판도 0.6초에 다음 대진으로 넘어간다',
  uc('UC-WC-003-E4'),
  async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expectAdvanceAfter(page, isMobile, () => 600, { ratioPublic: true });
  },
);

test(
  'UC-WC-003-E9 방문자가 나를 포함해 9명이면 비율 칩 없이 0.6초(새 창 0.45초)에 다음 대진으로 넘어간다',
  uc('UC-WC-003-E9'),
  async ({ page, isMobile }) => {
    await expectAdvanceAfter(page, isMobile, (p) => feedbackTime(p).hidden, {
      otherVisitors: 8,
      // 전환 뒤에는 칩이 늘 없으므로, 고른 카드가 선택 표시를 보이는 동안 확인한다.
      whileFeedback: () => expect(ratios(page)).toHaveCount(0),
    });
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
    await pickers(page).nth(0).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(picked(page)).toHaveCount(0);
    await expectCounts(page, { picks: 0, set: 0 });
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
    await pickers(page).nth(0).click();
    await reload;
    await expectCounts(page, { picks: 0, set: 0 });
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
    await pickers(page).nth(0).click();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // 지연된 vote 요청은 그대로 두고(unroute하면 대기 중인 handler와 겹쳐 route가 두 번 처리된다) 다시 연다.
    await page
      .getByRole('button', {
        name: isMobile ? '월드컵' : '월드컵 시작',
        exact: true,
      })
      .click();
    await expect(cards(page)).toHaveCount(2);
    await page.waitForTimeout(2_500);
    await expectCounts(page, { picks: 0, set: 0 });
  },
);

test(
  'UC-WC-003-E10 같은 판을 다른 요청이 반대쪽으로 먼저 확정하면 실제 409 뒤 최신 진행을 보이고 담지 않는다',
  uc('UC-WC-003-E10'),
  async ({ page, isMobile }) => {
    const game = await openGeneralWithGame(page, isMobile);
    const first = game.matchups[0];
    // 같은 쿠키의 다른 창이 1판을 오른쪽 단지로 먼저 확정한 상황(실제 제품 API).
    const other = await page.request.put(
      '/api/v1/worldcup/games/current/rounds/1/vote',
      { data: { selectedComplexId: first.right.complexId } },
    );
    expect(other.ok()).toBe(true);
    const decided = await pick(page, 0);
    expect(decided.status()).toBe(409);
    expect(((await decided.json()) as { code: string }).code).toBe(
      'VOTE_ALREADY_RECORDED',
    );
    await expectRound(page, game.matchups[1]);
    await expect(picked(page)).toHaveCount(0);
    // 다른 창이 확정한 판도 서버 기록이라 새 창의 진행판에는 들어간다.
    await expectCounts(page, { picks: 0, set: 1 });
  },
);
