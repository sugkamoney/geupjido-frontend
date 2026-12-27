import { expect, test } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  cards,
  close,
  dayCount,
  openGeneral,
  pickers,
  skipButton,
} from '../helpers/worldcup';

test.skip(({ isMobile }) => !isMobile, 'UC-WC-002는 모바일 진입 흐름');

test(
  'UC-WC-002 모바일 방문자는 메뉴에서 바로 일반 월드컵에 들어간다',
  uc('UC-WC-002'),
  async ({ page }) => {
    await openGeneral(page, true);
    await expect(page.locator('.worldcup-timeline')).toHaveCount(0);
    // 창이 아니라 탭 화면이다. 메뉴가 그대로 보이고 닫기 버튼은 없다.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: '월드컵', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(dayCount(page)).toHaveText('0 / 60판');
    await expect(page.locator('.worldcup-picks')).toHaveCount(0);
    const [top, bottom] = await Promise.all([
      cards(page).nth(0).boundingBox(),
      cards(page).nth(1).boundingBox(),
    ]);
    expect(top && bottom && bottom.y >= top.y + top.height - 1).toBe(true);
  },
);

test(
  'UC-WC-002-E1 320×460에서도 가로 넘침 없이 선택·넘기기·다른 탭에 닿는다',
  uc('UC-WC-002-E1'),
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 460 });
    await openGeneral(page, true);
    // 스크롤은 문서가 아니라 탭 화면 안에서 한다. 첫 대진이 밀려 들어오는 동안은 넘친다.
    await expect
      .poll(() =>
        page
          .locator('.wcm-page')
          .evaluate((el) => el.scrollWidth > el.clientWidth),
      )
      .toBe(false);
    for (const target of [pickers(page).nth(1), skipButton(page)]) {
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeInViewport();
    }
    await close(page);
  },
);
