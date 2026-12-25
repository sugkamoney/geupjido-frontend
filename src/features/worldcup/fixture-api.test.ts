import { expect, it } from 'vitest';
import { fixtures } from '../map-exploration/fixtures';
import {
  createFixtureWorldcupApi,
  FIXTURE_SCENARIOS,
  type FixtureScenario,
} from './fixture-api';
import {
  parseGame,
  parseProgress,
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
