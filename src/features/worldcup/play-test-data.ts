import { vi } from 'vitest';
import { gameRecord } from './api/test-data';
import { parseGame } from './api/validation';
import { gameMatch, type WorldcupPlay } from './use-live-worldcup';

type Tiers = [number | null, number | null];
/** Rounds 1–4 of a general game pair one zone, 5–10 two zones. */
export function match(round = 5, tiers: Tiers = [4.45, 2.1], scope?: string) {
  const game = parseGame(gameRecord(round - 1, scope));
  const value = gameMatch(game, game.matchups[round - 1]!, scope);
  const [left, right] = value.cards;
  return {
    game,
    match: {
      ...value,
      cards: [
        { ...left, initialTier: tiers[0] },
        { ...right, initialTier: tiers[1] },
      ] as const,
    },
  };
}
/** A play in the given state, for a screen that only draws it. */
export function play(
  state: Partial<WorldcupPlay['state']>,
  rest: Partial<WorldcupPlay> = {},
): WorldcupPlay {
  return {
    state: { phase: 'ready', done: 4, ...match(), ...state },
    feedback: '',
    notice: undefined,
    choose: vi.fn(),
    retry: vi.fn(),
    alternative: vi.fn(),
    proceed: vi.fn(),
    expire: vi.fn(() => Promise.resolve(true)),
    say: vi.fn(),
    ...rest,
  };
}
