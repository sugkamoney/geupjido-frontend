import { expect, test } from '@playwright/test';
import { uc } from '../helpers/uc';
import {
  cards,
  openZoneDetail,
  readProgress,
  readZones,
  skipAndAdvance,
} from '../helpers/worldcup';

test(
  'UC-WC-008 권역 상세에서 그 권역 단지끼리 비교를 시작한다',
  uc('UC-WC-008'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    const intro = page.getByRole('button', { name: '시작하기', exact: true });
    if (await intro.isVisible()) await intro.click();
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page).locator('.worldcup-band strong')).toHaveText([
      zone!.zoneName,
      zone!.zoneName,
    ]);
    const pickResponse = page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname.includes(
          `/zones/${zone!.zoneId}/games/current/`,
        ) &&
        r.ok(),
    );
    await cards(page).nth(0).getByRole('button').click();
    await pickResponse;
    await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
    await skipAndAdvance(page);
    await expect(cards(page).locator('.worldcup-band strong')).toHaveText([
      zone!.zoneName,
      zone!.zoneName,
    ]);
  },
);

test(
  'UC-WC-008-E1 권역 비교의 선택·넘기기는 오늘 일반 진행 수를 늘리지 않는다',
  uc('UC-WC-008-E1'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await page.goto('/');
    const before = await readProgress(page);
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    const intro = page.getByRole('button', { name: '시작하기', exact: true });
    if (await intro.isVisible()) await intro.click();
    await expect(cards(page)).toHaveCount(2);
    await cards(page).nth(0).getByRole('button').click();
    await expect(page.getByText('1개의 선택이 담겼어요')).toBeVisible();
    await skipAndAdvance(page);
    expect((await readProgress(page)).completedRounds).toBe(
      before.completedRounds,
    );
  },
);
