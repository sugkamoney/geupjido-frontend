import type { Game } from './api/contracts';
/** A screen that stops the flow until the visitor moves on. */
export type WorldcupEnd = 'ten' | 'thirty' | 'sixty' | 'zone';
/** `done` counts today's general rounds, skipped ones included. */
export function endAfter(done: number): WorldcupEnd | null {
  return done === 10
    ? 'ten'
    : done === 30
      ? 'thirty'
      : done === 60
        ? 'sixty'
        : null;
}
/** The other sets only pass by with a notice. */
export function toastAfter(done: number): 20 | 40 | 50 | null {
  return done === 20 || done === 40 || done === 50 ? done : null;
}
/** `picked`: the last pick is still on screen, so 30 fills the first goal. */
export function railGoal(
  done: number,
  picked = false,
): {
  label: string;
  value: number;
  total: 30;
} {
  return done < 30 || (done === 30 && picked)
    ? { label: '30판 결과까지', value: done, total: 30 }
    : { label: '60판 결과까지', value: done - 30, total: 30 };
}
export type Cell = 'picked' | 'skipped' | 'current' | 'empty';
export function railCells(game: Game): Cell[] {
  return game.matchups.map(({ roundNumber }) =>
    game.selections.some((s) => s.roundNumber === roundNumber)
      ? 'picked'
      : game.skips.some((s) => s.roundNumber === roundNumber)
        ? 'skipped'
        : game.nextRoundNumber === roundNumber
          ? 'current'
          : 'empty',
  );
}
/** A zone comparison is not one of the sixty rounds of the day. */
export const outsideOfDay = (zoneName: string) =>
  `${zoneName} 단지끼리예요. 하루 60판에서 빠져요.`;
