import { expect, type Page } from '@playwright/test';
import {
  cityRecord,
  detailRecord,
  zoneRecord,
} from '../../src/features/map-exploration/api/test-data';
import { mapStatusFixture } from '../../src/features/map-status/map-status-card.fixture';

const city = {
  ...cityRecord,
  bounds: { west: 126.98, south: 37.47, east: 127.05, north: 37.53 },
};

/** The real map (`/`) with one zone, and no ranking yet. */
export async function mapRoutes(page: Page) {
  await page.route('**/api/v1/worldcup/**', (route) =>
    route.fulfill({ json: { items: [] } }),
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
}

export const parts = {
  panel: '.shell-left-panel',
  detail: '.shell-detail',
  search: '.ui-search-field',
  basis: '.map-basis-switch',
  toast: '.map-basis-toast',
  chip: '.map-status-summary',
  popover: '.map-status-panel',
  vote: '.map-vote-button',
  controls: '.shell-map-controls',
} as const;
export type Part = keyof typeof parts;
export type Rect = { x: number; y: number; width: number; height: number };

/** Rounded boxes of the parts on screen, read in one frame. */
export const boxes = (page: Page) =>
  page.evaluate((selectors) => {
    const found: Record<string, Rect> = {};
    for (const [name, selector] of Object.entries(selectors)) {
      const node = document.querySelector(selector);
      // A list under a detail keeps its place, hidden.
      if (!node?.checkVisibility({ visibilityProperty: true })) continue;
      const box = node.getBoundingClientRect();
      found[name] = {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    }
    return found;
  }, parts) as Promise<Partial<Record<Part, Rect>>>;

export const openZone = async (page: Page) => {
  await page.getByRole('button', { name: '구 예시구' }).click();
  await page.getByRole('button', { name: '권역 예시권역' }).click();
  await expect(page.locator(parts.detail)).toBeVisible();
};
export const openRanking = async (page: Page) => {
  await page.getByRole('button', { name: '랭킹', exact: true }).click();
  await expect(page.locator(parts.panel)).toBeVisible();
};
/**
 * The rows get their final height with the web fonts. The browser then moves a
 * scrolled list to keep its rows in place, and Playwright scrolls a row that is
 * no longer whole before it taps, so a place read earlier is not the place of
 * the press. Call it once the text to measure is there.
 */
export const fontsLoaded = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
  });
export const ready = async (page: Page) => {
  await expect(page.locator('.map-status-trigger')).toContainText('초기 급지');
  await fontsLoaded(page);
};

/**
 * Unrounded widths of the parts sized by their text. Systems draw the same
 * font a few px wider or narrower, so edges below follow from these.
 */
export const textWidths = async (page: Page) => {
  const [chip, basis] = await page.evaluate(
    (selectors) =>
      selectors.map(
        (selector) =>
          document.querySelector(selector)!.getBoundingClientRect().width,
      ),
    [parts.chip, parts.basis],
  );
  return {
    basis: basis!,
    /** Whole px that the search leaves on top of the design's 115 and 158. */
    chipExtra: Math.max(0, Math.ceil(chip!) - 115),
    basisExtra: Math.max(0, Math.ceil(basis!) - 158),
  };
};

/** Stands in for a system that draws the font wider or narrower. */
export const setLetterSpacing = (page: Page, letterSpacing: string) =>
  page.addStyleTag({
    content: `* { letter-spacing: ${letterSpacing} !important; }`,
  });

export function expectNoOverlap(
  found: Partial<Record<Part, Rect>>,
  label: string,
) {
  const list = Object.entries(found);
  for (const [index, [a, one]] of list.entries())
    for (const [b, two] of list.slice(index + 1))
      expect(
        one.x < two.x + two.width &&
          two.x < one.x + one.width &&
          one.y < two.y + two.height &&
          two.y < one.y + one.height,
        `${label}: ${a} overlaps ${b}`,
      ).toBe(false);
}
