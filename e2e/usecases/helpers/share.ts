import { expect, type Page } from '@playwright/test';

import { setProgress } from './control';
import { openGeneralSettled, play } from './worldcup';

// 자동 브라우저에는 공유 창이 없어 navigator.share가 받은 값을 본다. 실제 기기의 공유 창은 사람이 확인한다.

type Shared = { title?: string; url?: string; files?: string[] };
type Sheet = 'open' | 'dismissed' | 'missing';

export async function stubSheet(page: Page, sheet: Sheet) {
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
export const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: Shared[] }).shared);
export const playButton = (page: Page, name: string) =>
  play(page).getByRole('button', { name, exact: true });

/** 60판을 마친 방문자가 결과를 연다. */
export async function openSixtyResult(page: Page, isMobile: boolean) {
  await page.goto('/');
  await setProgress(page, 60);
  await openGeneralSettled(page, isMobile);
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/worldcup/results/60',
  );
  await playButton(page, '내 급지 감각 보기').click();
  const result = (await (await response).json()) as {
    shareImageAvailable: boolean;
  };
  await expect(page.locator('.wcr-card')).toBeVisible();
  return result;
}

/** 공유 창이 없을 때 [공유하기]를 누르면 두 방법이, 유형이 없으면 바로 복사한 안내가 나온다. */
export async function expectWays(page: Page, shareImageAvailable: boolean) {
  const save = playButton(page, '이미지 저장');
  const copy = playButton(page, '링크 복사');
  await expect(save).toHaveCount(0);
  await expect(copy).toHaveCount(0);
  await playButton(page, '공유하기').click();
  if (shareImageAvailable) {
    await expect(save).toBeVisible();
    await copy.click();
  }
  await expect(copy).toHaveCount(0);
  await expect(page.locator('.worldcup-say')).toHaveText(
    /링크를 복사했어요|복사가 막혀 있어요/,
  );
  await expect(playButton(page, '공유하기')).toBeVisible();
}

/** [공유하기]가 제목과 시작 링크를, 유형이 있으면 결과 그림도 넘기는지 본다. */
export async function expectShared(page: Page, shareImageAvailable: boolean) {
  // 이미지를 그리기 전에 누르면 링크만 간다. 그려진 뒤의 값을 본다.
  await expect(async () => {
    await playButton(page, '공유하기').click();
    expect((await shared(page)).at(-1)).toEqual({
      title: '민심급지도',
      url: `${new URL(page.url()).origin}/?worldcup=start`,
      files: shareImageAvailable ? ['minsim-60-result.png'] : undefined,
    });
  }).toPass();
}
