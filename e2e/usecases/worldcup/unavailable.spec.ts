import { expect, test } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  cards,
  nextStartResponse,
  openGeneralSettled,
  pickers,
  play,
} from '../helpers/worldcup';

// 시드에는 늘 비교할 단지가 있어 일반 월드컵의 409를 만들 수 없다. 게임 시작 요청만 바꾼다.
// 안내 문구와 다시 불러오는 버튼은 출처가 없어 확인하지 않는다.

test(
  'UC-WC-014 대진을 만들 수 없으면 예시 대진이나 가짜 카드가 보이지 않는다',
  uc('UC-WC-014'),
  async ({ page, isMobile }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/worldcup/games',
      (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 409,
              json: { code: 'GAME_UNAVAILABLE', message: 'x' },
            })
          : route.fallback(),
    );
    const started = nextStartResponse(page);
    await openGeneralSettled(page, isMobile);
    expect((await started).status()).toBe(409);
    await expect(play(page)).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await expect(pickers(page)).toHaveCount(0);
  },
);
