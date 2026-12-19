import { expect, test, type Page } from '../fixtures';
import { setClock, setProgress } from '../helpers/control';
import { AFTER_MIDNIGHT } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  cards,
  dialog,
  expectRound,
  nextGameResponse,
  nextStartResponse,
  openGeneralSettled,
  pick,
  readProgress,
  type GameRecord,
} from '../helpers/worldcup';

// 하루 시작 한도(6게임·60판). 진행은 백엔드 제어 API(progress)로 만든다: 59 = 완료 5게임 + 9판 고른 6번째 게임,
// 60 = 완료 6게임이며 그 뒤 새 게임 시작은 429 DAILY_GAME_LIMIT_REACHED (backend worldcup-e2e-control-api.md).
// 안내 문구는 출처가 없어 단언하지 않는다(설계 6.1). 대진 카드 없이 상태 안내가 보이는지만 본다.

/**
 * 대진 카드 없이 상태 안내가 보이는 한도 화면인지 확인한다.
 * `.worldcup-state[role=status]`는 불러오기·빈 상태에도 쓰이므로 창의 단계(data-phase=limit)로 한도 화면을 구분한다.
 */
async function expectLimitNotice(page: Page) {
  await expect(page.locator('.worldcup-play')).toHaveAttribute(
    'data-phase',
    'limit',
  );
  await expect(cards(page)).toHaveCount(0);
  await expect(
    dialog(page).locator('.worldcup-state[role=status]'),
  ).toBeVisible();
}

test(
  'UC-WC-012 하루 시작 한도에 도달하면 대진 없이 한도 안내가 보인다',
  uc('UC-WC-012'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
    const started = nextStartResponse(page);
    await openGeneralSettled(page, isMobile);
    const res = await started;
    expect(res.status()).toBe(429);
    expect(((await res.json()) as { code: string }).code).toBe(
      'DAILY_GAME_LIMIT_REACHED',
    );
    await expectLimitNotice(page);
  },
);

test(
  'UC-WC-012-E1 59판이면 한도 안내 없이 60번째 판 대진이 보인다',
  uc('UC-WC-012-E1'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 59);
    const response = nextGameResponse(page);
    await openGeneralSettled(page, isMobile);
    const game = (await (await response).json()) as GameRecord;
    expect(game.nextRoundNumber).toBe(10);
    await expectRound(page, game.matchups[9]);
    await expect(dialog(page).locator('.worldcup-state')).toHaveCount(0);
  },
);

test(
  'UC-WC-012-E2 59판에서 마지막 판을 고르면 새 대진 대신 한도 안내가 보인다',
  uc('UC-WC-012-E2'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 59);
    await openGeneralSettled(page, isMobile);
    await expect(cards(page)).toHaveCount(2);
    const started = nextStartResponse(page);
    expect((await pick(page, 0)).ok()).toBe(true);
    expect((await started).status()).toBe(429);
    await expectLimitNotice(page);
    expect((await readProgress(page)).completedRounds).toBe(60);
  },
);

test(
  'UC-WC-012-E3 한도에 도달한 뒤 한국 자정이 지나 다시 열면 새 날 첫 판 대진이 보인다',
  uc('UC-WC-012-E3'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
    await openGeneralSettled(page, isMobile);
    await expectLimitNotice(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // 진행은 초기 제어 시각(한국 12-15 정오)에 만들어졌다. 그날 자정 뒤로 옮긴다.
    await setClock(page, AFTER_MIDNIGHT);
    const started = nextStartResponse(page);
    await openGeneralSettled(page, isMobile, { reopen: true });
    const res = await started;
    expect(res.status(), '새 날에는 새 게임이 만들어져야 함').toBe(201);
    const game = (await res.json()) as GameRecord;
    expect(game.nextRoundNumber).toBe(1);
    await expectRound(page, game.matchups[0]);
  },
);
