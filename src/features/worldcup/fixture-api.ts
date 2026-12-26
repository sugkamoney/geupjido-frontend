import { fixtures } from '../map-exploration/fixtures';
import type { Zone } from '../map-exploration/types';
import { WorldcupApiError, type WorldcupApi } from './api/client';
import type {
  Game,
  GameCard,
  GameRound,
  HistoryItem,
  SixtyResult,
  WorldcupZone,
} from './api/contracts';
import { countSelections, historyPage, toPick } from './fixture-picks';
import { FIXTURE_DATE, SIXTY_RESULTS, THIRTY_RESULTS } from './fixture-results';

const THIRTY_SCENARIOS = Object.keys(
  THIRTY_RESULTS,
) as (keyof typeof THIRTY_RESULTS)[];
const SIXTY_SCENARIOS = Object.keys(
  SIXTY_RESULTS,
) as (keyof typeof SIXTY_RESULTS)[];
/** Isolated presentation scenarios, never product voting policies. */
export const FIXTURE_SCENARIOS = [
  'mixed',
  'hidden',
  'unavailable',
  'failure',
  'pending',
  'sparse',
  'long',
  // One round before the 10, 20, 30 and 60-round screens.
  'end10',
  'end20',
  'end30',
  'end60',
  // A selection map in every color with a full history, before and after
  // the last round of the day.
  'map',
  'map-full',
  // Twelve rounds into the day after a finished one.
  'me',
  // Right at a result: every shape after 30 rounds and every type after 60.
  ...THIRTY_SCENARIOS,
  ...SIXTY_SCENARIOS,
] as const;
export type FixtureScenario = (typeof FIXTURE_SCENARIOS)[number];
const STARTING_ROUNDS: Partial<Record<FixtureScenario, number>> = {
  end10: 9,
  end20: 19,
  end30: 29,
  end60: 59,
  map: 59,
  'map-full': 60,
  me: 12,
};
/** Finished days of sixty rounds before today. */
const EARLIER_DAYS: Partial<Record<FixtureScenario, number>> = {
  map: 4,
  'map-full': 4,
  me: 1,
};
const startingRounds = (scenario: FixtureScenario) =>
  STARTING_ROUNDS[scenario] ??
  (scenario in THIRTY_RESULTS ? 30 : scenario in SIXTY_RESULTS ? 60 : 0);
const ALL_SKIPPED = new Set<FixtureScenario>(['r30-skipped', 'none']);
const DAILY_LIMIT = 60;
const apartments = fixtures.apartments.map((item, i) => ({
  ...item,
  year: 1980 + i,
  priceManwon: 34000 - i * 650,
}));
function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}
function card(zone: Zone, index: number, long: boolean): GameCard {
  const peers = apartments.filter((item) => item.zoneId === zone.id);
  const item = peers[index % peers.length]!;
  const tier = Number(zone.value);
  return {
    complexId: item.id,
    name: long
      ? item.name + ' 아주 긴 이름과 추가 설명이 있는 아파트'
      : item.name,
    cityName: zone.district ?? '',
    zoneName: zone.name,
    zoneTier: tier,
    households: item.households,
    approvalYear: item.year,
    representativeSale: {
      exclusiveAreaSquareMeters: 85,
      priceTenThousandWon: item.priceManwon,
      contractDate: '2026-10-01',
    },
    zoneId: zone.id,
    regionCode: 'seoul',
    initialTier: tier,
  };
}
/** Match `index` of a scope, counted from zero across its games. */
export function fixtureRound(
  index: number,
  scope?: Zone,
  long = false,
): GameRound {
  const zone = scope ?? fixtures.zones[0]!;
  const within = !!scope || index % 2 === 1;
  return {
    roundNumber: (index % 10) + 1,
    type: within ? 'WITHIN_ZONE' : 'CROSS_ZONE',
    left: card(zone, index, long),
    right: within
      ? card(zone, index + 1, long)
      : card(fixtures.zones[1]!, 0, long),
  };
}
const DAY = 24 * 60 * 60 * 1000;
/** When the round `index` of a scope was played, counted from zero. */
const playedAt = (index: number, daysAgo = 0) =>
  new Date(
    Date.parse(`${FIXTURE_DATE}T01:00:00Z`) - daysAgo * DAY + index * 60_000,
  ).toISOString();
/**
 * Four earlier days for the `map` scenarios, the last of them for `me`. The first 24 zones meet each other
 * and the one listed first mostly wins, so their ratios cover every band; the
 * next 8 zones are compared only once.
 */
function earlierPicks(): HistoryItem[] {
  const pick = (a: number, b: number, winner: number, index: number) => {
    const left = card(fixtures.zones[a]!, 0, false);
    const right = card(fixtures.zones[b]!, 0, false);
    return toPick(
      { type: 'CROSS_ZONE', left, right },
      (winner === a ? left : right).complexId,
      playedAt(index % DAILY_LIMIT, 4 - Math.floor(index / DAILY_LIMIT)),
    );
  };
  return Array.from({ length: 4 * DAILY_LIMIT }, (_, i) => {
    if (i < 8) return pick(24 + i, i, i % 2 ? i : 24 + i, i);
    const a = i % 24,
      b = (a + 1 + Math.floor(i / 24)) % 24;
    return pick(a, b, i % 5 ? Math.min(a, b) : Math.max(a, b), i);
  });
}
function record(
  game: Game,
  round: number,
  choice: string,
  before: number,
): Game {
  const at = playedAt(before + round - 1);
  const last = round === game.matchups.length;
  return {
    ...game,
    selections:
      choice === 'skip'
        ? game.selections
        : [
            ...game.selections,
            { roundNumber: round, selectedComplexId: choice, selectedAt: at },
          ],
    skips:
      choice === 'skip'
        ? [...game.skips, { roundNumber: round, skippedAt: at }]
        : game.skips,
    nextRoundNumber: last ? null : round + 1,
    completed: last,
  };
}
const zones: WorldcupZone[] = fixtures.zones.map((zone) => {
  const count = apartments.filter((item) => item.zoneId === zone.id).length;
  return {
    zoneId: zone.id,
    cityName: zone.district ?? '',
    zoneName: zone.name,
    tier: Number(zone.value),
    activeComplexCount: count,
    canStart: count >= 5,
  };
});
/**
 * The worldcup server of the example routes, kept in the memory of one page.
 * It follows the server contract, so the same hook plays both.
 */
export function createFixtureWorldcupApi(
  scenario: FixtureScenario = 'mixed',
): WorldcupApi {
  let failNext = scenario === 'failure';
  /** Rounds in earlier games and the current game, by zone (or the whole map). */
  const scopes = new Map<string | undefined, { before: number; game: Game }>();
  const newGame = (zoneId: string | undefined, before: number): Game => {
    const scope = fixtures.zones.find((zone) => zone.id === zoneId);
    return {
      baseZoneId: scope?.id ?? fixtures.zones[0]!.id,
      tierRangeUsed: scope ? null : 1,
      matchups: Array.from({ length: 10 }, (_, i) =>
        fixtureRound(before + i, scope, scenario === 'long'),
      ),
      selections: [],
      skips: [],
      nextRoundNumber: 1,
      completed: false,
      roundResult: null,
    };
  };
  const starting = startingRounds(scenario);
  if (starting) {
    const before = Math.floor((starting - 1) / 10) * 10;
    let game = newGame(undefined, before);
    for (let round = 1; round <= starting - before; round++)
      game = record(
        game,
        round,
        ALL_SKIPPED.has(scenario)
          ? 'skip'
          : game.matchups[round - 1]!.left.complexId,
        before,
      );
    scopes.set(undefined, { before, game });
  }
  /** Picks of the general worldcup, oldest first. Skips leave nothing here. */
  const earlier = (EARLIER_DAYS[scenario] ?? 0) * DAILY_LIMIT;
  const picks = earlier ? earlierPicks().slice(-earlier) : [];
  if (!ALL_SKIPPED.has(scenario))
    for (let index = 0; index < starting; index++) {
      const round = fixtureRound(index, undefined, scenario === 'long');
      picks.push(toPick(round, round.left.complexId, playedAt(index)));
    }
  const done = (zoneId?: string) => {
    const played = scopes.get(zoneId);
    return played
      ? played.before + played.game.selections.length + played.game.skips.length
      : 0;
  };
  const played = (zoneId: string | undefined) => {
    const value = scopes.get(zoneId);
    if (!value) throw new WorldcupApiError(404, 'GAME_NOT_FOUND');
    return value;
  };
  const result = <T>(rounds: number, value: T) => {
    if (done() < rounds) throw new WorldcupApiError(409, 'RESULT_NOT_READY');
    return value;
  };
  const sixty: SixtyResult =
    SIXTY_RESULTS[scenario as keyof typeof SIXTY_RESULTS] ?? SIXTY_RESULTS.r60;
  /** The day of the last finished sixty rounds. */
  const latestDate = () =>
    done() >= DAILY_LIMIT
      ? FIXTURE_DATE
      : earlier
        ? playedAt(0, 1).slice(0, 10)
        : null;
  return {
    async start(zoneId, signal) {
      await pause(60, signal);
      const current = scopes.get(zoneId)?.game;
      if (current && !current.completed) return current;
      if (zoneId && !zones.find((zone) => zone.zoneId === zoneId)?.canStart)
        throw new WorldcupApiError(409, 'GAME_UNAVAILABLE');
      const before = done(zoneId);
      if (!zoneId && before >= DAILY_LIMIT)
        throw new WorldcupApiError(429, 'DAILY_GAME_LIMIT_REACHED');
      const game = newGame(zoneId, before);
      scopes.set(zoneId, { before, game });
      return game;
    },
    async current(zoneId, signal) {
      signal.throwIfAborted();
      return played(zoneId).game;
    },
    async submit(zoneId, round, choice, signal) {
      await pause(scenario === 'pending' ? 5000 : 140, signal);
      if (failNext) {
        failNext = false;
        throw new Error('Fixture submission failure');
      }
      const { before, game } = played(zoneId);
      if (game.nextRoundNumber !== round)
        throw new WorldcupApiError(409, 'ROUND_OUT_OF_ORDER');
      const saved = record(game, round, choice, before);
      scopes.set(zoneId, { before, game: saved });
      if (zoneId === undefined && choice !== 'skip')
        picks.push(
          toPick(
            game.matchups[round - 1]!,
            choice,
            playedAt(before + round - 1),
          ),
        );
      const available = !(
        scenario === 'hidden' ||
        scenario === 'unavailable' ||
        (scenario === 'mixed' && (before + round - 1) % 3 === 1)
      );
      return {
        ...saved,
        roundResult: {
          roundNumber: round,
          available,
          leftPercent: available ? 53 : null,
          rightPercent: available ? 47 : null,
        },
      };
    },
    async zones(signal) {
      signal.throwIfAborted();
      return zones;
    },
    async alternatives(zoneId, signal) {
      signal.throwIfAborted();
      return zones
        .filter((zone) => zone.canStart && zone.zoneId !== zoneId)
        .slice(0, 3);
    },
    async progress(signal) {
      signal.throwIfAborted();
      const completed = done();
      const next = completed < 30 ? 30 : completed < 60 ? 60 : null;
      return {
        date: FIXTURE_DATE,
        dailyLimit: DAILY_LIMIT,
        completedRounds: completed,
        remainingRounds: DAILY_LIMIT - completed,
        nextMilestone: next,
        roundsUntilNextMilestone: next === null ? null : next - completed,
      };
    },
    async result30(signal) {
      signal.throwIfAborted();
      return result(
        30,
        THIRTY_RESULTS[scenario as keyof typeof THIRTY_RESULTS] ??
          THIRTY_RESULTS.r30,
      );
    },
    async result60(signal) {
      signal.throwIfAborted();
      return result(60, sixty);
    },
    async latestResult60(signal) {
      signal.throwIfAborted();
      const date = latestDate();
      if (!date) throw new WorldcupApiError(404, 'RESULT_NOT_FOUND');
      return { ...sixty, date };
    },
    async myRecord(signal) {
      signal.throwIfAborted();
      // The first start gives the visitor a name, as the cookie does.
      const named = earlier > 0 || scopes.size > 0;
      return {
        displayName: named ? '익명의 벚나무' : null,
        displayNumber: named ? '0234' : null,
        totalCompletedRounds: earlier + done(),
        todayCompletedRounds: done(),
        todayRemainingRounds: DAILY_LIMIT - done(),
        nextScheduledAt: `${FIXTURE_DATE}T18:00:00Z`,
        latestSixtyRoundResultDate: latestDate(),
      };
    },
    /** Example rows come from the source, never from here. */
    async timeline(_zoneId, signal) {
      signal.throwIfAborted();
      return { items: [] };
    },
    async selectionMap(signal) {
      signal.throwIfAborted();
      return countSelections(picks);
    },
    async history(page, zoneId, signal) {
      signal.throwIfAborted();
      return historyPage(picks, page, zoneId);
    },
  };
}
