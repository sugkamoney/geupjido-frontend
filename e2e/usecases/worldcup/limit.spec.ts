import { expect, test, type Page } from '../fixtures';
import { setClock, setProgress } from '../helpers/control';
import { AFTER_MIDNIGHT } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  cards,
  dialog,
  expectRound,
  isCompact,
  nextGameResponse,
  nextStartResponse,
  openGeneralSettled,
  pick,
  playScreen,
  readProgress,
  type GameRecord,
} from '../helpers/worldcup';

// 하루 시작 한도(6게임·60판). 진행은 백엔드 제어 API(progress)로 만든다: 59 = 완료 5게임 + 9판 고른 6번째 게임,
// 60 = 완료 6게임이며 그 뒤 새 게임 시작은 429 DAILY_GAME_LIMIT_REACHED (backend worldcup-e2e-control-api.md).
// 1100px 이하의 안내 문구는 출처가 없어 단언하지 않는다(설계 6.1). 대진 카드 없이 상태 안내가 보이는지만 본다.
// 새 창(1101px 이상)은 60판이면 새 게임을 요청하지 않고 `60판 완료!`와 60판 결과를 보인다.

/**
 * 대진 카드 없이 상태 안내가 보이는 한도 화면인지 확인한다.
 * `.worldcup-state[role=status]`는 불러오기·빈 상태에도 쓰이므로 창의 단계(data-phase=limit)로 한도 화면을 구분한다.
 */
async function expectLimitNotice(page: Page) {
  await expect(playScreen(page)).toHaveAttribute('data-phase', 'limit');
  await expect(cards(page)).toHaveCount(0);
  await expect(
    dialog(page).locator('.worldcup-state[role=status]'),
  ).toBeVisible();
}

/** 끝 화면은 대진과 제목이 달라 창 이름 없이 찾는다. */
const heading = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('heading', { name, exact: true });

async function expectSixtyDone(page: Page) {
  await expect(heading(page, '60판 완료!')).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
}

/** `60판 완료!`에서 결과를 열고 서버 응답과 함께 확인한다. */
async function openSixtyResult(page: Page) {
  const result = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/worldcup/results/60',
  );
  await page.getByRole('button', { name: '내 급지 감각 보기' }).click();
  expect((await result).status()).toBe(200);
  await expect(heading(page, '내 급지 감각')).toBeVisible();
}

test(
  'UC-WC-012 하루 60판을 마친 뒤 열면 대진 없이 한도 안내(새 창은 60판 결과)가 보인다',
  uc('UC-WC-012'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
    if (!isCompact(page)) {
      let starts = 0;
      page.on('request', (r) => {
        if (
          r.method() === 'POST' &&
          new URL(r.url()).pathname === '/api/v1/worldcup/games'
        )
          starts++;
      });
      await openGeneralSettled(page, isMobile);
      await expectSixtyDone(page);
      await openSixtyResult(page);
      expect(starts, '새 게임을 요청하면 안 됨').toBe(0);
      return;
    }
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
    await expect(playScreen(page)).toHaveAttribute('data-phase', 'ready');
  },
);

test(
  'UC-WC-012-E2 59판에서 마지막 판을 고르면 새 대진 대신 한도 안내(새 창은 60판 완료와 결과)가 보인다',
  uc('UC-WC-012-E2'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 59);
    await openGeneralSettled(page, isMobile);
    await expect(cards(page)).toHaveCount(2);
    if (!isCompact(page)) {
      expect((await pick(page, 0)).ok()).toBe(true);
      await expectSixtyDone(page);
      expect((await readProgress(page)).completedRounds).toBe(60);
      await openSixtyResult(page);
      return;
    }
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
    if (isCompact(page)) await expectLimitNotice(page);
    else await expectSixtyDone(page);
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

test(
  'UC-WC-012-E4 60판 결과를 본 뒤 같은 날 다시 열면 바로 결과가 보인다',
  uc('UC-WC-012-E4'),
  async ({ page, isMobile }) => {
    test.skip(isMobile, '1101px 이상 새 창의 동작');
    await page.goto('/');
    await setProgress(page, 60);
    await openGeneralSettled(page, isMobile);
    // 결과를 보기 전에 닫으면 다음에도 `60판 완료!`부터다.
    await expectSixtyDone(page);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expectSixtyDone(page);
    await openSixtyResult(page);
    await expect(page.locator('.wcr-card')).toBeVisible();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expect(heading(page, '내 급지 감각')).toBeVisible();
  },
);
