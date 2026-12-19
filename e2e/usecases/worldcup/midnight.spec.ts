import { expect, test, type Page } from '../fixtures';
import { setClock } from '../helpers/control';
import { AFTER_MIDNIGHT, BEFORE_MIDNIGHT, syncClock } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  cards,
  expectRound,
  nextGameResponse,
  nextStartResponse,
  openGeneralSettled,
  openGeneralWithGame,
  openZoneDetail,
  pick,
  readProgress,
  readZones,
  skipAndAdvance,
  type GameRecord,
} from '../helpers/worldcup';

// 한국 자정 경계. 백엔드 제어 시각(고정)과 브라우저 시계(page.clock, 흐름)를 같은 순간으로 맞춘다.
// 23:59:00 → 00:00:01 (backend worldcup-e2e-control-api.md#한국-자정). 전날 미완료 일반 게임은
// /games/current에 나타나지 않고 새 날 한도가 적용된다. 권역 단지 비교는 날짜 경계를 적용하지 않는다.

const picked = (page: Page) => page.locator('.worldcup-card[data-picked=true]');

/** 판 확정 PUT(vote·skip) 수를 센다. */
function countDecisions(page: Page) {
  const seen = { count: 0 };
  page.on('request', (r) => {
    if (r.method() === 'PUT' && /\/rounds\/\d+\/(vote|skip)$/.test(r.url()))
      seen.count++;
  });
  return seen;
}

/** 23:59에 일반 월드컵을 열고 1판을 골라 2번째 판이 보이게 한다. */
async function pickOneBeforeMidnight(page: Page, isMobile: boolean) {
  await syncClock(page, BEFORE_MIDNIGHT, { install: true });
  const game = await openGeneralWithGame(page, isMobile);
  await pick(page, 0);
  await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
  await expectRound(page, game.matchups[1]);
  return game;
}

async function expectNewFirstRound(
  page: Page,
  started: ReturnType<typeof nextStartResponse>,
) {
  const res = await started;
  expect(res.status(), '새 날 게임이 새로 만들어져야 함').toBe(201);
  const game = (await res.json()) as GameRecord;
  expect(game.nextRoundNumber).toBe(1);
  await expectRound(page, game.matchups[0]);
  return game;
}

test(
  'UC-WC-013 한국 자정을 넘기면 전날 카드 대신 오늘 게임을 불러온다',
  uc('UC-WC-013'),
  async ({ page, isMobile }) => {
    await pickOneBeforeMidnight(page, isMobile);
    await expect(picked(page)).toHaveCount(0);
    const decisions = countDecisions(page);
    await syncClock(page, AFTER_MIDNIGHT);
    const started = nextStartResponse(page);
    await cards(page).nth(0).getByRole('button').click();
    await expectNewFirstRound(page, started);
    expect(decisions.count, '전날 판에 선택 요청을 보내면 안 됨').toBe(0);
    await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
    const progress = (await readProgress(page)) as {
      completedRounds: number;
      date: string;
    };
    expect(progress).toMatchObject({ date: '2026-12-16', completedRounds: 0 });
  },
);

test(
  'UC-WC-013-E1 자정 전에 2판까지 확정한 권역 단지 비교는 자정 뒤에도 3번째 판부터 이어간다',
  uc('UC-WC-013-E1'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await syncClock(page, BEFORE_MIDNIGHT, { install: true });
    await openZoneDetail(page, zone!.zoneName);
    const response = nextGameResponse(page);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    const intro = page.getByRole('button', { name: '시작하기', exact: true });
    await expect(intro.or(cards(page).first()).first()).toBeVisible();
    if (await intro.isVisible()) await intro.click();
    const game = (await (await response).json()) as GameRecord;
    await expect(cards(page)).toHaveCount(2);
    await skipAndAdvance(page);
    await skipAndAdvance(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await syncClock(page, AFTER_MIDNIGHT);
    const resumed = nextGameResponse(page);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    const again = (await (await resumed).json()) as GameRecord;
    expect(again.nextRoundNumber).toBe(3);
    await expectRound(page, game.matchups[2]);
  },
);

test(
  'UC-WC-013-E2 서버만 자정을 넘겨 선택이 404면 전날 카드를 버리고 새 게임 첫 판을 보여 준다',
  uc('UC-WC-013-E2'),
  async ({ page, isMobile }) => {
    await pickOneBeforeMidnight(page, isMobile);
    await expect(picked(page)).toHaveCount(0);
    // 브라우저 시계는 그대로(한국 12-15 23:59) 두고 서버 시각만 자정 뒤로 옮긴다.
    await setClock(page, AFTER_MIDNIGHT);
    const started = nextStartResponse(page);
    const decided = await pick(page, 0);
    expect(decided.status()).toBe(404);
    expect(((await decided.json()) as { code: string }).code).toBe(
      'GAME_NOT_FOUND',
    );
    await expectNewFirstRound(page, started);
    await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
  },
);

test(
  'UC-WC-013-E3 창을 닫은 채 자정을 넘기고 다시 열면 새 게임 첫 판이 보인다',
  uc('UC-WC-013-E3'),
  async ({ page, isMobile }) => {
    await pickOneBeforeMidnight(page, isMobile);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await syncClock(page, AFTER_MIDNIGHT);
    const started = nextStartResponse(page);
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expectNewFirstRound(page, started);
  },
);
