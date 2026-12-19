import { expect, test, type Page } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  cards,
  openZoneDetail,
  readProgress,
  readZones,
  skipAndAdvance,
  waitForPlaySettled,
  type ZoneOption,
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

// 시작 불가 권역은 백엔드 고정 시드가 제공한다: 검증미달(활성 2단지, 대체 검증가), 검증고립(0단지, 대체 없음).
// 권역과 대체 권역 이름은 API에서 읽고, 코드에만 있는 안내 문구는 확인하지 않는다.
async function openBlockedZone(
  page: Page,
  pickZone: (zones: ZoneOption[]) => ZoneOption | undefined,
) {
  const zone = pickZone(await readZones(page));
  expect(zone, '시작 불가 권역이 시드에 있어야 함').toBeTruthy();
  const res = await page.request.get(
    `/api/v1/worldcup/zones/${zone!.zoneId}/alternatives`,
  );
  expect(res.ok()).toBe(true);
  const alternatives = (await res.json()) as ZoneOption[];
  await openZoneDetail(page, zone!.zoneName);
  return { zone: zone!, alternatives };
}

async function startZoneCompare(page: Page) {
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
  const intro = page.getByRole('button', { name: '시작하기', exact: true });
  await expect(page.getByRole('dialog')).toBeVisible();
  if (await intro.isVisible()) await intro.click();
}

const withAlternative = (zones: ZoneOption[]) =>
  zones.find((z) => !z.canStart && z.activeComplexCount > 0);
const withoutAlternative = (zones: ZoneOption[]) =>
  zones.find((z) => !z.canStart && z.activeComplexCount === 0);

test(
  'UC-WC-008-E2 시작할 수 없는 권역이면 서버가 준 인접 대체 권역을 고를 수 있다',
  uc('UC-WC-008-E2'),
  async ({ page }) => {
    const { alternatives } = await openBlockedZone(page, withAlternative);
    expect(alternatives.length, '대체 권역이 있어야 함').toBeGreaterThan(0);
    const alt = alternatives[0];
    await startZoneCompare(page);
    await waitForPlaySettled(page);
    const option = page.getByRole('button', {
      name: new RegExp(alt.zoneName),
    });
    await expect(option).toHaveCount(alternatives.length);
    await expect(cards(page)).toHaveCount(0);
    await option.first().click();
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page).locator('.worldcup-band strong')).toHaveText([
      alt.zoneName,
      alt.zoneName,
    ]);
  },
);

test(
  'UC-WC-008-E3 시작할 수 없고 대체 권역도 없으면 빈 상태를 안내한다',
  uc('UC-WC-008-E3'),
  async ({ page }) => {
    const { alternatives } = await openBlockedZone(page, withoutAlternative);
    expect(alternatives).toEqual([]);
    await startZoneCompare(page);
    // 로딩 화면에도 status·카드 0·alert 0이 참이므로 불러오기가 끝난 최종 상태에서 단언한다.
    await waitForPlaySettled(page);
    const play = page.getByRole('dialog');
    // 내 선택 피드백(.worldcup-picks-feedback)도 항상 status라서, 빈 상태 phase와 그 밖의 status로 확인한다.
    await expect(page.locator('.worldcup-play')).toHaveAttribute(
      'data-phase',
      'empty',
    );
    await expect(
      play.locator('[role="status"]:not(.worldcup-picks-feedback)').first(),
    ).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await expect(play.getByRole('alert')).toHaveCount(0);
    await expect(play.getByRole('button', { name: /비교하기/ })).toHaveCount(0);
  },
);

test(
  'UC-WC-008-E4 대체 권역 조회가 실패하면 재시도를 제공한다',
  uc('UC-WC-008-E4'),
  async ({ page }) => {
    const { alternatives } = await openBlockedZone(page, withAlternative);
    const altRoute = '**/api/v1/worldcup/zones/*/alternatives';
    await page.route(altRoute, (route) =>
      route.fulfill({ status: 500, json: { code: 'INTERNAL', message: 'x' } }),
    );
    await startZoneCompare(page);
    const alert = page.getByRole('dialog').getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await page.unroute(altRoute);
    await alert.getByRole('button').click();
    await expect(
      page.getByRole('button', { name: new RegExp(alternatives[0].zoneName) }),
    ).toBeVisible();
  },
);
