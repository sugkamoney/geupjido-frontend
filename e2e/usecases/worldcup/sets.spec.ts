import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { uc } from '../helpers/uc';
import {
  cards,
  expectRound,
  isCompact,
  nextGameResponse,
  nextStartResponse,
  openGeneralWithGame,
  pick,
  railCount,
  type GameRecord,
} from '../helpers/worldcup';

// 10판을 마친 뒤의 흐름. 진행은 백엔드 제어 API(progress)로 만든다.
// 새 창(1101px 이상)은 10판에서 한 번 멈추고 20·40·50판은 알림만 띄운다. 1100px 이하는 끊지 않는다.

const heading = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('heading', { name, exact: true });

/** 새로 시작한 게임의 첫 판이 보이는지 확인한다. */
async function expectNextSet(
  page: Page,
  started: ReturnType<typeof nextStartResponse>,
) {
  const res = await started;
  expect(res.status(), '다음 게임이 새로 만들어져야 함').toBe(201);
  const game = (await res.json()) as GameRecord;
  expect(game.nextRoundNumber).toBe(1);
  await expectRound(page, game.matchups[0]);
  if (!isCompact(page)) await expect(railCount(page)).toHaveText('0 / 10');
}

test(
  'UC-WC-006 일반 10판을 마치면 다음 게임으로 이어진다',
  uc('UC-WC-006'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 9);
    const game = await openGeneralWithGame(page, isMobile);
    await expectRound(page, game.matchups[9]);
    const started = nextStartResponse(page);
    expect((await pick(page, 0)).ok()).toBe(true);
    if (!isCompact(page)) {
      await expect(heading(page, '10판 완료!')).toBeVisible();
      await expect(cards(page)).toHaveCount(0);
    }
    // 새 창도 버튼 없이 3초 뒤 저절로 넘어간다.
    await expectNextSet(page, started);
    await expect(heading(page, '10판 완료!')).toHaveCount(0);
  },
);

test(
  'UC-WC-006-E1 9판째를 고른 뒤에는 같은 게임의 10번째 판이 보인다',
  uc('UC-WC-006-E1'),
  async ({ page, isMobile }) => {
    await page.goto('/');
    await setProgress(page, 8);
    const game = await openGeneralWithGame(page, isMobile);
    let starts = 0;
    page.on('request', (r) => {
      // 지도 SDK도 자기 서버로 POST를 보내므로 게임 시작만 센다.
      if (
        r.method() === 'POST' &&
        new URL(r.url()).pathname === '/api/v1/worldcup/games'
      )
        starts++;
    });
    expect((await pick(page, 0)).ok()).toBe(true);
    await expectRound(page, game.matchups[9]);
    await expect(heading(page, '10판 완료!')).toHaveCount(0);
    expect(starts, '새 게임을 요청하면 안 됨').toBe(0);
  },
);

for (const [done, notice] of [
  [20, '10판만 더 하면 30판 결과가 나와요'],
  [40, '20판만 더 하면 60판 결과가 나와요'],
  [50, '10판만 더 하면 60판 결과가 나와요'],
] as const)
  test(
    `UC-WC-006-E2 새 창은 ${done}판째에 멈추지 않고 알림만 띄운다`,
    uc('UC-WC-006-E2'),
    async ({ page, isMobile }) => {
      test.skip(isMobile, '1101px 이상 새 창의 동작');
      await page.goto('/');
      await setProgress(page, done - 1);
      await openGeneralWithGame(page, isMobile);
      const started = nextGameResponse(page);
      const next = nextStartResponse(page);
      expect((await pick(page, 0)).ok()).toBe(true);
      await started;
      await expect(page.getByText(`${done}판 완료!`)).toBeVisible();
      await expect(page.getByText(notice, { exact: true })).toBeVisible();
      await expectNextSet(page, next);
      await expect(page.getByText(`${done}판 완료!`)).toHaveCount(0);
    },
  );
