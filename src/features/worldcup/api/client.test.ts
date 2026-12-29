import { afterEach, expect, it, vi } from 'vitest';
import { createWorldcupApi, WorldcupApiError } from './client';
import {
  parseGame,
  parseHistory,
  parseMyRecord,
  parseProgress,
  parseSelectionMap,
  parseSixtyResult,
  parseThirtyResult,
  parseTimeline,
  parseZones,
  WorldcupContractError,
} from './validation';
import {
  firstVisitRecord,
  gameRecord,
  historyRecord,
  myRecordRecord,
  progressRecord,
  selectionMapRecord,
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
it('reads the rounds of the six types in the order of the server', () => {
  expect(parseSixtyResult(sixtyRecord()).types).toEqual([
    { type: 'LOCATION', eligibleRounds: 26, supportingRounds: 22 },
    { type: 'NEW_BUILD', eligibleRounds: 8, supportingRounds: 5 },
    { type: 'LARGE_COMPLEX', eligibleRounds: 6, supportingRounds: 0 },
    { type: 'HIDDEN_VALUE', eligibleRounds: 3, supportingRounds: 2 },
    { type: 'SEOUL', eligibleRounds: 12, supportingRounds: 7 },
    { type: 'METRO_AREA', eligibleRounds: 12, supportingRounds: 5 },
  ]);
});
const { metrics, types } = sixtyRecord();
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
  ['no types', { types: undefined }],
  ['types in another order', { types: [...types].reverse() }],
  ['only five types', { types: types.slice(0, 5) }],
  [
    'more supporting than eligible rounds',
    { types: [...types.slice(0, 5), { ...types[5], supportingRounds: 13 }] },
  ],
  [
    'a representative type that no round supports',
    { representativeType: 'LARGE_COMPLEX' },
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

const zoneCounts = (
  comparisonCount: number,
  selectionCount: number,
  selectionRatePercent: number | null,
  band: string,
) => ({
  zoneId: 'zone-a',
  comparisonCount,
  selectionCount,
  selectionRatePercent,
  band,
  hasSelection: selectionCount > 0,
});
it('reads the selection map as the server sent it', () => {
  expect(parseSelectionMap(selectionMapRecord)).toEqual(
    selectionMapRecord.zones,
  );
});
it.each([
  ['a zone never compared', zoneCounts(0, 0, null, 'NO_COMPARISON')],
  ['four rounds', zoneCounts(4, 4, 100, 'LOW_SAMPLE')],
  ['exactly 30%', zoneCounts(10, 3, 30, 'FROM_30_TO_BELOW_70')],
  ['exactly 70%', zoneCounts(10, 7, 70, 'AT_LEAST_70')],
  // The server picks the band before it rounds the percent.
  ['29.5% shown as 30%', zoneCounts(44, 13, 30, 'BELOW_30')],
  ['69.8% shown as 70%', zoneCounts(43, 30, 70, 'FROM_30_TO_BELOW_70')],
])('keeps the band of %s', (_name, zone) => {
  expect(parseSelectionMap({ zones: [zone] })).toEqual([zone]);
});
it.each([
  ['a percent without a comparison', zoneCounts(0, 0, 0, 'NO_COMPARISON')],
  ['no percent after a comparison', zoneCounts(1, 1, null, 'LOW_SAMPLE')],
  ['a band without a comparison', zoneCounts(0, 0, null, 'LOW_SAMPLE')],
  ['a full band after four rounds', zoneCounts(4, 4, 100, 'AT_LEAST_70')],
  ['a low sample after five rounds', zoneCounts(5, 5, 100, 'LOW_SAMPLE')],
  ['more picks than comparisons', zoneCounts(5, 6, 100, 'AT_LEAST_70')],
  ['an unknown band', zoneCounts(5, 5, 100, 'HIGH')],
])('rejects a selection map with %s', (_name, zone) => {
  expect(() => parseSelectionMap({ zones: [zone] })).toThrow(
    WorldcupContractError,
  );
});
it('requests the selection map of every day', async () => {
  const fetcher = vi.fn<(url: string) => Promise<Response>>(
    async () => new Response(JSON.stringify(selectionMapRecord)),
  );
  vi.stubGlobal('fetch', fetcher);
  const zones = await createWorldcupApi().selectionMap(
    new AbortController().signal,
  );
  expect(zones.map((zone) => zone.zoneId)).toEqual(['zone-a', 'zone-b']);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    '/api/v1/worldcup/selections/map',
  ]);
});

const pick = historyRecord.items[0]!;
const historyPage = (
  page: number,
  totalCount: number,
  totalPages: number,
  items: unknown[],
) => ({ page, pageSize: 4, totalCount, totalPages, items });
const picks = (count: number) => Array.from({ length: count }, () => pick);
it('reads the history without the consensus, which is not shown', () => {
  const { selectedAt, matchType, left, right, selectedComplexId } = pick;
  expect(parseHistory(historyRecord)).toEqual({
    ...historyRecord,
    items: [{ selectedAt, matchType, left, right, selectedComplexId }],
  });
});
it.each([
  ['no picks yet', historyPage(1, 0, 0, [])],
  ['a full first page', historyPage(1, 5, 2, picks(4))],
  ['the rest on the last page', historyPage(2, 5, 2, picks(1))],
  ['a page past the end', historyPage(3, 5, 2, [])],
  ['the most the server keeps', historyPage(25, 100, 25, picks(4))],
])('reads a history page with %s', (_name, page) => {
  expect(parseHistory(page)).toMatchObject({
    page: page.page,
    totalCount: page.totalCount,
    totalPages: page.totalPages,
  });
  expect(parseHistory(page).items).toHaveLength(page.items.length);
});
it.each([
  ['pages that do not match the count', historyPage(1, 5, 1, picks(4))],
  ['more than 100 picks', historyPage(1, 101, 26, picks(4))],
  ['another page size', { ...historyPage(1, 1, 1, picks(1)), pageSize: 3 }],
  ['page zero', historyPage(0, 1, 1, picks(1))],
  ['five picks on a page', historyPage(1, 5, 2, picks(5))],
  [
    'a pick of neither apartment',
    historyPage(1, 1, 1, [{ ...pick, selectedComplexId: 'complex-c' }]),
  ],
  [
    'the same apartment twice',
    historyPage(1, 1, 1, [{ ...pick, right: pick.left }]),
  ],
  [
    'an empty city name',
    historyPage(1, 1, 1, [{ ...pick, left: { ...pick.left, cityName: '' } }]),
  ],
  [
    'an unknown match type',
    historyPage(1, 1, 1, [{ ...pick, matchType: 'ZONE_COMPLEX' }]),
  ],
])('rejects a history with %s', (_name, page) => {
  expect(() => parseHistory(page)).toThrow(WorldcupContractError);
});
it('requests a history page of all zones or of one', async () => {
  const fetcher = vi.fn<(url: string) => Promise<Response>>(
    async () => new Response(JSON.stringify(historyRecord)),
  );
  vi.stubGlobal('fetch', fetcher);
  const api = createWorldcupApi(),
    signal = new AbortController().signal;
  await api.history(1, undefined, signal);
  await api.history(2, 'zone-a', signal);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    '/api/v1/worldcup/selections/history?page=1',
    '/api/v1/worldcup/selections/history?page=2&zoneId=zone-a',
  ]);
});

it.each([
  ['the documented example', myRecordRecord],
  ['a visitor without a cookie', firstVisitRecord],
  ['a paused schedule', { ...myRecordRecord, nextScheduledAt: null }],
  [
    'a number with zeros in front',
    { ...myRecordRecord, displayNumber: '0007' },
  ],
])('reads the summary of %s as the server sent it', (_name, record) => {
  expect(parseMyRecord(record)).toEqual(record);
});
it.each([
  ['a name without a number', { displayNumber: null }],
  ['a number without a name', { displayName: null }],
  ['a number that lost its zeros', { displayNumber: '234' }],
  ['a number that is not text', { displayNumber: 234 }],
  ['a day that is not 60 rounds', { todayRemainingRounds: 40 }],
  ['fewer rounds in all than today', { totalCompletedRounds: 18 }],
  ['a next time without a zone', { nextScheduledAt: '2026-12-26T09:00:00' }],
  ['a date that does not exist', { latestSixtyRoundResultDate: '2026-02-30' }],
])('rejects a summary with %s', (_name, overrides) => {
  expect(() => parseMyRecord({ ...myRecordRecord, ...overrides })).toThrow(
    WorldcupContractError,
  );
});
it('requests the summary and the latest result, also when there is none', async () => {
  const fetcher = vi.fn(async (url: string) =>
    url.endsWith('/me')
      ? new Response(JSON.stringify(myRecordRecord))
      : new Response('{"code":"RESULT_NOT_FOUND"}', { status: 404 }),
  );
  vi.stubGlobal('fetch', fetcher);
  const api = createWorldcupApi(),
    signal = new AbortController().signal;
  expect((await api.myRecord(signal)).displayNumber).toBe('0234');
  await expect(api.latestResult60(signal)).rejects.toEqual(
    new WorldcupApiError(404, 'RESULT_NOT_FOUND'),
  );
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    '/api/v1/worldcup/me',
    '/api/v1/worldcup/results/60/latest',
  ]);
});
it('reads the latest result in the shape of the result of today', async () => {
  const past = sixtyRecord({ date: '2026-11-19' });
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(past)));
  expect(
    await createWorldcupApi().latestResult60(new AbortController().signal),
  ).toEqual(past);
});
