import { fixtures } from '../map-exploration/fixtures';
import type { Zone } from '../map-exploration/types';
import { WorldcupApiError, type WorldcupApi } from './api/client';
import type {
  Game,
  GameCard,
  GameRound,
  SixtyResult,
  ThirtyResult,
  WorldcupZone,
} from './api/contracts';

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
  // The 30-round result, the 60-round result, and one without a type.
  'r30',
  'r60',
  'none',
] as const;
export type FixtureScenario = (typeof FIXTURE_SCENARIOS)[number];
const STARTING_ROUNDS: Partial<Record<FixtureScenario, number>> = {
  end10: 9,
  end20: 19,
  end30: 29,
  end60: 59,
  r30: 30,
  r60: 60,
  none: 60,
};
const DAILY_LIMIT = 60;
/** Fixed and past, so example results never count as seen on the real map. */
const DATE = '2026-11-20';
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
function record(game: Game, round: number, choice: string): Game {
  const at = `${DATE}T01:00:${String(round).padStart(2, '0')}Z`;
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
const thirty: ThirtyResult = {
  date: DATE,
  resultRounds: 30,
  selectedRounds: 25,
  skippedRounds: 5,
  comparableRounds: 23,
  alignedRounds: 17,
  differentRounds: 6,
  sameZoneRounds: 2,
  sameTierRounds: 0,
  missingInitialTierRounds: 0,
  state: 'READY',
  tendency: 'ALIGNED',
  alignedPercent: 73.9,
  headline: '이번에는 급지 순서와 같은 쪽을 주로 골랐어요',
};
const sixty: SixtyResult = {
  date: DATE,
  resultRounds: 60,
  selectedRounds: 52,
  skippedRounds: 8,
  representativeType: 'LOCATION',
  representativeLabel: '입지 근본파',
  strength: 'CLEAR',
  headline: '입지 근본파에 가까워요',
  shareImageAvailable: true,
  metrics: [
    {
      metric: 'LOCATION',
      eligibleRounds: 20,
      supportingRounds: 16,
      minimumRounds: 10,
      state: 'READY',
      percent: 80,
    },
    {
      metric: 'NEW_BUILD',
      eligibleRounds: 8,
      supportingRounds: 5,
      minimumRounds: 5,
      state: 'READY',
      percent: 62.5,
    },
    {
      metric: 'LARGE_COMPLEX',
      eligibleRounds: 6,
      supportingRounds: 3,
      minimumRounds: 5,
      state: 'READY',
      percent: 50,
    },
    {
      metric: 'VALUE',
      eligibleRounds: 3,
      supportingRounds: 2,
      minimumRounds: 5,
      state: 'INSUFFICIENT',
      percent: null,
    },
  ],
};
const sixtyWithoutType: SixtyResult = {
  ...sixty,
  selectedRounds: 0,
  skippedRounds: 60,
  representativeType: null,
  representativeLabel: null,
  strength: null,
  headline: '오늘은 유형을 계산할 만한 선택이 없어요',
  shareImageAvailable: false,
  metrics: sixty.metrics.map((metric) => ({
    ...metric,
    eligibleRounds: 0,
    supportingRounds: 0,
    state: 'INSUFFICIENT',
    percent: null,
  })),
};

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
  const starting = STARTING_ROUNDS[scenario] ?? 0;
  if (starting) {
    const before = Math.floor((starting - 1) / 10) * 10;
    let game = newGame(undefined, before);
    for (let round = 1; round <= starting - before; round++)
      game = record(
        game,
        round,
        scenario === 'none' ? 'skip' : game.matchups[round - 1]!.left.complexId,
      );
    scopes.set(undefined, { before, game });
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
      const saved = record(game, round, choice);
      scopes.set(zoneId, { before, game: saved });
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
        date: DATE,
        dailyLimit: DAILY_LIMIT,
        completedRounds: completed,
        remainingRounds: DAILY_LIMIT - completed,
        nextMilestone: next,
        roundsUntilNextMilestone: next === null ? 0 : next - completed,
      };
    },
    async result30(signal) {
      signal.throwIfAborted();
      return result(30, thirty);
    },
    async result60(signal) {
      signal.throwIfAborted();
      return result(60, scenario === 'none' ? sixtyWithoutType : sixty);
    },
    /** Example rows come from the source, never from here. */
    async timeline(_zoneId, signal) {
      signal.throwIfAborted();
      return { items: [] };
    },
  };
}
