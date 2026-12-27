import { expect, type Page, type Response } from '@playwright/test';
import {
  passIntroduction,
  worldcupUi,
  type WorldcupKind,
} from '../../helpers/worldcup-ui';

// 실제 앱(`/`) + 로컬 백엔드에서 월드컵을 조작하는 helper. 선택자는 프런트 코드에서, 기대값은 카탈로그에서 온다.

export type CardRecord = {
  complexId: string;
  name: string;
  cityName: string;
  zoneName: string;
  zoneTier: number;
  initialTier: number | null;
  households: number;
  approvalYear: number;
  representativeSale: {
    exclusiveAreaSquareMeters: number;
    priceTenThousandWon: number;
    contractDate: string;
  };
};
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

/** 배치 기준은 layout.ts와 같다. 휴대폰은 탭 화면, 768~1100px은 기존 화면, 1101px부터 새 창이다. */
export function kind(page: Page): WorldcupKind {
  const { width, height } = page.viewportSize()!;
  if (width < 768 || (width < 1280 && height <= 500)) return 'screen';
  return width <= 1100 ? 'compact' : 'window';
}
/** 768~1100px의 기존 화면. */
export const isCompact = (page: Page) => kind(page) === 'compact';
/** 휴대폰의 탭 화면. */
export const isScreen = (page: Page) => kind(page) === 'screen';
const ui = (page: Page) => worldcupUi(page, kind(page));

/** 월드컵 전체. 휴대폰은 대화상자가 아니라 탭 화면이다. */
export const play = (page: Page) => ui(page).root;
/** 월드컵을 나간다. 휴대폰은 닫기 버튼이 없어 [지도] 탭을 누른다. */
export async function close(page: Page) {
  await ui(page).close.click();
  await expect(play(page)).toHaveCount(0);
}
export const cards = (page: Page) => ui(page).cards;
/** 처음 설명을 넘기는 버튼. 설명이 보이는 동안에만 있다. */
export const introduction = (page: Page) =>
  play(page).getByRole('button', {
    name: /^(시작하기|다음|10판 시작하기)$/,
  });
/** 대진에 답하는 버튼. 새 창은 카드 전체가 버튼 하나다. */
export const pickers = (page: Page) => ui(page).pickers;
export const skipButton = (page: Page) => ui(page).skip;
export const ratios = (page: Page) => ui(page).ratios;
/** 카드의 단지명. */
export const names = (page: Page) =>
  cards(page).locator(
    { compact: 'h3', window: '.wcw-name', screen: '.wcm-name' }[kind(page)],
  );
/** 카드의 권역명. */
export const zoneNames = (page: Page) =>
  cards(page).locator(
    {
      compact: '.worldcup-band strong',
      window: '.wcw-zone b',
      screen: '.wcm-zone b',
    }[kind(page)],
  );
/** 고른 뒤 카드에 공개되는 급지. 새 창은 초기 급지, 기존 화면은 현재 권역 급지다. */
export const tiers = (page: Page) =>
  cards(page).locator(
    {
      compact: '[aria-label^="권역 급지"]',
      window: '.wcw-tier',
      screen: '.wcm-tier',
    }[kind(page)],
  );
export const picked = (page: Page) =>
  cards(page).and(page.locator('[data-picked=true]'));
export const dimmed = (page: Page) =>
  cards(page).and(page.locator('[data-dimmed=true]'));
/** 고른 판이 화면에 남아 있는 동안만 있다. 새 창에서 카드가 밀려나기 시작하면 사라진다. */
export const answered = (page: Page) =>
  page.locator('[data-phase=feedback]:not([data-motion])');
/** 화면의 진행 단계(data-phase)를 가진 요소. 설명이 보이는 동안에는 없다. */
export const playScreen = (page: Page) =>
  page.locator(
    '.worldcup-play[data-phase], .wcw[data-phase], .wcm-screen[data-phase]',
  );
/** 새 창 진행판의 이번 10판. 넘긴 판도 센다. */
export const railCount = (page: Page) => page.locator('.wcw-count');
/** 새 창 진행판의 다음 결과까지 남은 진행. */
export const railGoal = (page: Page) => page.locator('.wcw-goal');

/** 휴대폰의 오늘 판 수(‘12 / 60판’). 권역 단지 비교에는 없다. */
export const dayCount = (page: Page) => page.locator('.wcm-head span');

/**
 * 이 페이지에서 고른 수(기존 화면의 My Picks)와 이번 10판의 진행을 본다.
 * 휴대폰은 이번 10판을 따로 세지 않아 오늘 판 수나 권역 비교의 채운 칸을 본다.
 * 화면마다 세는 것이 달라 기대값도 따로 받는다.
 */
export async function expectCounts(
  page: Page,
  { picks, set }: { picks: number; set: number },
) {
  if (isCompact(page))
    await expect(page.locator('.worldcup-picks-count')).toHaveText(
      picks ? `${picks}개의 선택이 담겼어요` : '아직 담긴 선택이 없어요',
    );
  else if (isScreen(page)) {
    if (!(await page.locator('.wcw-cells').count()))
      await expect(dayCount(page)).toHaveText(`${set} / 60판`);
    else
      await expect(
        page
          .locator('.wcw-cells')
          .locator('[data-state=picked], [data-state=skipped]'),
      ).toHaveCount(set);
    await expect(page.locator('.worldcup-picks')).toHaveCount(0);
  } else {
    await expect(railCount(page)).toHaveText(`${set} / 10`);
    await expect(page.locator('.worldcup-picks')).toHaveCount(0);
  }
}

/** 대진 창이 불러오기(loading)를 끝낼 때까지 기다린다. 열자마자 '없음' 단언이 로딩 화면에서 통과하지 않게 한다. */
export async function waitForPlaySettled(page: Page) {
  await expect(playScreen(page)).toBeVisible();
  await expect(playScreen(page)).not.toHaveAttribute('data-phase', 'loading');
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
  await passIntroduction(page);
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

/** 화면 두 카드의 단지명. */
export async function shownNames(page: Page): Promise<string[]> {
  return names(page).allTextContents();
}

export async function expectRound(page: Page, matchup: MatchupRecord) {
  await expect(names(page)).toHaveText([matchup.left.name, matchup.right.name]);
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
  await pickers(page).nth(index).click();
  return decided;
}

export async function skip(page: Page) {
  const decided = nextDecision(page, 'skip');
  await skipButton(page).click();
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
 * 일반 월드컵 창을 열고(처음이면 설명도 끝까지 넘기고) 불러오기가 끝날 때까지 기다린다.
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
  await passIntroduction(page);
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
