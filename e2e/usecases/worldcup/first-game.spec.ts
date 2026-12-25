import { expect, test } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  cards,
  expectCounts,
  introduction,
  openGeneral,
  ratios,
  tiers,
} from '../helpers/worldcup';

// UC-WC-001: 데스크톱 첫 방문자 진입. 모바일 진입은 UC-WC-002(mobile-entry.spec.ts).
test.skip(({ isMobile }) => isMobile, 'UC-WC-001은 데스크톱 진입 흐름');

test(
  'UC-WC-001 처음 방문자가 월드컵을 시작하면 설명 뒤 첫 대진을 본다',
  uc('UC-WC-001'),
  async ({ page }) => {
    await openGeneral(page, false, { start: false });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // 설명 3단계 동안에는 진행판도 대진도 없다.
    for (const name of ['다음', '다음', '10판 시작하기']) {
      await expect(page.getByLabel('오늘 진행')).toHaveCount(0);
      await expect(cards(page)).toHaveCount(0);
      await dialog.getByRole('button', { name, exact: true }).click();
    }
    await expect(cards(page)).toHaveCount(2);
    const box = (await page.locator('.wcw').boundingBox())!;
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([
      1048, 640,
    ]);
    await expect(tiers(page)).toHaveCount(0);
    await expect(ratios(page)).toHaveCount(0);
    await expectCounts(page, { picks: 0, set: 0 });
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
    await expect(introduction(page)).toHaveCount(0);
  },
);

test(
  'UC-WC-001-E2 설명만 보고 닫아도 다음 진입에는 설명이 없다',
  uc('UC-WC-001-E2'),
  async ({ page }) => {
    await openGeneral(page, false, { start: false });
    await expect(introduction(page)).toBeVisible();
    await page.getByRole('button', { name: '월드컵 닫기' }).click();
    await page.reload();
    await openGeneral(page, false, { start: false });
    await expect(cards(page)).toHaveCount(2);
    await expect(introduction(page)).toHaveCount(0);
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
    await expect(introduction(page)).toHaveCount(0);
    await page.reload();
    await openGeneral(page, false, { start: false });
    await expect(introduction(page)).toBeVisible();
  },
);
