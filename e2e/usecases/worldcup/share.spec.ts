import { expect, test } from '../fixtures';
import {
  expectShared,
  openSixtyResult,
  playButton,
  shared,
  stubSheet,
} from '../helpers/share';
import { uc } from '../helpers/uc';

// 모바일 60판 결과의 [공유하기]. 태블릿은 tablet-worldcup.spec.ts(UC-WC-021-E2)가 본다.

test.skip(({ isMobile }) => !isMobile, 'UC-WC-020은 모바일 흐름');

test(
  'UC-WC-020 모바일에서 60판 결과를 공유한다',
  uc('UC-WC-020'),
  async ({ page }) => {
    await stubSheet(page, 'open');
    const { shareImageAvailable } = await openSixtyResult(page, true);
    await expectShared(page, shareImageAvailable);
  },
);

test(
  'UC-WC-020-E1 공유 창을 닫으면 아무 안내 없이 [공유하기]가 그대로 있다',
  uc('UC-WC-020-E1'),
  async ({ page }) => {
    await stubSheet(page, 'dismissed');
    await openSixtyResult(page, true);
    await playButton(page, '공유하기').click();
    expect(await shared(page)).toHaveLength(1);
    await expect(playButton(page, '공유하기')).toBeVisible();
    await expect(page.locator('.worldcup-say')).toBeEmpty();
  },
);

test(
  'UC-WC-020-E2 공유 창이 없으면 같은 자리에 링크 복사와 이미지 저장이 보인다',
  uc('UC-WC-020-E2'),
  async ({ page }) => {
    await stubSheet(page, 'missing');
    const { shareImageAvailable } = await openSixtyResult(page, true);
    await expect(playButton(page, '공유하기')).toHaveCount(0);
    await expect(playButton(page, '링크 복사')).toBeVisible();
    await expect(playButton(page, '이미지 저장')).toHaveCount(
      shareImageAvailable ? 1 : 0,
    );
  },
);
