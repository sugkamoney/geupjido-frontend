import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { uc } from '../helpers/uc';
import {
  cards,
  expectRound,
  isCompact,
  nextStartResponse,
  openGeneral,
  openGeneralSettled,
  pick,
  type GameRecord,
} from '../helpers/worldcup';

// 30판 결과. 값은 서버가 계산하므로 응답과 화면이 같은지만 본다. 1100px 이하에는 결과 화면이 없다.

type ThirtyResult = {
  selectedRounds: number;
  skippedRounds: number;
  comparableRounds: number;
  alignedRounds: number;
  differentRounds: number;
  sameZoneRounds: number;
  sameTierRounds: number;
  state: 'READY' | 'INSUFFICIENT' | 'NO_COMPARABLE' | 'ALL_SKIPPED';
  tendency: 'ALIGNED' | 'MIXED' | 'DIFFERENT' | null;
  alignedPercent: number | null;
};
const RESULT = '/api/v1/worldcup/results/30';
const TITLE = {
  ALIGNED: '급지 순서와 같은 쪽을 주로 골랐어요',
  MIXED: '급지 순서와 같은 쪽도, 다른 쪽도 골랐어요',
  DIFFERENT: '급지 순서와 다른 쪽을 주로 골랐어요',
};

const heading = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('heading', { name, exact: true });
const card = (page: Page) => page.locator('.wcr-card');
const more = (page: Page) =>
  page.getByRole('button', { name: '10판 더 비교하기', exact: true });

/** 29판을 마친 방문자가 30번째 판에서 왼쪽을 고른다. */
async function pickThirtieth(page: Page, isMobile: boolean) {
  await page.goto('/');
  await setProgress(page, 29);
  await openGeneral(page, isMobile);
  expect((await pick(page, 0)).ok()).toBe(true);
}

async function expectFirstRound(
  page: Page,
  started: ReturnType<typeof nextStartResponse>,
) {
  const game = (await (await started).json()) as GameRecord;
  expect(game.nextRoundNumber).toBe(1);
  await expectRound(page, game.matchups[0]);
}

test(
  'UC-WC-011 30판째를 고르면 30판 결과가 보인다(1100px 이하는 바로 다음 대진)',
  uc('UC-WC-011'),
  async ({ page, isMobile }) => {
    if (isMobile) {
      const started = nextStartResponse(page);
      await pickThirtieth(page, isMobile);
      await expectFirstRound(page, started);
      expect(isCompact(page)).toBe(true);
      await expect(heading(page, '30판 결과')).toHaveCount(0);
      return;
    }
    const response = page.waitForResponse(
      (r) => new URL(r.url()).pathname === RESULT,
    );
    await pickThirtieth(page, isMobile);
    const res = await response;
    expect(res.status()).toBe(200);
    const result = (await res.json()) as ThirtyResult;
    await expect(heading(page, '30판 결과')).toBeVisible();
    // 제어 API는 모두 왼쪽을 고르므로 비교한 판이 있다. 판이 모자란 모양은 fixture E2E가 본다.
    expect(result.state, '비교한 판이 10판 이상이어야 함').toBe('READY');
    await expect(heading(page, TITLE[result.tendency!])).toBeVisible();
    await expect(card(page).locator('.wcr-house strong')).toHaveText(
      `${Math.round(result.alignedPercent!)}%`,
    );
    await expect(card(page).locator('dd')).toHaveText([
      `${result.alignedRounds}판`,
      `${result.differentRounds}판`,
      `${30 - result.comparableRounds}판`,
    ]);
    const started = nextStartResponse(page);
    await more(page).click();
    await expectFirstRound(page, started);
  },
);

test(
  'UC-WC-011-E1 29판에서는 결과가 409이고 결과 화면이 보이지 않는다',
  uc('UC-WC-011-E1'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 29);
    const res = await page.request.get(RESULT);
    expect(res.status()).toBe(409);
    expect(((await res.json()) as { code: string }).code).toBe(
      'RESULT_NOT_READY',
    );
    await openGeneral(page, isMobile);
    await expect(heading(page, '30판 결과')).toHaveCount(0);
  },
);

test(
  'UC-WC-011-E2 30판 결과를 본 뒤 닫고 다시 열면 바로 다음 대진이 보인다',
  uc('UC-WC-011-E2'),
  async ({ page, isMobile }) => {
    test.skip(isMobile, '1101px 이상 새 창의 동작');
    await pickThirtieth(page, isMobile);
    await expect(card(page)).toBeVisible();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    const started = nextStartResponse(page);
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expectFirstRound(page, started);
    await expect(heading(page, '30판 결과')).toHaveCount(0);
  },
);

test(
  'UC-WC-011-E3 결과 조회가 실패해도 다시 시도하거나 다음 10판으로 갈 수 있다',
  uc('UC-WC-011-E3'),
  async ({ page, isMobile }) => {
    test.skip(isMobile, '1101px 이상 새 창의 동작');
    const fail = (url: URL) => url.pathname === RESULT;
    await page.route(fail, (route) =>
      route.fulfill({ status: 500, json: { code: 'INTERNAL', message: 'x' } }),
    );
    await pickThirtieth(page, isMobile);
    await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await expect(more(page)).toBeEnabled();
    await page.unroute(fail);
    await page.getByRole('button', { name: '다시 시도', exact: true }).click();
    await expect(card(page)).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await expect(more(page)).toBeEnabled();
  },
);
