import { expect, it } from 'vitest';
import { fixtures } from '../map-exploration/fixtures';
import {
  createFixtureWorldcupApi,
  FIXTURE_SCENARIOS,
  type FixtureScenario,
} from './fixture-api';
import {
  parseGame,
  parseHistory,
  parseMyRecord,
  parseProgress,
  parseSelectionMap,
  parseSixtyResult,
  parseThirtyResult,
  parseZones,
} from './api/validation';
const signal = new AbortController().signal;
const progressOf = async (scenario: FixtureScenario) =>
  (await createFixtureWorldcupApi(scenario).progress(signal)).completedRounds;

it.each(FIXTURE_SCENARIOS)(
  'answers the %s scenario in the shape the server uses',
  async (scenario) => {
    const api = createFixtureWorldcupApi(scenario);
    const progress = await api.progress(signal);
    expect(parseProgress(progress)).toEqual(progress);
    const game =
      progress.completedRounds % 10 || progress.completedRounds === 60
        ? await api.current(undefined, signal)
        : await api.start(undefined, signal);
    expect(parseGame(game)).toEqual(game);
    const zones = await api.zones(signal);
    expect(parseZones(zones)).toEqual(zones);
    const selections = await api.selectionMap(signal);
    expect(parseSelectionMap({ zones: selections })).toEqual(selections);
    const history = await api.history(1, undefined, signal);
    expect(parseHistory(history)).toEqual(history);
    const record = await api.myRecord(signal);
    expect(parseMyRecord(record)).toEqual(record);
    expect(record.todayCompletedRounds).toBe(progress.completedRounds);
  },
);
it('alternates match kinds and keeps a zone game inside its zone', async () => {
  const api = createFixtureWorldcupApi();
  await expect(api.current(undefined, signal)).rejects.toMatchObject({
    code: 'GAME_NOT_FOUND',
  });
  const mixed = await api.start(undefined, signal);
  expect(mixed.matchups.slice(0, 2).map((r) => r.type)).toEqual([
    'CROSS_ZONE',
    'WITHIN_ZONE',
  ]);
  const scoped = await api.start('apgujeong', signal);
  expect(parseGame(scoped)).toEqual(scoped);
  expect(
    scoped.matchups.every(
      (r) =>
        r.type === 'WITHIN_ZONE' &&
        r.left.zoneId === 'apgujeong' &&
        r.right.zoneId === 'apgujeong',
    ),
  ).toBe(true);
});
it('refuses a zone with one apartment and offers zones that can start', async () => {
  const api = createFixtureWorldcupApi();
  const cheongdam = fixtures.zones[1]!.id;
  const zones = await api.zones(signal);
  expect(zones.find((z) => z.zoneId === cheongdam)?.canStart).toBe(false);
  await expect(api.start(cheongdam, signal)).rejects.toMatchObject({
    code: 'GAME_UNAVAILABLE',
  });
  const alternatives = await api.alternatives(cheongdam, signal);
  expect(alternatives.length).toBeGreaterThan(0);
  expect(alternatives.every((z) => z.canStart)).toBe(true);
});
it('saves a pick once, resumes after it and counts it for the day', async () => {
  const api = createFixtureWorldcupApi();
  const game = await api.start(undefined, signal);
  const left = game.matchups[0]!.left.complexId;
  const saved = await api.submit(undefined, 1, left, signal);
  expect(parseGame(saved)).toEqual(saved);
  expect(saved.roundResult).toMatchObject({ available: true, leftPercent: 53 });
  await expect(api.submit(undefined, 1, left, signal)).rejects.toMatchObject({
    status: 409,
  });
  await api.submit(undefined, 2, 'skip', signal);
  const resumed = await api.start(undefined, signal);
  expect(resumed.nextRoundNumber).toBe(3);
  expect(resumed.skips).toHaveLength(1);
  expect((await api.progress(signal)).completedRounds).toBe(2);
});
it('does not save a pick that was aborted or failed', async () => {
  const pending = createFixtureWorldcupApi('pending');
  const game = await pending.start(undefined, signal);
  const left = game.matchups[0]!.left.complexId;
  const controller = new AbortController();
  const task = pending.submit(undefined, 1, left, controller.signal);
  controller.abort();
  await expect(task).rejects.toMatchObject({ name: 'AbortError' });
  expect((await pending.current(undefined, signal)).nextRoundNumber).toBe(1);

  const failing = createFixtureWorldcupApi('failure');
  await failing.start(undefined, signal);
  await expect(failing.submit(undefined, 1, left, signal)).rejects.toThrow(
    'Fixture',
  );
  expect((await failing.current(undefined, signal)).nextRoundNumber).toBe(1);
  await failing.submit(undefined, 1, left, signal);
  expect((await failing.current(undefined, signal)).nextRoundNumber).toBe(2);
});
it.each(['hidden', 'unavailable'] as const)(
  'keeps the ratio private in the %s scenario',
  async (scenario) => {
    const api = createFixtureWorldcupApi(scenario);
    await api.start(undefined, signal);
    const { roundResult } = await api.submit(undefined, 1, 'skip', signal);
    expect(roundResult).toEqual({
      roundNumber: 1,
      available: false,
      leftPercent: null,
      rightPercent: null,
    });
  },
);
it('starts the end scenarios one round before and the result scenarios right at the result', async () => {
  expect(
    await Promise.all(
      (['end10', 'end20', 'end30', 'end60', 'r30', 'r60', 'none'] as const).map(
        progressOf,
      ),
    ),
  ).toEqual([9, 19, 29, 59, 30, 60, 60]);
});
it('serves both results only once their rounds are done', async () => {
  const end30 = createFixtureWorldcupApi('end30');
  await expect(end30.result30(signal)).rejects.toMatchObject({
    code: 'RESULT_NOT_READY',
  });
  await end30.submit(undefined, 10, 'skip', signal);
  const thirty = await end30.result30(signal);
  expect(parseThirtyResult(thirty)).toEqual(thirty);
  await expect(end30.result60(signal)).rejects.toMatchObject({
    code: 'RESULT_NOT_READY',
  });

  const r60 = createFixtureWorldcupApi('r60');
  const sixty = await r60.result60(signal);
  expect(parseSixtyResult(sixty)).toEqual(sixty);
  expect(sixty.representativeType).not.toBeNull();
  await expect(r60.start(undefined, signal)).rejects.toMatchObject({
    code: 'DAILY_GAME_LIMIT_REACHED',
  });
  const none = await createFixtureWorldcupApi('none').result60(signal);
  expect(parseSixtyResult(none)).toEqual(none);
  expect(none.representativeType).toBeNull();
});
it.each(
  FIXTURE_SCENARIOS.filter((scenario) => /^(r30|r60|none)/.test(scenario)),
)('serves a result the live page would accept for %s', async (scenario) => {
  const api = createFixtureWorldcupApi(scenario);
  if (scenario.startsWith('r30')) {
    const result = await api.result30(signal);
    expect(parseThirtyResult(result)).toEqual(result);
  } else {
    const result = await api.result60(signal);
    expect(parseSixtyResult(result)).toEqual(result);
  }
});

const compared = async (api: ReturnType<typeof createFixtureWorldcupApi>) =>
  (await api.selectionMap(signal))
    .filter((zone) => zone.comparisonCount > 0)
    .map((zone) => [zone.zoneId, zone.selectionCount, zone.comparisonCount]);
it('starts with every zone uncompared and no history', async () => {
  const api = createFixtureWorldcupApi();
  const selections = await api.selectionMap(signal);
  expect(selections.map((zone) => zone.zoneId)).toEqual(
    fixtures.zones.map((zone) => zone.id),
  );
  expect(await compared(api)).toEqual([]);
  expect(await api.history(1, undefined, signal)).toMatchObject({
    totalCount: 0,
    totalPages: 0,
    items: [],
  });
});
it('keeps picks but not skips, and maps only picks between two zones', async () => {
  const api = createFixtureWorldcupApi();
  const { matchups } = await api.start(undefined, signal);
  const [cross, within] = [matchups[0]!, matchups[1]!];
  await api.submit(undefined, 1, cross.left.complexId, signal);
  await api.submit(undefined, 2, within.right.complexId, signal);
  await api.submit(undefined, 3, 'skip', signal);
  const all = await api.history(1, undefined, signal);
  expect(
    all.items.map((item) => [item.matchType, item.selectedComplexId]),
  ).toEqual([
    ['WITHIN_ZONE', within.right.complexId],
    ['CROSS_ZONE', cross.left.complexId],
  ]);
  expect(all.items[1]!.left.cityName).toBe('강남구');
  expect(await compared(api)).toEqual([
    ['apgujeong', 1, 1],
    ['cheongdam', 0, 1],
  ]);
  const zone = await api.history(1, 'apgujeong', signal);
  expect(zone.items).toEqual([all.items[1]]);
});
it('keeps zone comparisons out of both the map and the history', async () => {
  const api = createFixtureWorldcupApi();
  const game = await api.start('apgujeong', signal);
  await api.submit('apgujeong', 1, game.matchups[0]!.left.complexId, signal);
  expect(await compared(api)).toEqual([]);
  expect((await api.history(1, undefined, signal)).totalCount).toBe(0);
});
it.each([
  ['map', 59],
  ['map-full', 60],
] as const)(
  'opens the %s scenario after %i rounds with all five bands and 100 picks',
  async (scenario, rounds) => {
    const api = createFixtureWorldcupApi(scenario);
    expect(await progressOf(scenario)).toBe(rounds);
    const selections = await api.selectionMap(signal);
    expect(new Set(selections.map((zone) => zone.band))).toEqual(
      new Set([
        'NO_COMPARISON',
        'LOW_SAMPLE',
        'BELOW_30',
        'FROM_30_TO_BELOW_70',
        'AT_LEAST_70',
      ]),
    );
    const pages = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        api.history(i + 1, undefined, signal),
      ),
    );
    expect(pages.every((page) => page.totalCount === 100)).toBe(true);
    const times = pages.flatMap((page) =>
      page.items.map((item) => Date.parse(item.selectedAt)),
    );
    expect(times).toHaveLength(100);
    expect(times).toEqual([...new Set(times)].sort((a, b) => b - a));
    expect((await api.history(26, undefined, signal)).items).toEqual([]);
  },
);
it('refuses a history page or zone the server would refuse', async () => {
  const api = createFixtureWorldcupApi('map');
  for (const [page, zone] of [
    [0, undefined],
    [1, ''],
  ] as const)
    await expect(api.history(page, zone, signal)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REQUEST',
    });
});

it('counts the rounds of my record as they are played, skips included', async () => {
  const api = createFixtureWorldcupApi();
  expect(await api.myRecord(signal)).toMatchObject({
    displayName: null,
    displayNumber: null,
    totalCompletedRounds: 0,
    todayRemainingRounds: 60,
    latestSixtyRoundResultDate: null,
  });
  const { matchups } = await api.start(undefined, signal);
  await api.submit(undefined, 1, matchups[0]!.left.complexId, signal);
  await api.submit(undefined, 2, 'skip', signal);
  // A zone comparison counts for no day.
  const zone = await api.start('apgujeong', signal);
  await api.submit('apgujeong', 1, zone.matchups[0]!.left.complexId, signal);
  expect(await api.myRecord(signal)).toMatchObject({
    displayName: '익명의 벚나무',
    displayNumber: '0234',
    totalCompletedRounds: 2,
    todayCompletedRounds: 2,
    todayRemainingRounds: 58,
  });
  await expect(api.latestResult60(signal)).rejects.toMatchObject({
    status: 404,
    code: 'RESULT_NOT_FOUND',
  });
});
it('keeps the result of yesterday in the me scenario', async () => {
  const api = createFixtureWorldcupApi('me');
  expect(await api.myRecord(signal)).toMatchObject({
    totalCompletedRounds: 72,
    todayCompletedRounds: 12,
    todayRemainingRounds: 48,
    latestSixtyRoundResultDate: '2026-11-19',
  });
  const result = await api.latestResult60(signal);
  expect(parseSixtyResult(result)).toEqual(result);
  expect(result.date).toBe('2026-11-19');
  await expect(api.result60(signal)).rejects.toMatchObject({
    code: 'RESULT_NOT_READY',
  });
});
it('replaces an earlier result once the sixtieth round of today is done', async () => {
  const api = createFixtureWorldcupApi('map');
  expect(await api.myRecord(signal)).toMatchObject({
    totalCompletedRounds: 299,
    latestSixtyRoundResultDate: '2026-11-19',
  });
  await api.submit(undefined, 10, 'skip', signal);
  expect(await api.myRecord(signal)).toMatchObject({
    totalCompletedRounds: 300,
    todayRemainingRounds: 0,
    latestSixtyRoundResultDate: '2026-11-20',
  });
  expect((await api.latestResult60(signal)).date).toBe('2026-11-20');
});
it.each(['r60', 'none'] as const)(
  'opens the result of today as the latest in the %s scenario',
  async (scenario) => {
    const api = createFixtureWorldcupApi(scenario);
    expect(await api.latestResult60(signal)).toEqual(
      await api.result60(signal),
    );
  },
);
