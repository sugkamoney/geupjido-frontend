import { afterEach, expect, it, vi } from 'vitest';
import { createWorldcupApi, WorldcupApiError } from './client';
import {
  parseGame,
  parseProgress,
  parseSixtyResult,
  parseThirtyResult,
  parseTimeline,
  parseZones,
  WorldcupContractError,
} from './validation';
import {
  gameRecord,
  progressRecord,
  sixtyRecord,
  thirtyRecord,
  timelineRecord,
  zoneSelectionRecord,
} from './test-data';
afterEach(() => vi.unstubAllGlobals());
it('validates fixed games, nullable fields and confirmed round ordering', () => {
  expect(parseGame(gameRecord(10)).nextRoundNumber).toBeNull();
  expect(parseGame(gameRecord(0, 'zone-a')).tierRangeUsed).toBeNull();
  for (const value of [
    { ...gameRecord(), matchups: gameRecord().matchups.slice(1) },
    { ...gameRecord(1), nextRoundNumber: 1 },
    {
      ...gameRecord(1),
      skips: [{ roundNumber: 1, skippedAt: '2026-11-20T01:00:00Z' }],
    },
    {
      ...gameRecord(1),
      selections: [
        {
          roundNumber: 1,
          selectedComplexId: 'outsider',
          selectedAt: '2026-11-20T01:00:00Z',
        },
      ],
    },
    {
      ...gameRecord(),
      roundResult: {
        roundNumber: 1,
        available: true,
        leftPercent: 60,
        rightPercent: 50,
      },
    },
  ])
    expect(() => parseGame(value)).toThrow();
});
it('rejects malformed read models instead of supplying example data', () => {
  expect(parseProgress(progressRecord).completedRounds).toBe(0);
  expect(parseTimeline(timelineRecord).items[0]?.mine).toBe(true);
  expect(parseZones([zoneSelectionRecord])[0]?.canStart).toBe(true);
  expect(() =>
    parseProgress({ ...progressRecord, remainingRounds: 59 }),
  ).toThrow();
  expect(() =>
    parseTimeline({
      items: [{ ...timelineRecord.items[0], selectedComplexId: 'unknown' }],
    }),
  ).toThrow();
  expect(() =>
    parseZones([{ ...zoneSelectionRecord, activeComplexCount: 4 }]),
  ).toThrow();
});
it('uses scope-specific relative requests with cookies, exact vote payload and no skip body', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify(gameRecord())));
  vi.stubGlobal('fetch', fetcher);
  const api = createWorldcupApi(),
    signal = new AbortController().signal;
  await api.start(undefined, signal);
  await api.current('zone/a', signal);
  await api.submit('zone/a', 1, 'left-1', signal);
  await api.submit(undefined, 2, 'skip', signal);
  expect(fetcher.mock.calls.map((args) => (args as unknown[])[0])).toEqual([
    '/api/v1/worldcup/games',
    '/api/v1/worldcup/zones/zone%2Fa/games/current',
    '/api/v1/worldcup/zones/zone%2Fa/games/current/rounds/1/vote',
    '/api/v1/worldcup/games/current/rounds/2/skip',
  ]);
  const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
  expect(calls.every(([, init]) => init.credentials === 'include')).toBe(true);
  expect(calls[2]![1].body).toBe('{"selectedComplexId":"left-1"}');
  expect(calls[3]![1].body).toBeUndefined();
});
it('keeps HTTP error codes and aborts without consuming late results', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response('{"code":"DAILY_GAME_LIMIT_REACHED"}', { status: 429 }),
    ),
  );
  const api = createWorldcupApi(),
    controller = new AbortController();
  await expect(api.start(undefined, controller.signal)).rejects.toEqual(
    new WorldcupApiError(429, 'DAILY_GAME_LIMIT_REACHED'),
  );
  controller.abort();
  await expect(api.start(undefined, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
});

it('accepts fractional fifth-grade cards and rejects tiers outside the five grade bands', () => {
  const withTier = (zoneTier: number) => {
    const game = gameRecord();
    game.matchups[0]!.left.zoneTier = zoneTier;
    return game;
  };
  for (const tier of [1, 4.9, 5, 5.8, 5.9])
    expect(parseGame(withTier(tier)).matchups[0]!.left.zoneTier).toBe(tier);
  for (const tier of [0.9, 5.91, 6, NaN, Infinity])
    expect(() => parseGame(withTier(tier))).toThrow();
});

it('accepts a missing initial tier and rejects initial tiers outside the five grade bands', () => {
  const withInitialTier = (initialTier: number | null) => {
    const game = gameRecord();
    game.matchups[0]!.left.initialTier = initialTier;
    return game;
  };
  for (const tier of [null, 1, 5.9])
    expect(parseGame(withInitialTier(tier)).matchups[0]!.left.initialTier).toBe(
      tier,
    );
  for (const tier of [0.9, 6.0, NaN])
    expect(() => parseGame(withInitialTier(tier))).toThrow(
      WorldcupContractError,
    );
});
it('keeps the zone and region of a card and allows older games without them', () => {
  const game = gameRecord();
  game.matchups[0]!.left.zoneId = null;
  game.matchups[0]!.left.regionCode = null;
  const { left, right } = parseGame(game).matchups[0]!;
  expect([left.zoneId, left.regionCode]).toEqual([null, null]);
  expect([right.zoneId, right.regionCode]).toEqual(['zone-a', 'seoul']);
});

const noComparison = {
  comparableRounds: 0,
  alignedRounds: 0,
  differentRounds: 0,
  tendency: null,
  alignedPercent: null,
};
it.each([
  thirtyRecord(),
  thirtyRecord({
    state: 'INSUFFICIENT',
    comparableRounds: 9,
    alignedRounds: 6,
    differentRounds: 3,
    sameZoneRounds: 16,
    tendency: null,
    alignedPercent: null,
  }),
  thirtyRecord({
    ...noComparison,
    state: 'NO_COMPARABLE',
    sameZoneRounds: 25,
  }),
  thirtyRecord({
    ...noComparison,
    state: 'ALL_SKIPPED',
    selectedRounds: 0,
    skippedRounds: 30,
    sameZoneRounds: 0,
  }),
])('reads a 30-round result in state $state as the server sent it', (value) => {
  expect(parseThirtyResult(value)).toEqual(value);
});
it.each([
  ['a missing tendency', { tendency: null }],
  ['a missing percent', { alignedPercent: null }],
  ['a percent above 100', { alignedPercent: 100.1 }],
  ['a split that does not add up', { comparableRounds: 22 }],
  ['picks and skips that are not 30 rounds', { skippedRounds: 6 }],
  ['a percent without enough rounds', { state: 'INSUFFICIENT' }],
  ['an unknown state', { state: 'DONE' }],
])('rejects a 30-round result with %s', (_name, overrides) => {
  expect(() => parseThirtyResult({ ...thirtyRecord(), ...overrides })).toThrow(
    WorldcupContractError,
  );
});

const noType = {
  representativeType: null,
  representativeLabel: null,
  strength: null,
  shareImageAvailable: false,
};
it('reads a 60-round result with and without a representative type', () => {
  const result = parseSixtyResult(sixtyRecord());
  expect(result).toMatchObject({
    representativeType: 'LOCATION',
    strength: 'CLEAR',
    shareImageAvailable: true,
  });
  expect(result.metrics.map((m) => m.metric)).toEqual([
    'LOCATION',
    'NEW_BUILD',
    'LARGE_COMPLEX',
    'VALUE',
  ]);
  expect(parseSixtyResult(sixtyRecord(noType))).toMatchObject(noType);
});
const metrics = sixtyRecord().metrics;
it.each([
  ['metrics in another order', { metrics: [...metrics].reverse() }],
  ['only three metrics', { metrics: metrics.slice(1) }],
  [
    'a percent on a metric without enough rounds',
    {
      metrics: [{ ...metrics[0], state: 'INSUFFICIENT' }, ...metrics.slice(1)],
    },
  ],
  [
    'no percent on a ready metric',
    { metrics: [{ ...metrics[0], percent: null }, ...metrics.slice(1)] },
  ],
  ['a type without its strength', { strength: null }],
  ['a share image without a type', { ...noType, shareImageAvailable: true }],
  ['an unknown type', { representativeType: 'RIVER' }],
  ['picks and skips that are not 60 rounds', { skippedRounds: 0 }],
])('rejects a 60-round result with %s', (_name, overrides) => {
  expect(() => parseSixtyResult({ ...sixtyRecord(), ...overrides })).toThrow(
    WorldcupContractError,
  );
});
it('requests both results and reports one that is not ready yet by its code', async () => {
  const fetcher = vi.fn(async (url: string) =>
    url.endsWith('/30')
      ? new Response(JSON.stringify(thirtyRecord()))
      : new Response('{"code":"RESULT_NOT_READY"}', { status: 409 }),
  );
  vi.stubGlobal('fetch', fetcher);
  const api = createWorldcupApi(),
    signal = new AbortController().signal;
  expect((await api.result30(signal)).state).toBe('READY');
  await expect(api.result60(signal)).rejects.toEqual(
    new WorldcupApiError(409, 'RESULT_NOT_READY'),
  );
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    '/api/v1/worldcup/results/30',
    '/api/v1/worldcup/results/60',
  ]);
});

it('reads the progress of a finished day, which has no next milestone', () => {
  const done = {
    ...progressRecord,
    completedRounds: 60,
    remainingRounds: 0,
    nextMilestone: null,
    roundsUntilNextMilestone: null,
  };
  expect(parseProgress(done)).toEqual(done);
  expect(() =>
    parseProgress({ ...done, roundsUntilNextMilestone: 0 }),
  ).toThrow();
  expect(() =>
    parseProgress({ ...progressRecord, roundsUntilNextMilestone: null }),
  ).toThrow();
});
