import type { Locator } from '@playwright/test';
import { expect, test, type Page } from '../fixtures';
import { setPublication } from '../helpers/control';
import { waitForMapReady } from '../helpers/map';
import { drag } from '../helpers/touch';
import { uc } from '../helpers/uc';

// 모바일 지도에서 기준을 바꾸고 권역 상세 시트를 연다. 실제 NAVER 지도와 격리 백엔드의 가상 권역을 쓴다.
// 검증가(초기 2.0, 단지 5곳)는 [권역]을 누르면 가는 기본 위치 바로 옆이라 지도의 라벨을 직접 누를 수 있다.

const ZONE = { id: 'e2e-seoul-a', name: '검증가', initial: '2.0' };

test.skip(({ isMobile }) => !isMobile, 'UC-MAP-001은 모바일 배치의 화면');
test.beforeEach(({ page }) =>
  page.setViewportSize({ width: 390, height: 844 }),
);

const search = (page: Page) =>
  page.getByRole('combobox', { name: '지역 검색' });
const basis = (page: Page) =>
  page.getByRole('radiogroup', { name: '급지 기준' });
const chip = (page: Page) => page.getByRole('button', { name: /지도 상태$/ });
const fit = (page: Page) =>
  page.getByRole('button', { name: '지도 전체 보기' });
const level = (page: Page) =>
  page.getByRole('group', { name: '지도 표시 단위' });
const label = (page: Page) =>
  page.getByRole('button', { name: `권역 ${ZONE.name}`, exact: true });
const sheet = (page: Page) => page.getByRole('region', { name: ZONE.name });
const grabber = (page: Page) =>
  page.getByRole('button', { name: /^상세 (펼치기|접기)$/ });
const content = (page: Page) => page.getByLabel('권역 상세 내용');
const tile = (page: Page) => page.locator('.zone-grade-tile');
const complexes = (page: Page) =>
  page.getByRole('button', { name: /^목록 단지 / });

const top = async (target: Locator) => (await target.boundingBox())?.y ?? NaN;
const bottom = async (target: Locator) => {
  const area = await target.boundingBox();
  return area ? area.y + area.height : NaN;
};

/** 지도 탭을 열고 권역 라벨이 보이는 단계로 간다. 기준은 초기 급지다. */
async function openMap(page: Page) {
  await page.goto('/');
  await waitForMapReady(page);
  await expect(basis(page).getByRole('radio', { checked: true })).toHaveText(
    '초기',
  );
  await level(page).getByRole('button', { name: '권역' }).tap();
  await expect(label(page)).toContainText(ZONE.initial);
}
const chooseVote = (page: Page) =>
  basis(page).getByRole('radio', { name: '민심 급지' }).tap();

async function openZone(page: Page) {
  await label(page).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(complexes(page)).toHaveCount(5);
  await settled(sheet(page));
}
/** 움직임이 끝나 자리가 두 번 같을 때까지 기다린다. */
async function settled(target: Locator) {
  let last = NaN;
  await expect
    .poll(async () => {
      const now = await top(target);
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}
async function raise(page: Page) {
  await drag(page, grabber(page), -120);
  await expect(grabber(page)).toHaveAccessibleName('상세 접기');
  await settled(sheet(page));
}

test(
  'UC-MAP-001 민심으로 바꾸고 권역 라벨을 눌러 시트를 열고 끝까지 올린다',
  uc('UC-MAP-001'),
  async ({ page }) => {
    await setPublication(page, {
      zoneId: ZONE.id,
      state: 'PUBLISHED',
      tier: 1.4,
      validVotes: 50,
      participantCount: 10,
      crossZoneVotes: 20,
      nextScheduledAt: null,
    });
    await openMap(page);
    await expect(chip(page)).toHaveText('초기 급지');

    await chooseVote(page);
    const toast = page.getByText('민심 급지를 보고 있어요');
    await expect(toast).toBeVisible();
    await expect(label(page)).toContainText('1.4');
    await expect(chip(page)).toHaveText('민심 급지');
    await expect(toast).toHaveCount(0);

    const before = {
      chip: await bottom(chip(page)),
      fit: await bottom(fit(page)),
    };
    await openZone(page);
    await expect(grabber(page)).toHaveAccessibleName('상세 펼치기');
    await expect(
      sheet(page).getByRole('heading', { name: ZONE.name, exact: true }),
    ).toBeInViewport();
    await expect(tile(page)).toBeInViewport();
    await expect(tile(page)).toContainText('1.4');
    await expect(tile(page)).toContainText('민심 급지 · 1급지');
    const first = await top(sheet(page));
    for (const [target, was] of [
      [chip(page), before.chip],
      [fit(page), before.fit],
    ] as const) {
      await expect(target).toBeInViewport({ ratio: 1 });
      await expect.poll(() => bottom(target)).toBeLessThanOrEqual(first);
      expect(await bottom(target)).toBeLessThan(was);
    }

    await raise(page);
    expect(await top(sheet(page))).toBeLessThan(first);
    for (const target of [
      search(page),
      basis(page),
      chip(page),
      fit(page),
      level(page),
    ])
      await expect(target).toBeHidden();
    // 시드의 단지는 5곳이라 이 높이에는 모두 들어온다. 실제로 스크롤하는 것은 E3의 작은 화면이 본다.
    await expect(complexes(page).last()).toBeInViewport({ ratio: 1 });
  },
);

test(
  'UC-MAP-001-E1 민심 급지가 없는 권역은 급지 칸이 회색 —이고 초기 급지로 대신하지 않는다',
  uc('UC-MAP-001-E1'),
  async ({ page }) => {
    await openMap(page);
    await openZone(page);
    const value = tile(page).locator('.zone-grade-tile-value');
    await expect(value).toHaveText(ZONE.initial);
    const colored = await value.evaluate(
      (node) => getComputedStyle(node).backgroundColor,
    );
    await chooseVote(page);
    await expect(value).toHaveText('—');
    await expect(tile(page)).not.toContainText(ZONE.initial);
    await expect(tile(page)).not.toContainText('초기 급지');
    await expect(tile(page)).toContainText('민심 급지');
    await expect(label(page)).toContainText('—');
    // 회색: 붉은색·초록색·파란색 값의 차이가 작다. 급지 색은 그렇지 않다.
    const spread = (color: string) => {
      const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return Math.max(r, g, b) - Math.min(r, g, b);
    };
    expect(spread(colored)).toBeGreaterThan(40);
    await expect
      .poll(async () =>
        spread(
          await value.evaluate(
            (node) => getComputedStyle(node).backgroundColor,
          ),
        ),
      )
      .toBeLessThan(20);
  },
);

test(
  'UC-MAP-001-E2 끝까지 올린 시트를 내리면 처음 높이가 되고 한 번 더 내리면 닫힌다',
  uc('UC-MAP-001-E2'),
  async ({ page }) => {
    await openMap(page);
    await openZone(page);
    const first = await top(sheet(page));
    await raise(page);
    expect(await top(sheet(page))).toBeLessThan(first);
    await drag(page, grabber(page), 120);
    await expect(grabber(page)).toHaveAccessibleName('상세 펼치기');
    await expect.poll(() => top(sheet(page))).toBe(first);
    await settled(sheet(page));
    await drag(page, grabber(page), 120);
    await expect(sheet(page)).toHaveCount(0);
    await expect(level(page)).toBeVisible();
    await expect(label(page)).toBeVisible();
  },
);

for (const { width, height } of [
  { width: 360, height: 640 },
  { width: 863, height: 360 },
])
  test(
    `UC-MAP-001-E3 ${width}×${height}에서 가로로 넘치지 않고 마지막 단지까지 닿는다`,
    uc('UC-MAP-001-E3'),
    async ({ page }) => {
      const expectNoOverflow = async () => {
        // 시트 안쪽은 따로 스크롤되므로 문서 폭과 함께 본다.
        const wide = await page.evaluate(() =>
          [
            document.documentElement,
            ...Array.from(
              document.querySelectorAll('.shell-detail, .shell-detail *'),
            ),
          ]
            .filter(
              (node) =>
                node.scrollWidth > node.clientWidth &&
                /auto|scroll|visible/.test(getComputedStyle(node).overflowX) &&
                node.getBoundingClientRect().left + node.scrollWidth >
                  window.innerWidth,
            )
            .map((node) => node.className || node.tagName),
        );
        expect(wide).toEqual([]);
      };
      await page.setViewportSize({ width, height });
      await openMap(page);
      await expectNoOverflow();
      await openZone(page);
      await expectNoOverflow();
      await raise(page);
      await expectNoOverflow();

      const title = sheet(page).getByRole('heading', {
        name: ZONE.name,
        exact: true,
      });
      const place = await title.boundingBox();
      const last = complexes(page).last();
      await expect(last).not.toBeInViewport({ ratio: 1 });
      await expect(async () => {
        await drag(page, content(page), -100);
        await expect(last).toBeInViewport({ ratio: 1, timeout: 500 });
      }).toPass({ timeout: 15_000 });
      // 이름은 그대로 있고 급지 칸은 목록과 함께 올라갔다.
      expect(await title.boundingBox()).toEqual(place);
      await expect(tile(page)).not.toBeInViewport({ ratio: 1 });
      await last.tap();
      await expect(last).toHaveAttribute('aria-pressed', 'true');
    },
  );

test(
  'UC-MAP-001-E4 지도 상태 조회가 실패하면 칩이 알리고 상태 시트에서 다시 불러온다',
  uc('UC-MAP-001-E4'),
  async ({ page }) => {
    // 백엔드는 이 장애를 만들 수 없어 이 요청만 바꾼다. 다시 불러올 때는 실제 응답이다.
    const status = '**/api/v1/map/status';
    await page.route(status, (route) => route.fulfill({ status: 500 }));
    await page.goto('/');
    await expect(chip(page)).toHaveText('불러오지 못했어요');
    await chip(page).tap();
    const dialog = page.getByRole('dialog', { name: '초기 급지 상태' });
    const retry = dialog.getByRole('button', { name: '다시 불러오기' });
    await expect(retry).toBeVisible();
    await page.unroute(status);
    await retry.tap();
    // 시드: 초기 급지가 2급지 4곳, 3급지 1곳, 없음 1곳.
    await expect(dialog.getByRole('listitem')).toHaveText([
      '1급지0곳',
      '2급지4곳',
      '3급지1곳',
      '4급지0곳',
      '5급지0곳',
    ]);
    await expect(retry).toHaveCount(0);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(chip(page)).toHaveText('초기 급지');
  },
);
