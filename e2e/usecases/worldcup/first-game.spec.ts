import { expect, test } from '../fixtures';
import { uc } from '../helpers/uc';
import { cards, dialog, openGeneral } from '../helpers/worldcup';

// UC-WC-001: 데스크톱 첫 방문자 진입. 모바일 진입은 UC-WC-002(mobile-entry.spec.ts).
test.skip(({ isMobile }) => isMobile, 'UC-WC-001은 데스크톱 진입 흐름');

test(
  'UC-WC-001 처음 방문자가 월드컵을 시작하면 설명 뒤 첫 대진을 본다',
  uc('UC-WC-001'),
  async ({ page }) => {
    await openGeneral(page, false, { start: false });
    const intro = page.getByRole('button', { name: '시작하기', exact: true });
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(intro).toBeVisible();
    await intro.click();
    await expect(cards(page)).toHaveCount(2);
    const play = dialog(page);
    await expect(play.locator('[aria-label^="권역 급지"]')).toHaveCount(0);
    await expect(play.locator('.worldcup-ratio')).toHaveCount(0);
    await expect(play.getByText('아직 담긴 선택이 없어요')).toBeVisible();
  },
);

test(
  'UC-WC-001-E1 설명을 본 뒤 닫고 다시 열면 설명 없이 대진이 보인다',
  uc('UC-WC-001-E1'),
  async ({ page }) => {
    await openGeneral(page, false);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
    await expect(cards(page)).toHaveCount(2);
    await expect(
      page.getByRole('button', { name: '시작하기', exact: true }),
    ).toHaveCount(0);
  },
);

test(
  'UC-WC-001-E2 설명만 보고 닫아도 다음 진입에는 설명이 없다',
  uc('UC-WC-001-E2'),
  async ({ page }) => {
    await openGeneral(page, false, { start: false });
    await expect(
      page.getByRole('button', { name: '시작하기', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await page.reload();
    await openGeneral(page, false, { start: false });
    await expect(cards(page)).toHaveCount(2);
    await expect(
      page.getByRole('button', { name: '시작하기', exact: true }),
    ).toHaveCount(0);
  },
);

test(
  'UC-WC-001-E3 저장 영역이 막히면 같은 페이지 안에서만 설명 중복을 막는다',
  uc('UC-WC-001-E3'),
  async ({ page }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { get: blocked });
    });
    await openGeneral(page, false);
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
    await expect(cards(page)).toHaveCount(2);
    await expect(
      page.getByRole('button', { name: '시작하기', exact: true }),
    ).toHaveCount(0);
    await page.reload();
    await openGeneral(page, false, { start: false });
    await expect(
      page.getByRole('button', { name: '시작하기', exact: true }),
    ).toBeVisible();
  },
);
