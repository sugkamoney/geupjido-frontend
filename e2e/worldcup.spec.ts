import { expect, test, type Page } from '@playwright/test';
import {
  kindOf,
  passIntroduction,
  worldcupUi,
  type WorldcupKind,
} from './helpers/worldcup-ui';
/** Screens that only the compact play has, on the desktop browser. */
const COMPACT = { width: 1100, height: 800 };
async function open(
  page: Page,
  isMobile: boolean,
  scenario = 'mixed',
  kind: WorldcupKind = kindOf(isMobile),
) {
  await page.goto(`/worldcup?scenario=${scenario}`);
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  if (!isMobile)
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
  await passIntroduction(page);
  await expect(worldcupUi(page, kind).cards).toHaveCount(2);
}
test('entry, hidden grades, whole card choice, skip, own timeline and focus restoration', async ({
  page,
  isMobile,
}) => {
  // The example routes play in page memory and never reach the server.
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/'))
      requests.push(request.url());
  });
  await open(page, isMobile);
  const ui = worldcupUi(page, kindOf(isMobile));
  const dialog = ui.root;
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { name: ui.title })).toBeFocused();
  const grades = dialog.getByText('초기 급지');
  const picked = page.locator('[data-picked=true]').and(ui.cards);
  const dimmed = page.locator('[data-dimmed=true]').and(ui.cards);
  await expect(grades).toHaveCount(0);
  if (isMobile) await ui.cards.first().tap();
  else await ui.cards.first().click();
  await expect(ui.picks(1)).toBeVisible();
  await expect(picked).toHaveCount(1);
  await expect(grades).toHaveCount(2);
  await expect(dialog.getByText('53%', { exact: true })).toBeVisible();
  await expect(dimmed).toHaveCount(1);
  await expect(ui.skip).toBeEnabled();
  await ui.skip.click();
  if (!isMobile)
    await expect(dialog.locator('[data-state=skipped]')).toHaveCount(1);
  await expect(dimmed).toHaveCount(0);
  await expect(ui.picks(1, 2)).toBeVisible();
  await ui.close.click();
  await expect(dialog).toHaveCount(0);
  if (!isMobile)
    await expect(
      page.getByRole('button', { name: '월드컵 시작', exact: true }),
    ).toBeFocused();
  if (!isMobile) {
    await expect(page.getByText('나', { exact: true })).toBeVisible();
    await page.locator('.worldcup-timeline-cell').first().click();
    await expect(
      page.getByRole('heading', { name: '압구정', exact: true }),
    ).toBeVisible();
  }
  expect(requests).toEqual([]);
});
test('first explanation once even after close without starting and from zone detail', async ({
  page,
  isMobile,
}) => {
  await page.goto('/map-exploration/fixtures');
  await page.getByRole('combobox', { name: '지역 검색' }).fill('압구정');
  await page.getByRole('option').first().click();
  const ui = worldcupUi(page, kindOf(isMobile));
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
  // A zone comparison opens without the explanation.
  await expect(ui.cards).toHaveCount(2);
  await expect(page.locator('.worldcup-picks')).toHaveCount(0);
  await ui.close.click();
  await expect(ui.root).toHaveCount(0);
  if (!isMobile)
    await expect(
      page.getByRole('button', { name: '이 권역 단지 비교하기' }),
    ).toBeFocused();
  await page.getByRole('button', { name: '이 권역 단지 비교하기' }).click();
  await expect(ui.cards).toHaveCount(2);
  await expect(
    page.locator(isMobile ? '.wcm-zone b' : '.wcw-zone b'),
  ).toHaveText(['압구정', '압구정']);
  await ui.close.click();
  // So the general worldcup still explains itself, once.
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  if (!isMobile)
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
  await expect(ui.root).toContainText('내가 살고 싶은 곳');
  await ui.close.click();
  await page.reload();
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  if (!isMobile)
    await page
      .getByRole('button', { name: '월드컵 시작', exact: true })
      .click();
  await expect(ui.cards).toHaveCount(2);
  await expect(
    page.getByRole('button', { name: '다음', exact: true }),
  ).toHaveCount(0);
});
test('pending close/reopen cancels old success and failure retry commits once', async ({
  page,
  isMobile,
}) => {
  const ui = worldcupUi(page, kindOf(isMobile));
  await open(page, isMobile, 'pending');
  await ui.pickers.first().click();
  await expect(page.getByText('선택을 보내고 있어요.')).toBeVisible();
  await ui.close.click();
  await page
    .getByRole('button', {
      name: isMobile ? '월드컵' : '월드컵 시작',
      exact: true,
    })
    .click();
  await expect(ui.picks(0)).toBeVisible();
  await page.waitForTimeout(5100);
  await expect(ui.picks(0)).toBeVisible();
  await ui.close.click();
  await open(page, isMobile, 'pending');
  await ui.pickers.first().click();
  await expect(page.getByText('선택을 보내고 있어요.')).toBeVisible();
  // Also on a phone, where the tab bar is outside the worldcup.
  await ui.close.focus();
  await expect(ui.picks(1)).toBeVisible({ timeout: 7000 });
  await expect(ui.close).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ui.root).toHaveCount(0);
  await open(page, isMobile, 'failure');
  await ui.pickers.first().click();
  await expect(page.getByRole('alert')).toContainText(
    '선택 결과를 확인하지 못했어요',
  );
  await expect(ui.picks(0)).toBeVisible();
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await expect(ui.picks(1)).toBeVisible();
});
test('keyboard focus trap, inert background, IME Escape, scroll lock and reduced motion', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '모바일 월드컵은 대화상자가 아니라 탭 화면');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, isMobile, 'hidden');
  const dialog = page.getByRole('dialog');
  expect(await page.locator('body').evaluate((n) => n.style.overflow)).toBe(
    'hidden',
  );
  await page
    .locator('.shell-nav-item')
    .first()
    .evaluate((node) => node.focus());
  expect(
    await dialog.evaluate((node) => node.contains(document.activeElement)),
  ).toBe(true);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    expect(
      await dialog.evaluate((n) => n.contains(document.activeElement)),
    ).toBe(true);
  }
  await dialog.dispatchEvent('compositionstart');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.dispatchEvent('compositionend');
  const ui = worldcupUi(page, kindOf(isMobile));
  await ui.pickers.first().focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(ui.picks(1)).toBeVisible();
  await expect(ui.ratios).toHaveCount(0);
  await expect(ui.skip).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await page.locator('body').evaluate((n) => n.style.overflow)).toBe('');
});
test('short narrow screen, long copy and touch keep close/skip reachable without horizontal overflow', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize({
    width: isMobile ? 320 : 800,
    height: isMobile ? 460 : 600,
  });
  const kind = isMobile ? 'screen' : 'compact';
  await open(page, isMobile, 'long', kind);
  const ui = worldcupUi(page, kind);
  const box = isMobile ? page.locator('.wcm-page') : ui.root;
  // The cards of a phone slide in from the right first.
  await expect
    .poll(() => box.evaluate((n) => n.scrollWidth <= n.clientWidth))
    .toBe(true);
  await ui.skip.scrollIntoViewIfNeeded();
  await expect(ui.skip).toBeInViewport({ ratio: 1 });
  if (isMobile) await ui.skip.tap();
  else await ui.skip.click();
  if (isMobile) await expect(ui.today(1)).toBeAttached();
  else await expect(page.getByText('넘긴 판은 담기지 않아요')).toBeAttached();
  await ui.close.click();
  await expect(ui.root).toHaveCount(0);
});
test('desktop centers the window and preserves timeline scroll/filter/sparse policy', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '타임라인은 desktop 전용');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, false);
  const box = await page.locator('.wcw').boundingBox();
  expect(box!.width).toBe(1048);
  expect(Math.abs(box!.x + box!.width / 2 - 960)).toBeLessThan(1);
  expect(Math.abs(box!.y + box!.height / 2 - 540)).toBeLessThan(1);
  await page.screenshot({ path: 'test-results/worldcup-desktop.png' });
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
  const list = page.getByLabel('타임라인 목록', { exact: true });
  await list.evaluate((n) => {
    n.scrollTop = 180;
  });
  await page.locator('.worldcup-timeline-cell').nth(4).click();
  await expect(
    page.getByRole('heading', { name: '압구정', exact: true }),
  ).toBeVisible();
  expect(await list.evaluate((n) => n.scrollTop)).toBe(180);
  await page.locator('.worldcup-timeline-cell').nth(5).click();
  await expect(
    page.getByRole('heading', { name: '청담', exact: true }),
  ).toBeVisible();
  expect(await list.evaluate((n) => n.scrollTop)).toBe(180);
  await page.getByRole('button', { name: '청담만', exact: true }).click();
  expect(await list.evaluate((n) => n.scrollTop)).toBe(0);
  await page.goto('/worldcup?scenario=sparse');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await expect(page.getByText('월드컵 타임라인', { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: '월드컵 시작' })).toBeEnabled();
});
test('twenty-one choices continue with twenty filled cells and feedback resets after 2.4 seconds', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'My Picks는 768~1100px의 기존 화면에만 있음');
  await page.setViewportSize(COMPACT);
  await open(page, false, 'hidden', 'compact');
  await page.clock.install();
  for (let i = 1; i <= 21; i++) {
    await page.locator('.worldcup-card button').first().click();
    await page.clock.runFor(140);
    await expect(
      page.getByText(`${i}개의 선택이 담겼어요`, { exact: true }),
    ).toBeVisible();
    await page.clock.runFor(660);
    await expect(
      page.getByRole('button', { name: '잘 모르겠어요' }),
    ).toBeEnabled();
  }
  await expect(page.locator('.worldcup-board [data-filled=true]')).toHaveCount(
    20,
  );
  await expect(page.locator('.worldcup-board b')).toHaveText('21개');
  await page.clock.runFor(1740);
  await expect(
    page.getByText('고른 곳은 계속 담겨요', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.worldcup-card')).toHaveCount(2);
  await page.getByRole('button', { name: '월드컵 닫기' }).click();
  await page.getByRole('button', { name: '월드컵 시작', exact: true }).click();
  await expect(page.getByText('21개의 선택이 담겼어요')).toBeVisible();
});
test('revealed choice keeps primary crown button and original illustration crop', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '768~1100px의 기존 화면에만 있음');
  await page.setViewportSize(COMPACT);
  await page.goto('/worldcup');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page.getByRole('button', { name: '월드컵 시작', exact: true }).click();
  const illustration = page.locator('.worldcup-explanation');
  const geometry = await illustration.evaluate((n) => ({
    width: n.clientWidth,
    height: n.clientHeight,
    imgWidth: n.querySelector('img')?.clientWidth ?? n.clientWidth,
  }));
  expect(geometry.width).toBe(220);
  expect(geometry.height).toBe(181);
  expect(geometry.imgWidth).toBeGreaterThan(500);
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.locator('.worldcup-card button').first().click();
  const picked = page.locator('.worldcup-card[data-picked=true]');
  await expect(picked).toBeVisible();
  expect(
    await picked
      .locator('button')
      .evaluate((n) => getComputedStyle(n).backgroundColor),
  ).toBe('rgb(21, 120, 251)');
  await expect(picked.locator('.ui-crown')).toBeVisible();
  expect(
    await picked
      .locator('.ui-crown')
      .evaluate((n) => (n as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
});
test('blocked storage, reverse focus trap, responsive focus return and asset loading', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await open(page, isMobile);
  const ui = worldcupUi(page, kindOf(isMobile));
  if (!isMobile) {
    await ui.close.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(
      ui.root.getByRole('button', { name: '내 선택 지도', exact: true }),
    ).toBeFocused();
  }
  // The pictures may still be on their way when the cards show.
  for (const img of await ui.root.locator('img').all())
    await expect
      .poll(() =>
        img.evaluate(
          (n) =>
            (n as HTMLImageElement).complete &&
            (n as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
  await ui.close.click();
  await page
    .getByRole('button', {
      name: isMobile ? '월드컵' : '월드컵 시작',
      exact: true,
    })
    .click();
  await expect(ui.cards).toHaveCount(2);
  await expect(
    page.getByRole('button', { name: '다음', exact: true }),
  ).toHaveCount(0);
  if (!isMobile) {
    // The window turns into the screen of a tab.
    await page.setViewportSize({ width: 390, height: 460 });
    const screen = worldcupUi(page, 'screen');
    await expect(screen.cards).toHaveCount(2);
    await expect(ui.root).toHaveCount(0);
    await screen.close.click();
    await expect(screen.root).toHaveCount(0);
    await expect(screen.close).toBeFocused();
  }
});
test('skip reveals both grades and neutral ratio chips; mobile layout stays stacked', async ({
  page,
  isMobile,
}, testInfo) => {
  await open(page, isMobile);
  await page.screenshot({ path: testInfo.outputPath('match.png') });
  if (isMobile) {
    const cards = page.locator('.wcm-card');
    const a = await cards.nth(0).boundingBox(),
      b = await cards.nth(1).boundingBox();
    expect(b!.y).toBeGreaterThan(a!.y + a!.height);
  }
  const ui = worldcupUi(page, kindOf(isMobile));
  await ui.skip.click();
  await expect(ui.ratios).toHaveCount(2);
  await expect(ui.root.getByText('초기 급지')).toHaveCount(2);
  await expect(page.locator('[data-dimmed=true]').and(ui.cards)).toHaveCount(0);
  expect(
    await ui.ratios.first().evaluate((n) => getComputedStyle(n).color),
  ).toBe('rgb(95, 101, 112)');
  // A skipped round fills the set of the window but is no pick.
  await expect(ui.picks(0, 1)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('skipped.png') });
});
