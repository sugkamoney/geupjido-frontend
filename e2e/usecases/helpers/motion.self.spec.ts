import { expect, test } from '@playwright/test';
import { readAnimations, readTransition } from './motion';

test('readTransition pairs properties with durations', async ({ page }) => {
  await page.setContent(
    '<div id="t" style="transition: opacity 240ms ease-out, transform 2.4s linear"></div>',
  );
  expect(await readTransition(page.locator('#t'))).toEqual([
    { property: 'opacity', durationMs: 240, easing: 'ease-out' },
    { property: 'transform', durationMs: 2400, easing: 'linear' },
  ]);
});

test('readTransition reuses the shorter list cyclically like CSS', async ({
  page,
}) => {
  await page.setContent(
    '<div id="t" style="transition-property: opacity, transform; transition-duration: 300ms; transition-timing-function: ease"></div>',
  );
  expect(await readTransition(page.locator('#t'))).toEqual([
    { property: 'opacity', durationMs: 300, easing: 'ease' },
    { property: 'transform', durationMs: 300, easing: 'ease' },
  ]);
});

test('readAnimations reads running animation timing', async ({ page }) => {
  await page.setContent(
    '<style>@keyframes spin{to{transform:rotate(1turn)}}</style><div id="a" style="animation: spin 3s linear infinite"></div>',
  );
  expect(await readAnimations(page.locator('#a'))).toEqual([
    { name: 'spin', durationMs: 3000, easing: 'linear', iterations: Infinity },
  ]);
});
