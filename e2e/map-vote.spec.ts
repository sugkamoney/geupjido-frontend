import { expect, test, type Locator, type Page } from '@playwright/test';
import { mapStatusFixture } from '../src/features/map-status/map-status-card.fixture';
import {
  cityRecord,
  detailRecord,
  zoneRecord,
} from '../src/features/map-exploration/api/test-data';

const city = {
  ...cityRecord,
  bounds: { west: 126.98, south: 37.47, east: 127.05, north: 37.53 },
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/worldcup/**', (route) =>
    route.request().url().includes('/timeline')
      ? route.fulfill({ json: { items: [] } })
      : route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  await page.route('**/api/v1/rankings/**', (route) =>
    route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }),
  );
  await page.route('**/api/v1/map/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = path.endsWith('/cities')
      ? [city]
      : path.endsWith('/zones')
        ? [zoneRecord]
        : path.endsWith('/complexes')
          ? []
          : path.endsWith('/search')
            ? { cities: [], zones: [], complexes: [] }
            : path.endsWith('/status')
              ? mapStatusFixture
              : { ...detailRecord, zone: zoneRecord, complexes: [] };
    await route.fulfill({ json });
  });
});

const voteButton = (page: Page) =>
  page.getByRole('button', { name: '투표하러 가기(월드컵 열기)' });
const bubble = (page: Page) => page.locator('.map-vote-bubble');

async function rectOf(locator: Locator) {
  const box = await locator.boundingBox();
  return (
    box && { ...box, right: box.x + box.width, bottom: box.y + box.height }
  );
}

async function gapBelowCard(page: Page) {
  const button = await rectOf(voteButton(page));
  const card = await rectOf(page.locator('.map-status-summary'));
  return button && card && button.y - card.bottom;
}

test('sits 12 below the status card and moves under the open popover', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(voteButton(page)).toBeVisible();
  // 12 below the card (88 tall on the initial basis), right edge on its own.
  await expect.poll(() => gapBelowCard(page)).toBe(12);
  const button = (await rectOf(voteButton(page)))!;
  expect(button).toMatchObject({ x: 1824, width: 80, height: 80 });
  await expect(bubble(page)).toBeVisible();
  expect((await rectOf(bubble(page)))!.right).toBe(1812);
  await expect(voteButton(page)).toHaveAccessibleDescription(
    '민심 급지는 표로 정해져요. 한 표 보태 볼까요?',
  );

  // The vote basis card is taller; the button follows it.
  await page.getByRole('radio', { name: '민심 급지' }).click();
  await expect.poll(() => gapBelowCard(page)).toBe(12);
  expect((await rectOf(voteButton(page)))!.x).toBe(1824);

  await page.getByRole('button', { name: '민심 급지 지도 상태' }).click();
  const popover = page.getByRole('region', { name: '민심 급지 상태' });
  await expect(popover).toBeVisible();
  const panel = (await rectOf(popover))!;
  await expect
    .poll(async () => (await rectOf(voteButton(page)))?.y)
    .toBe(panel.bottom + 12);
  expect((await rectOf(voteButton(page)))!.x).toBe(1824);
});

test('opens the worldcup once from an open popover and returns focus', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.getByRole('button', { name: '초기 급지 지도 상태' }).click();
  await expect(
    page.getByRole('region', { name: '초기 급지 상태' }),
  ).toBeVisible();
  await voteButton(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('region', { name: '초기 급지 상태' }),
  ).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(voteButton(page)).toBeFocused();
});

test('hides only the bubble when a panel leaves no room at 900', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 900, height: 720 });
  await page.goto('/');
  await expect(bubble(page)).toBeVisible();
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.locator('.shell-left-panel')).toBeVisible();
  await expect(bubble(page)).toBeHidden();
  await expect(voteButton(page)).toBeVisible();
  const panel = (await rectOf(page.locator('.shell-left-panel')))!;
  expect((await rectOf(voteButton(page)))!.x).toBeGreaterThan(panel.right);
});

test('the bubble sways 4 without moving the box that decides its room', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(bubble(page)).toBeVisible();
  // The fallback font is wider; a late swap would move the resting box.
  await page.evaluate(() => document.fonts.ready);
  const painted = bubble(page).locator('span');
  /** Stops the sway at `time` and reads both boxes. */
  const at = (time: number) =>
    painted.evaluate((node, currentTime) => {
      const [sway] = node.getAnimations();
      sway?.pause();
      if (sway) sway.currentTime = currentTime;
      const timing = sway?.effect?.getTiming();
      return {
        painted: node.getBoundingClientRect().x,
        resting: node.parentElement!.getBoundingClientRect().x,
        duration: timing?.duration,
        iterations: timing?.iterations,
      };
    }, time);
  const start = await at(0);
  const middle = await at(1200);
  expect(start).toMatchObject({ duration: 2400, iterations: Infinity });
  expect(start.painted).toBe(start.resting);
  expect(middle.resting).toBe(start.resting);
  expect(middle.painted - start.painted).toBeCloseTo(-4, 2);

  // At the edge of its room beside the ranking (8 and the sway's 4), both ends
  // of the sway agree. The edge follows from how wide this system draws the text.
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.locator('.shell-left-panel')).toBeVisible();
  const near = 960;
  await page.setViewportSize({ width: near, height: 720 });
  const spare = () =>
    page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      return (
        box('.map-vote-bubble').left - box('.shell-left-panel').right - 8 - 4
      );
    });
  // The card moves once more after the switch does: wait until it rests.
  await expect
    .poll(async () => {
      const before = await spare();
      await page.waitForTimeout(200);
      return before < near / 2 && before === (await spare());
    })
    .toBe(true);
  await expect(bubble(page)).toBeVisible();
  const edge = near - Math.floor(await spare());
  for (const time of [0, 1200]) {
    await page.setViewportSize({ width: edge, height: 720 });
    // Less than 1 to spare, so one px narrower has to hide it.
    await expect.poll(async () => Math.floor(await spare())).toBe(0);
    await expect(bubble(page)).toBeVisible();
    await at(time);
    await page.setViewportSize({ width: edge - 1, height: 720 });
    await expect(bubble(page)).toBeHidden();
    await page.setViewportSize({ width: edge, height: 720 });
    await expect(bubble(page)).toBeVisible();
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await painted.evaluate((node) => node.getAnimations().length)).toBe(0);
});

const overlaps = (
  a: { x: number; y: number; right: number; bottom: number },
  b: { x: number; y: number; right: number; bottom: number },
) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;

for (const layout of ['zone', 'ranking + zone'] as const) {
  test(`keeps the vote entry in place beside the ${layout} panels at 1920`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The vote entry is desktop-only.');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    await expect(bubble(page)).toBeVisible();
    await page.getByRole('button', { name: '구 예시구' }).click();
    await page.getByRole('button', { name: '권역 예시권역' }).click();
    if (layout === 'ranking + zone')
      await page.getByRole('button', { name: '랭킹', exact: true }).click();
    const panels = page.locator(
      layout === 'zone' ? '.shell-detail' : '.shell-detail, .shell-left-panel',
    );
    await expect(panels).toHaveCount(layout === 'zone' ? 1 : 2);
    // The panels open on the left: the entry keeps its 1920 spot and bubble.
    await expect.poll(() => gapBelowCard(page)).toBe(12);
    await expect(bubble(page)).toBeVisible();
    const button = (await rectOf(voteButton(page)))!;
    const tip = (await rectOf(bubble(page)))!;
    expect(button.x).toBe(1824);
    expect(tip.right).toBe(1812);
    for (const panel of await panels.all()) {
      const box = (await rectOf(panel))!;
      expect(overlaps(button, box)).toBe(false);
      expect(overlaps(tip, box)).toBe(false);
    }
  });
}

test('mobile web has no vote entry', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile-only check.');
  await page.goto('/');
  await expect(page.getByRole('region', { name: /^지도$/ })).toBeVisible();
  await expect(voteButton(page)).toBeHidden();
});

test('the spinning ring adds no phantom scroll to the card stack', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.getByRole('button', { name: '초기 급지 지도 상태' }).click();
  await expect(
    page.getByRole('region', { name: '초기 급지 상태' }),
  ).toBeVisible();
  const content = page.locator('.exploration-status-card-slot > div');
  for (let sample = 0; sample < 6; sample += 1) {
    const [scroll, height] = await content.evaluate((node) => [
      node.scrollHeight,
      Math.ceil(node.getBoundingClientRect().height),
    ]);
    expect(scroll, `sample ${sample}`).toBeLessThanOrEqual(height);
    await page.waitForTimeout(170);
  }
  await expect(
    page.locator('.exploration-status-card-slot'),
  ).not.toHaveAttribute('data-scrollable');
});

test('a scrolling card stack hides the bubble instead of clipping it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The vote entry is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 440 });
  await page.goto('/');
  await page.getByRole('radio', { name: '민심 급지' }).click();
  await page.getByRole('button', { name: '민심 급지 지도 상태' }).click();
  const slot = page.locator('.exploration-status-card-slot');
  await expect(slot).toHaveAttribute('data-scrollable');
  await expect(page.locator('.map-vote-bubble')).toBeHidden();
});

test('hover speeds the ring up without restarting its turn', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Hover is desktop-only.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(voteButton(page)).toBeVisible();
  const ring = () =>
    voteButton(page).evaluate((node) => {
      const [turn] = node.getAnimations({ subtree: true });
      return {
        rate: turn?.playbackRate,
        duration: turn?.effect?.getTiming().duration,
      };
    });
  expect(await ring()).toEqual({ rate: 1, duration: 3000 });
  await voteButton(page).hover();
  // Same 3s timing at double rate: one turn per 1.5s, progress kept.
  await expect.poll(ring).toEqual({ rate: 2, duration: 3000 });
  await page.mouse.move(10, 10);
  await expect.poll(ring).toEqual({ rate: 1, duration: 3000 });
});
