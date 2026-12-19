import { expect, type Page, type Response } from '@playwright/test';

// 실제 앱(`/`) + 로컬 백엔드에서 월드컵을 조작하는 helper. 선택자는 프런트 코드에서, 기대값은 카탈로그에서 온다.

export type CardRecord = { complexId: string; name: string; zoneName: string };
export type MatchupRecord = {
  roundNumber: number;
  type: 'CROSS_ZONE' | 'WITHIN_ZONE';
  left: CardRecord;
  right: CardRecord;
};
export type GameRecord = {
  matchups: MatchupRecord[];
  nextRoundNumber: number | null;
  completed: boolean;
};

const GAME_PATH = /\/api\/v1\/worldcup\/(zones\/[^/]+\/)?games(\/current)?$/;

export const dialog = (page: Page) =>
  page.getByRole('dialog', { name: '어디 살고 싶으세요?' });
export const cards = (page: Page) => page.locator('.worldcup-card');

/** 대진 창이 불러오기(loading)를 끝낼 때까지 기다린다. 열자마자 '없음' 단언이 로딩 화면에서 통과하지 않게 한다. */
export async function waitForPlaySettled(page: Page) {
  const play = page.locator('.worldcup-play');
  await expect(play).toBeVisible();
  await expect(play).not.toHaveAttribute('data-phase', 'loading');
}

/** 게임 시작·재조회 응답(성공)을 기다린다. 이 helper를 조작 전에 호출해 둔다. */
export function nextGameResponse(page: Page): Promise<Response> {
  return page.waitForResponse(
    (r) => GAME_PATH.test(new URL(r.url()).pathname) && r.ok(),
  );
}

/** 레일 '월드컵'으로 일반 월드컵을 연다. 데스크톱은 타임라인 패널의 [월드컵 시작]을 거친다. */
export async function openGeneral(
  page: Page,
  isMobile: boolean,
  { start = true } = {},
): Promise<void> {
  if (page.url() === 'about:blank') await page.goto('/');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  if (!isMobile)
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
  if (!start) return;
  const intro = page.getByRole('button', { name: '시작하기', exact: true });
  if (await intro.isVisible()) await intro.click();
  await expect(cards(page)).toHaveCount(2);
}

/** 일반 월드컵을 열고 그때 받은 게임 응답을 돌려준다. */
export async function openGeneralWithGame(
  page: Page,
  isMobile: boolean,
): Promise<GameRecord> {
  const response = nextGameResponse(page);
  await openGeneral(page, isMobile);
  return (await (await response).json()) as GameRecord;
}

/** 화면 두 카드의 단지명(aria-label 끝부분과 h3). */
export async function shownNames(page: Page): Promise<string[]> {
  return cards(page).locator('h3').allTextContents();
}

export async function expectRound(page: Page, matchup: MatchupRecord) {
  await expect(cards(page).locator('h3')).toHaveText([
    matchup.left.name,
    matchup.right.name,
  ]);
}

/** 판 확정 PUT 응답을 기다린다. */
export function nextDecision(page: Page, kind: 'vote' | 'skip') {
  return page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' &&
      new URL(r.url()).pathname.endsWith(`/${kind}`),
  );
}

export async function pick(page: Page, index: 0 | 1) {
  const decided = nextDecision(page, 'vote');
  await cards(page).nth(index).getByRole('button').click();
  return decided;
}

export async function skip(page: Page) {
  const decided = nextDecision(page, 'skip');
  await page.getByRole('button', { name: '잘 모르겠어요' }).click();
  return decided;
}

/** 지금 판을 넘기고 다음 판 카드가 바뀔 때까지 기다린다. */
export async function skipAndAdvance(page: Page) {
  const before = await shownNames(page);
  await skip(page);
  await expect
    .poll(async () => (await shownNames(page)).join('|'), { timeout: 5_000 })
    .not.toBe(before.join('|'));
}

/** 같은 브라우저 쿠키로 오늘 일반 월드컵 진행을 읽는다. */
export async function readProgress(
  page: Page,
): Promise<{ completedRounds: number }> {
  const res = await page.request.get('/api/v1/worldcup/progress');
  expect(res.ok()).toBe(true);
  return res.json();
}

export type ZoneOption = {
  zoneId: string;
  cityName: string;
  zoneName: string;
  canStart: boolean;
  activeComplexCount: number;
};

export async function readZones(page: Page): Promise<ZoneOption[]> {
  const res = await page.request.get('/api/v1/worldcup/zones');
  expect(res.ok()).toBe(true);
  return res.json();
}

/** 지역 검색으로 권역 상세를 연다. */
export async function openZoneDetail(page: Page, zoneName: string) {
  if (page.url() === 'about:blank') await page.goto('/');
  await page.getByRole('combobox', { name: '지역 검색' }).fill(zoneName);
  await page
    .getByRole('option', { name: new RegExp(zoneName) })
    .first()
    .click();
  await expect(
    page.getByRole('heading', { name: zoneName, exact: true }),
  ).toBeVisible();
}

/**
 * 일반 월드컵 창을 열고(처음이면 설명의 [시작하기]까지) 불러오기가 끝날 때까지 기다린다.
 * 대진이 없는 상태(한도 안내 등)도 다루므로 카드 수는 확인하지 않는다.
 * reopen: 창을 닫은 직후 다시 연다(데스크톱은 열려 있는 타임라인 패널의 [월드컵 시작]만 누른다).
 */
export async function openGeneralSettled(
  page: Page,
  isMobile: boolean,
  { reopen = false } = {},
) {
  if (reopen)
    await page
      .getByRole('button', {
        name: isMobile ? '월드컵' : '월드컵 시작',
        exact: true,
      })
      .click();
  else await openGeneral(page, isMobile, { start: false });
  const intro = page.getByRole('button', { name: '시작하기', exact: true });
  const play = page.locator('.worldcup-play');
  await expect(intro.or(play).first()).toBeVisible();
  if (await intro.isVisible()) await intro.click();
  await waitForPlaySettled(page);
}

/** 일반 월드컵 게임 시작(POST /games) 응답을 상태와 상관없이 기다린다. */
export function nextStartResponse(page: Page): Promise<Response> {
  return page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === '/api/v1/worldcup/games',
  );
}
