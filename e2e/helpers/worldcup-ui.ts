import { expect, type Page } from '@playwright/test';

/**
 * The worldcup looks different from 1101px, so the desktop project plays in the
 * window and the mobile projects in the compact play.
 */
export function worldcupUi(page: Page, compact: boolean) {
  const dialog = page.getByRole('dialog');
  return {
    title: compact ? '어디 살고 싶으세요?' : '둘 중 어디에 살고 싶으세요?',
    cards: dialog.locator(compact ? '.worldcup-card' : '.wcw-card'),
    /** What answers a match: the card itself in the window. */
    pickers: dialog.locator(compact ? '.worldcup-card button' : '.wcw-card'),
    ratios: dialog.locator(compact ? '.worldcup-ratio' : '.wcw-ratio'),
    skip: dialog.getByRole('button', {
      name: compact ? '잘 모르겠어요' : '둘 다 잘 모르겠어요',
      exact: true,
    }),
    /** The button of a complex that can still be picked. */
    pick: (name: string) =>
      dialog.getByRole('button', {
        name: compact
          ? new RegExp(`^${name} 선택$`)
          : new RegExp(` ${name},.*이 단지 고르기$`),
      }),
    /** Complexes picked on this page; the window counts the set instead. */
    picks: (count: number, set = count) =>
      dialog.getByText(
        compact
          ? count
            ? `${count}개의 선택이 담겼어요`
            : '아직 담긴 선택이 없어요'
          : `${set} / 10`,
        { exact: true },
      ),
    today: (count: number) =>
      dialog.getByText(
        compact ? `오늘 일반 월드컵 ${count} / 60판` : `${count} / 30`,
        { exact: true },
      ),
  };
}
/** Walks through the explanation of either screen, if it shows. */
export async function passIntroduction(page: Page) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const next = dialog.getByRole('button', {
    name: /^(시작하기|다음|10판 시작하기)$/,
  });
  while (await next.count()) await next.click();
}
