import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import { cards, dialog, openGeneral } from '../helpers/worldcup';

test.skip(({ isMobile }) => !isMobile, 'UC-WC-002는 모바일 진입 흐름');

test(
  'UC-WC-002 모바일 방문자는 메뉴에서 바로 일반 월드컵에 들어간다',
  uc('UC-WC-002'),
  async ({ page }) => {
    await openGeneral(page, true);
    await expect(page.locator('.worldcup-timeline')).toHaveCount(0);
    const [top, bottom] = await Promise.all([
      cards(page).nth(0).boundingBox(),
      cards(page).nth(1).boundingBox(),
    ]);
    expect(top && bottom && bottom.y >= top.y + top.height - 1).toBe(true);
    const picks = page.locator('.worldcup-picks');
    const picksBox = await picks.boundingBox();
    expect(picksBox && top && picksBox.y < top.y).toBe(true);
  },
);

test(
  'UC-WC-002-E1 320×460에서도 가로 넘침 없이 선택·넘기기·닫기에 닿는다',
  uc('UC-WC-002-E1'),
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 460 });
    await openGeneral(page, true);
    // 창은 fixed + overflow auto라 문서 폭이 아니라 창 자체의 넘침을 본다.
    const overflow = await dialog(page).evaluate(
      (el) => el.scrollWidth > el.clientWidth,
    );
    expect(overflow).toBe(false);
    for (const target of [
      cards(page).nth(1).getByRole('button'),
      page.getByRole('button', { name: '잘 모르겠어요' }),
      page.getByRole('button', { name: '월드컵 닫기' }),
    ]) {
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeInViewport();
    }
  },
);
