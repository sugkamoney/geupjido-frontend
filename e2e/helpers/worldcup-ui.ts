import { expect, type Locator, type Page } from '@playwright/test';

/** The worldcup is the screen of a tab on a phone, and a window from 768px. */
export type WorldcupKind = 'screen' | 'window';
export const kindOf = (isMobile: boolean): WorldcupKind =>
  isMobile ? 'screen' : 'window';

const CARD = {
  screen: '.wcm-card',
  window: '.wcw-card',
};
const RATIO = {
  screen: '.wcm-ratio',
  window: '.wcw-ratio',
};
export function worldcupUi(page: Page, kind: WorldcupKind) {
  const root =
    kind === 'screen' ? page.locator('.wcm') : page.getByRole('dialog');
  return {
    root,
    title: '둘 중 어디에 살고 싶으세요?',
    cards: root.locator(CARD[kind]),
    /** What answers a match is the card itself. */
    pickers: root.locator(CARD[kind]),
    ratios: root.locator(RATIO[kind]),
    skip: root.getByRole('button', {
      name: '둘 다 잘 모르겠어요',
      exact: true,
    }),
    /** The button of a complex that can still be picked. */
    pick: (name: string) =>
      root.getByRole('button', {
        name: new RegExp(` ${name},.*이 단지 고르기$`),
      }),
    /**
     * Complexes picked on this page. The window counts the set instead and the
     * phone, which has no such count, the day.
     */
    picks: (count: number, set = count) =>
      root.getByText(`${set} / ${kind === 'screen' ? '60판' : '10'}`, {
        exact: true,
      }),
    today: (count: number) =>
      root.getByText(`${count} / ${kind === 'screen' ? '60판' : '30'}`, {
        exact: true,
      }),
    /** The phone has no close button: another tab takes over. */
    close: (kind === 'screen'
      ? page
          .getByRole('navigation', { name: '주 메뉴' })
          .getByRole('button', { name: '지도', exact: true })
      : root.getByRole('button', { name: '월드컵 닫기' })) as Locator,
  };
}
/** Walks through the explanation of either of the two, if it shows. */
export async function passIntroduction(page: Page) {
  const root = page.locator('.wcm, dialog.worldcup-dialog');
  await expect(root).toBeVisible();
  const next = root.getByRole('button', {
    name: /^(다음|10판 시작하기)$/,
  });
  while (await next.count()) await next.click();
}
