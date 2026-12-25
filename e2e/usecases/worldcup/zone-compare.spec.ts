import { expect, test, type Page } from '../fixtures';
import { uc } from '../helpers/uc';
import {
  cards,
  expectCounts,
  introduction,
  openZoneDetail,
  pickers,
  playScreen,
  railGoal,
  readProgress,
  readZones,
  skip,
  skipAndAdvance,
  waitForPlaySettled,
  zoneNames,
  type ZoneOption,
} from '../helpers/worldcup';
import { passIntroduction } from '../../helpers/worldcup-ui';

test(
  'UC-WC-008 권역 상세에서 그 권역 단지끼리 비교를 시작한다',
  uc('UC-WC-008'),
  async ({ page }) => {
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await passIntroduction(page);
    await expect(cards(page)).toHaveCount(2);
    await expect(zoneNames(page)).toHaveText([zone!.zoneName, zone!.zoneName]);
    const pickResponse = page.waitForResponse(
      (r) =>
        r.request().method() === 'PUT' &&
        new URL(r.url()).pathname.includes(
          `/zones/${zone!.zoneId}/games/current/`,
        ) &&
        r.ok(),
    );
    await pickers(page).nth(0).click();
    await pickResponse;
    await expectCounts(page, { picks: 1, set: 1 });
    await skipAndAdvance(page);
    await expect(zoneNames(page)).toHaveText([zone!.zoneName, zone!.zoneName]);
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
    await passIntroduction(page);
    await expect(cards(page)).toHaveCount(2);
    await pickers(page).nth(0).click();
    await expectCounts(page, { picks: 1, set: 1 });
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
  await passIntroduction(page);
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
    await expect(zoneNames(page)).toHaveText([alt.zoneName, alt.zoneName]);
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
    // 창에는 늘 있는 status가 따로 있어서, 빈 상태 phase와 대진 자리의 status로 확인한다.
    await expect(playScreen(page)).toHaveAttribute('data-phase', 'empty');
    await expect(
      play.locator('.worldcup-state, .wcw-message > [role="status"]').first(),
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
    const play = page.getByRole('dialog');
    await expect(play.getByRole('alert')).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await page.unroute(altRoute);
    await play.getByRole('button', { name: /다시/ }).click();
    await expect(
      page.getByRole('button', { name: new RegExp(alternatives[0].zoneName) }),
    ).toBeVisible();
  },
);

test(
  'UC-WC-008-E5 새 창의 권역 비교는 설명 없이 시작하고 하루 60판에서 빠진다고 알린다',
  uc('UC-WC-008-E5'),
  async ({ page, isMobile }) => {
    test.skip(isMobile, '1101px 이상 새 창의 동작');
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await expect(cards(page)).toHaveCount(2);
    await expect(introduction(page)).toHaveCount(0);
    await expect(
      page.getByText(`${zone!.zoneName} 단지끼리예요. 하루 60판에서 빠져요.`, {
        exact: true,
      }),
    ).toBeVisible();
    await expect(railGoal(page)).toHaveCount(0);
  },
);

test(
  'UC-WC-008-E6 새 창의 권역 비교 10판을 마치면 끝 화면에서 지도로 돌아간다',
  uc('UC-WC-008-E6'),
  async ({ page, isMobile }) => {
    test.skip(isMobile, '1101px 이상 새 창의 동작');
    const zone = (await readZones(page)).find((z) => z.canStart);
    expect(zone, 'canStart=true 권역이 시드에 있어야 함').toBeTruthy();
    await openZoneDetail(page, zone!.zoneName);
    await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
    await expect(cards(page)).toHaveCount(2);
    for (let round = 1; round < 10; round++) await skipAndAdvance(page);
    await skip(page);
    await expect(
      page.getByRole('heading', { name: '단지 10판 끝!', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: '지도 보기', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  },
);
