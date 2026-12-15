import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import { openGeneral } from '../helpers/worldcup';

test.skip(
  ({ isMobile }) => isMobile,
  'UC-WC-015는 데스크톱 [월드컵 시작] 진입 기준',
);

test(
  'UC-WC-015 닫으면 지도로 돌아가고 포커스가 [월드컵 시작]으로 돌아온다',
  uc('UC-WC-015'),
  async ({ page }) => {
    await openGeneral(page, false);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: '월드컵 시작', exact: true }),
    ).toBeFocused();
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: '월드컵 시작', exact: true }),
    ).toBeFocused();
  },
);

test(
  'UC-WC-015-E1 창이 열린 동안 Tab 포커스는 창 안에서만 돈다',
  uc('UC-WC-015-E1'),
  async ({ page }) => {
    await openGeneral(page, false);
    const dialog = page.getByRole('dialog');
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      expect(
        await dialog.evaluate((el) => el.contains(document.activeElement)),
      ).toBe(true);
    }
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(
        await dialog.evaluate((el) => el.contains(document.activeElement)),
      ).toBe(true);
    }
  },
);
