import { expect, test, type Page } from '../fixtures';
import { setClock, setProgress } from '../helpers/control';
import { AFTER_MIDNIGHT } from '../helpers/clock';
import { uc } from '../helpers/uc';
import {
  cards,
  close,
  expectRound,
  nextGameResponse,
  nextStartResponse,
  openGeneralSettled,
  pick,
  play,
  playScreen,
  readProgress,
  type GameRecord,
} from '../helpers/worldcup';

// 하루 시작 한도(6게임·60판). 진행은 백엔드 제어 API(progress)로 만든다: 59 = 완료 5게임 + 9판 고른 6번째 게임,
// 60 = 완료 6게임이며 그 뒤 새 게임 시작은 429 DAILY_GAME_LIMIT_REACHED (backend worldcup-e2e-control-api.md).
// 60판이면 새 게임을 요청하지 않고 `60판 완료!`와 60판 결과를 보인다.

/** 끝 화면은 대진과 제목이 달라 창 이름 없이 찾는다. */
const heading = (page: Page, name: string) =>
  play(page).getByRole('heading', { name, exact: true });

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
  'UC-WC-012 하루 60판을 마친 뒤 열면 대진 없이 60판 결과가 보인다',
  uc('UC-WC-012'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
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
  'UC-WC-012-E2 59판에서 마지막 판을 고르면 60판 완료와 결과가 보인다',
  uc('UC-WC-012-E2'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 59);
    await openGeneralSettled(page, isMobile);
    await expect(cards(page)).toHaveCount(2);
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectSixtyDone(page);
    expect((await readProgress(page)).completedRounds).toBe(60);
    await openSixtyResult(page);
  },
);

test(
  'UC-WC-012-E3 한도에 도달한 뒤 한국 자정이 지나 다시 열면 새 날 첫 판 대진이 보인다',
  uc('UC-WC-012-E3'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 60);
    await openGeneralSettled(page, isMobile);
    await expectSixtyDone(page);
    await close(page);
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
    await page.goto('/');
    await setProgress(page, 60);
    await openGeneralSettled(page, isMobile);
    // 결과를 보기 전에 닫으면 다음에도 `60판 완료!`부터다.
    await expectSixtyDone(page);
    await close(page);
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expectSixtyDone(page);
    await openSixtyResult(page);
    await expect(page.locator('.wcr-card')).toBeVisible();
    await close(page);
    await openGeneralSettled(page, isMobile, { reopen: true });
    await expect(heading(page, '내 급지 감각')).toBeVisible();
  },
);
