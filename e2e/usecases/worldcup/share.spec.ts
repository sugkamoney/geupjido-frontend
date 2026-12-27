import { expect, test, type Page } from '../fixtures';
import { setProgress } from '../helpers/control';
import { uc } from '../helpers/uc';
import { openGeneralSettled, play } from '../helpers/worldcup';

// 모바일 60판 결과의 [공유하기]. 자동 브라우저에는 공유 창이 없어 navigator.share가 받은 값을 본다.
// 실제 휴대폰의 공유 창은 사람이 확인한다.

test.skip(({ isMobile }) => !isMobile, 'UC-WC-020은 모바일 흐름');

type Shared = { title?: string; url?: string; files?: string[] };
type Sheet = 'open' | 'dismissed' | 'missing';

async function stubSheet(page: Page, sheet: Sheet) {
  await page.addInitScript((kind) => {
    const shared: unknown[] = [];
    Object.assign(window, { shared });
    const share = (data?: ShareData) => {
      shared.push({
        title: data?.title,
        url: data?.url,
        files: data?.files?.map(({ name }) => name),
      });
      return kind === 'dismissed'
        ? Promise.reject(new DOMException('closed', 'AbortError'))
        : Promise.resolve();
    };
    Object.defineProperties(navigator, {
      share: { value: kind === 'missing' ? undefined : share },
      canShare: { value: () => true },
    });
  }, sheet);
}
const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: Shared[] }).shared);
const button = (page: Page, name: string) =>
  play(page).getByRole('button', { name, exact: true });

/** 60판을 마친 방문자가 결과를 연다. */
async function openResult(page: Page) {
  await page.goto('/');
  await setProgress(page, 60);
  await openGeneralSettled(page, true);
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/worldcup/results/60',
  );
  await button(page, '내 급지 감각 보기').click();
  const result = (await (await response).json()) as {
    shareImageAvailable: boolean;
  };
  await expect(page.locator('.wcr-card')).toBeVisible();
  return result;
}

test(
  'UC-WC-020 모바일에서 60판 결과를 공유한다',
  uc('UC-WC-020'),
  async ({ page }) => {
    await stubSheet(page, 'open');
    const { shareImageAvailable } = await openResult(page);
    // 이미지를 그리기 전에 누르면 링크만 간다. 그려진 뒤의 값을 본다.
    await expect(async () => {
      await button(page, '공유하기').click();
      expect((await shared(page)).at(-1)).toEqual({
        title: '민심급지도',
        url: `${new URL(page.url()).origin}/?worldcup=start`,
        files: shareImageAvailable ? ['minsim-60-result.png'] : undefined,
      });
    }).toPass();
  },
);

test(
  'UC-WC-020-E1 공유 창을 닫으면 아무 안내 없이 [공유하기]가 그대로 있다',
  uc('UC-WC-020-E1'),
  async ({ page }) => {
    await stubSheet(page, 'dismissed');
    await openResult(page);
    await button(page, '공유하기').click();
    expect(await shared(page)).toHaveLength(1);
    await expect(button(page, '공유하기')).toBeVisible();
    await expect(page.locator('.worldcup-say')).toBeEmpty();
  },
);

test(
  'UC-WC-020-E2 공유 창이 없으면 같은 자리에 링크 복사와 이미지 저장이 보인다',
  uc('UC-WC-020-E2'),
  async ({ page }) => {
    await stubSheet(page, 'missing');
    const { shareImageAvailable } = await openResult(page);
    await expect(button(page, '공유하기')).toHaveCount(0);
    await expect(button(page, '링크 복사')).toBeVisible();
    await expect(button(page, '이미지 저장')).toHaveCount(
      shareImageAvailable ? 1 : 0,
    );
  },
);
