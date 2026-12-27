import { expect, test, type Page } from '@playwright/test';
import { routes } from './helpers/live-map';

/** What scrolls in a detail: the list, or on a phone all below the name. */
const scroller = (page: Page, isMobile: boolean) =>
  page.getByLabel(isMobile ? '권역 상세 내용' : '권역 단지 목록', {
    exact: true,
  });

test('shell panels, focus and search work without API or map keys', async ({
  page,
  isMobile,
}) => {
  // Reference size only; device defaults (e.g. WebKit 664px tall) remain in other scenarios.
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app-shell');
  await expect(
    page.getByText('검토용 화면 · 실제 지도와 데이터가 아닙니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /랭킹/ })).toBeDisabled();
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  await expect(page.getByRole('region', { name: '검토용 권역' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '권역 상세 닫기' }),
  ).toBeFocused();
  if (isMobile) {
    await expect(
      page.getByRole('button', { name: '이 권역 단지 비교하기' }),
    ).toBeVisible();
    await page.getByRole('button', { name: '상세 펼치기' }).tap();
    await expect(
      page.getByRole('button', { name: '상세 접기' }),
    ).toHaveAttribute('aria-expanded', 'true');
  } else {
    await page.getByRole('button', { name: '월드컵', exact: true }).click();
    await page.getByRole('button', { name: '패널 접기' }).click();
    await expect(
      page.getByRole('region', { name: '월드컵 타임라인 패널' }),
    ).toBeHidden();
    await page.getByRole('button', { name: '패널 펼치기' }).press('Enter');
    await expect(
      page.getByRole('region', { name: '월드컵 타임라인 패널' }),
    ).toBeVisible();
  }
  await page.getByRole('button', { name: '권역 상세 닫기' }).click();
  await expect(
    page.getByRole('button', { name: '검토 상세 열기' }),
  ).toBeFocused();
  await page.getByRole('searchbox', { name: '지역 검색' }).fill('한글 검색');
  if (isMobile) {
    await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeVisible();
    await page.getByRole('button', { name: '검색 닫기' }).click();
    await expect(page.getByRole('searchbox')).toBeFocused();
    await expect(page.getByRole('searchbox')).toHaveValue('한글 검색');
  }
  await page.getByRole('button', { name: '검색어 지우기' }).click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(
    page.getByRole('button', { name: '지도 전체 보기' }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('desktop geometry follows panel and detail state at 1920', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop geometry is checked on desktop project.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/app-shell');
  const search = page.getByRole('searchbox');
  const searchBox = page.locator('.ui-search-field');
  expect((await searchBox.boundingBox())?.x).toBe(80);
  // Figma Level Toggle/Vertical: right 16, 12 above zoom-in, 40×80.
  const toggle = page.getByRole('group', { name: '지도 표시 단위' });
  const toggleBox = (await toggle.boundingBox())!;
  const zoomIn = (await page
    .getByRole('button', { name: '지도 확대' })
    .boundingBox())!;
  expect(toggleBox).toMatchObject({ x: 1864, width: 40, height: 80 });
  expect(zoomIn.y - (toggleBox.y + toggleBox.height)).toBe(12);
  expect(
    await page.locator('.shell-search-row .shell-level-toggle').count(),
  ).toBe(0);
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  expect(
    (
      await page
        .getByRole('region', { name: '월드컵 타임라인 패널' })
        .boundingBox()
    )?.width,
  ).toBe(390);
  expect((await searchBox.boundingBox())?.x).toBe(470);
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  const detail = page.getByRole('region', { name: '검토용 권역' });
  expect(await detail.boundingBox()).toMatchObject({
    x: 476,
    y: 16,
    width: 360,
    height: 1048,
  });
  expect(await searchBox.boundingBox()).toMatchObject({
    x: 844,
    y: 16,
    width: 340,
    height: 44,
  });
  await page.getByRole('button', { name: '패널 접기' }).click();
  expect((await detail.boundingBox())?.x).toBe(76);
  expect((await searchBox.boundingBox())?.x).toBe(444);
  await search.fill('검토');
  await page.getByRole('button', { name: '구', exact: true }).click();
  await expect(detail).toBeHidden();
  expect((await searchBox.boundingBox())?.x).toBe(80);
});

test('lists scroll independently and retain their headers', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (!isMobile) await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  if (isMobile) await page.getByRole('button', { name: '상세 펼치기' }).tap();
  else await page.getByRole('button', { name: '월드컵', exact: true }).click();
  const detailList = scroller(page, isMobile);
  // The title of the list stays on a desktop, only the name on a phone.
  const title = page.getByRole('heading', {
    name: isMobile ? '검토용 권역' : '권역 안 단지 순위',
  });
  const titleBefore = await title.boundingBox();
  await detailList.focus();
  await detailList.press('End');
  await expect
    .poll(() => detailList.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  expect(await title.boundingBox()).toEqual(titleBefore);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  if (!isMobile) {
    const timeline = page.getByLabel('타임라인 목록', { exact: true });
    expect(await timeline.evaluate((element) => element.scrollTop)).toBe(0);
    await timeline.hover();
    await page.mouse.wheel(0, 900);
    await expect
      .poll(() => timeline.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
  }
});

test('review layouts handle long text, short heights and widths without clipping close controls', async ({
  page,
}) => {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 800, height: 600 },
    { width: 320, height: 568 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/app-shell');
    await page.getByRole('button', { name: '긴 문구 검토' }).click();
    if (size.width >= 768)
      await page.getByRole('button', { name: '월드컵', exact: true }).click();
    await page.getByRole('button', { name: '검토 상세 열기' }).click();
    const close = page.getByRole('button', { name: '권역 상세 닫기' });
    const rect = await close.boundingBox();
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(size.width);
    expect(rect!.y + rect!.height).toBeLessThanOrEqual(size.height);
    await close.click();
    await expect(
      page.getByRole('button', { name: '검토 상세 열기' }),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test('mobile search traps focus, preserves IME Escape and restores its field', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Full screen search is a mobile review policy.');
  await page.goto('/app-shell');
  const input = page.getByRole('searchbox');
  await input.tap();
  const dialog = page.getByRole('dialog', { name: '지역 검색' });
  await expect(dialog).toBeVisible();
  await input.fill('입력 유지');
  await input.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: '검색 닫기' }).focus();
  await page.keyboard.press('Tab');
  await expect(input).toBeFocused();
  await input.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('입력 유지');
  // Reopening an already focused input must also work by touch.
  await input.tap();
  await expect(dialog).toBeVisible();
});

test('layout changes preserve usable focus and leave mobile search mode behind', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Resize continuity is checked in desktop Chromium.');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '월드컵', exact: true }).click();
  await page.getByLabel('타임라인 목록', { exact: true }).focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('button', { name: '지도', exact: true }),
  ).toBeFocused();
  await page.getByRole('searchbox').click();
  await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('dialog', { name: '지역 검색' })).toBeHidden();
});

test('responsive transitions rescue focus from removed mobile controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Resize focus continuity uses desktop Chromium.');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  await page.getByRole('button', { name: '상세 펼치기' }).focus();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    page.getByRole('button', { name: '권역 상세 닫기' }),
  ).toBeFocused();
  await page.getByLabel('권역 단지 목록', { exact: true }).focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('button', { name: '권역 상세 닫기' }),
  ).toBeFocused();
  await page.getByRole('searchbox').click();
  await page.getByRole('button', { name: '검색 닫기' }).focus();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByRole('searchbox')).toBeFocused();
});

test('level toggle keeps its focus across the compact breakpoint', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Resize focus continuity uses desktop Chromium.');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/app-shell');
  for (const name of ['권역', '구']) {
    const button = page.getByRole('button', { name, exact: true });
    await button.focus();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(button).toBeFocused();
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(button).toBeFocused();
  }
  // The sheet of a phone takes the place of the toggle, so it gets the focus.
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  const zone = page.getByRole('button', { name: '권역', exact: true });
  await zone.focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(zone).toBeHidden();
  await expect(
    page.getByRole('button', { name: '권역 상세 닫기' }),
  ).toBeFocused();
});

test('focus on what only one layout has goes to the map in the other', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Resize focus continuity uses desktop Chromium.');
  const phone = { width: 390, height: 844 };
  const desktop = { width: 1280, height: 800 };
  const map = page.getByRole('button', { name: '지도', exact: true });
  const chip = page.getByRole('button', { name: /지도 상태$/ });
  await routes(page);
  await page.setViewportSize(phone);
  await page.goto('/');
  await page.getByRole('radio', { name: '초기 급지' }).focus();
  await page.setViewportSize(desktop);
  await expect(map).toBeFocused();
  await page.getByRole('button', { name: '지도 확대' }).focus();
  await page.setViewportSize(phone);
  await expect(map).toBeFocused();
  await chip.focus();
  await page.setViewportSize(desktop);
  await expect(map).toBeFocused();
  await page.setViewportSize(phone);
  await chip.click();
  await expect(page.locator('.bottom-sheet')).toBeVisible();
  await page.setViewportSize(desktop);
  await expect(page.locator('.bottom-sheet')).toHaveCount(0);
  await expect(map).toBeFocused();
});

test('narrow desktop search inside a detail does not obscure the remaining map frame', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Narrow desktop map frame is a desktop scenario.');
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  const frame = page.locator('.shell-map-placeholder');
  expect((await frame.boundingBox())!.height).toBe(600);
});

test('narrow desktop keeps the detail and search clear of the map controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Narrow desktop map controls are a desktop scenario.');
  // Timeline panel: detail x 476 ending 8 left of the map controls (right
  // 16 + 40); search 16 inside it at x 492, 328 wide or to the detail's inset.
  for (const [width, field] of [
    [1024, 328],
    [800, 800 - 476 - 64 - 32],
  ] as const) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto('/app-shell');
    await page.getByRole('button', { name: '월드컵', exact: true }).click();
    await page.getByRole('button', { name: '검토 상세 열기' }).click();
    const search = (await page
      .locator('.shell-search-input-row')
      .boundingBox())!;
    expect(search.x).toBe(492);
    expect(search.width).toBe(field);
    const controlsBox = (await page
      .locator('.shell-map-controls')
      .boundingBox())!;
    expect(search.x + search.width).toBeLessThanOrEqual(controlsBox.x - 8);
    const detailBox = (await page.locator('.shell-detail').boundingBox())!;
    expect(detailBox.x + detailBox.width).toBeLessThanOrEqual(
      controlsBox.x - 8,
    );
    // The last list row stays clear of the map controls once scrolled to.
    const list = page.getByLabel('권역 단지 목록', { exact: true });
    await list.evaluate(
      (element) => (element.scrollTop = element.scrollHeight),
    );
    const last = (await list.locator(':scope > *').last().boundingBox())!;
    expect(last.x + last.width).toBeLessThanOrEqual(controlsBox.x);
  }
  const controls = page.locator('.shell-map-controls');
  for (const name of [
    '구',
    '권역',
    '지도 확대',
    '지도 축소',
    '지도 전체 보기',
  ]) {
    const button = controls.getByRole('button', { name, exact: true });
    const box = (await button.boundingBox())!;
    // The topmost element at the button's centre must be the button itself.
    expect(
      await button.evaluate(
        (element, point) =>
          element.contains(document.elementFromPoint(point.x, point.y)),
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      ),
    ).toBe(true);
  }
  await controls.getByRole('button', { name: '구', exact: true }).click();
  await expect(
    controls.getByRole('button', { name: '구', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('touch sheet gestures stay separate from list scrolling and keyboard activation', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(
    !isMobile || browserName !== 'chromium',
    'Trusted touch swipe uses Chromium CDP; WebKit checks tap and keyboard in other scenarios.',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).tap();
  const handle = page.getByRole('button', { name: '상세 펼치기' });
  const rect = (await handle.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + 22 }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y - 90 }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect(page.getByRole('button', { name: '상세 접기' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  // A drag without a generated click must not swallow the following tap.
  await page.getByRole('button', { name: '상세 접기' }).tap();
  await expect(
    page.getByRole('button', { name: '상세 펼치기' }),
  ).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: '상세 펼치기' }).press('Enter');
  const list = scroller(page, isMobile);
  const listRect = (await list.boundingBox())!;
  const x = listRect.x + 80;
  const y = listRect.y + Math.min(listRect.height - 12, 150);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  for (const delta of [30, 60, 100])
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - delta }],
    });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect
    .poll(() => list.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: '상세 접기' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await client.detach();
});

test('text enlargement keeps navigation, search and close reachable', async ({
  page,
  isMobile,
}) => {
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  await page.evaluate(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(
        'h1, h2, h3, p, button span, .shell-level-toggle button, input',
      ),
    );
    const styles = elements.map((element) => ({
      element,
      size: parseFloat(getComputedStyle(element).fontSize),
      line: parseFloat(getComputedStyle(element).lineHeight),
    }));
    for (const { element, size, line } of styles) {
      element.style.fontSize = `${size * 2}px`;
      element.style.lineHeight = `${line * 2}px`;
    }
  });
  const close = page.getByRole('button', { name: '권역 상세 닫기' });
  if (isMobile) {
    const rect = await close.boundingBox();
    expect(rect!.width).toBeGreaterThanOrEqual(44);
    expect(rect!.height).toBeGreaterThanOrEqual(44);
  }
  await close.press('Enter');
  await expect(
    page.getByRole('button', { name: '검토 상세 열기' }),
  ).toBeFocused();
  await page.getByRole('searchbox').focus();
  await expect(page.locator('.ui-search-field')).toHaveCSS(
    'outline-style',
    'solid',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('map frame excludes search overlays and map controls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Adapter geometry is inspected on desktop.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  await page.getByRole('searchbox').fill('검토');
  const frame = (await page.locator('.shell-map-placeholder').boundingBox())!;
  const result = (await page.getByLabel('검색 콘텐츠').boundingBox())!;
  const controls = (await page
    .getByLabel('지도 조작', { exact: true })
    .boundingBox())!;
  expect(frame.y).toBeGreaterThanOrEqual(result.y + result.height);
  expect(frame.x + frame.width).toBeLessThanOrEqual(controls.x);
});

test('mobile search fills a shortened viewport with a compact input row', async ({
  page,
  isMobile,
}) => {
  test.skip(
    !isMobile,
    'Short viewport full-screen search is a mobile scenario.',
  );
  await page.goto('/app-shell');
  await page.getByRole('button', { name: '검토 상세 열기' }).click();
  await page.getByRole('searchbox').tap();
  await page.setViewportSize({ width: 390, height: 460 });
  const dialog = page.getByRole('dialog', { name: '지역 검색' });
  // Height follows the visualViewport resize event, which arrives on the next
  // rendering frame, so poll the whole box (y is already 0 before resizing).
  await expect
    .poll(() => dialog.boundingBox())
    .toEqual({ x: 0, y: 0, width: 390, height: 460 });
  expect(
    (await page.locator('.shell-search-input-row').boundingBox())!.height,
  ).toBeLessThanOrEqual(60);
  await page.getByRole('button', { name: '검색 닫기' }).tap();
  await expect(page.getByRole('searchbox')).toBeFocused();
});
