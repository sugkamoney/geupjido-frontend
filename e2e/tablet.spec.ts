import { expect, test } from '@playwright/test';

/** The project is 1024×768; portrait is the same tablet turned. */
for (const [name, size] of [
  ['landscape', { width: 1024, height: 768 }],
  ['portrait', { width: 768, height: 1024 }],
] as const) {
  test(`a tablet in ${name} has the rail and no tab bar`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/map-exploration/fixtures');
    await expect(page.locator('html')).toHaveAttribute('data-layout', 'tablet');
    const menu = page.getByRole('navigation', { name: '주 메뉴' });
    // The rail: on the left, as high as the window.
    expect(await menu.boundingBox()).toEqual({
      x: 0,
      y: 0,
      width: 64,
      height: size.height,
    });
    await expect(menu.getByRole('button', { name: '지도' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
}

test('typing on a tablet keeps the layout while the keyboard is open', async ({
  page,
}) => {
  await page.goto('/map-exploration/fixtures');
  const input = page.locator('.shell-search-row input');
  await input.tap();
  // A browser that makes the window lower instead of covering it.
  await page.setViewportSize({ width: 1024, height: 420 });
  await input.pressSequentially('압구정');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('압구정');
  await expect(page.locator('html')).toHaveAttribute('data-layout', 'tablet');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('html')).toHaveAttribute('data-layout', 'tablet');
});
