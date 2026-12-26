import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { gameMatch, useLiveWorldcup } from './use-live-worldcup';
import { parseGame } from './api/validation';
import { createWorldcupApi } from './api/client';
import {
  gameRecord,
  progressRecord,
  zoneSelectionRecord,
} from './api/test-data';
import { markSeen } from './seen-results';
const api = createWorldcupApi();
const success = () => vi.fn();
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function server(
  handler: (path: string, init: RequestInit) => unknown | Promise<unknown>,
) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`);
    const value = await handler(url, init);
    return value instanceof Response
      ? value
      : new Response(JSON.stringify(value));
  });
  return calls;
}
it('resumes the server next round and locks rapid choices until server feedback', async () => {
  let stored = gameRecord(3);
  let release: () => void = () => {};
  const calls = server(async (_path, init) => {
    if (init.method === 'PUT') {
      await new Promise<void>((r) => {
        release = r;
      });
      stored = gameRecord(4);
      stored.roundResult = {
        roundNumber: 4,
        available: true,
        leftPercent: 53,
        rightPercent: 47,
      };
    }
    return stored;
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, {
      reduced: false,
      stops: false,
    }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(result.current.state.match?.cursor).toBe(3);
  act(() => {
    result.current.choose(0);
    result.current.choose(1);
  });
  await waitFor(() =>
    expect(calls.filter((c) => c.startsWith('PUT')).length).toBe(1),
  );
  expect(onSuccess).not.toHaveBeenCalled();
  await act(async () => release());
  expect(result.current.state.ratio).toEqual({
    kind: 'visible',
    values: [53, 47],
  });
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it('resynchronizes a 409 without claiming a new successful choice', async () => {
  let stored = gameRecord();
  server((_path, init) => {
    if (init.method === 'PUT') {
      stored = gameRecord(1);
      return new Response('{"code":"VOTE_ALREADY_RECORDED"}', { status: 409 });
    }
    return stored;
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(1));
  await waitFor(() => expect(result.current.state.match?.cursor).toBe(1));
  expect(result.current.state.phase).toBe('ready');
  expect(onSuccess).not.toHaveBeenCalled();
});
it('reconciles a lost response before retry and does not write the round twice', async () => {
  let stored = gameRecord();
  let writes = 0;
  server((_path, init) => {
    if (init.method === 'PUT') {
      writes++;
      stored = gameRecord(1);
      throw new TypeError('connection lost');
    }
    return stored;
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.state.phase).toBe('feedback'));
  expect(writes).toBe(1);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it('starts the next set after ten rounds and displays a daily limit without retrying a vote', async () => {
  server((_path, init) =>
    init.method === 'POST'
      ? new Response('{"code":"DAILY_GAME_LIMIT_REACHED"}', { status: 429 })
      : gameRecord(10),
  );
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('limit'));
});
it('does not submit yesterday cards across Korean midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T14:59:59Z'));
  const calls = server(() => gameRecord());
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  vi.setSystemTime(new Date('2026-11-20T15:00:01Z'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(calls.filter((c) => c.startsWith('PUT'))).toHaveLength(0);
  expect(result.current.feedback).toContain('날짜');
});
it('uses zone flow and offers only server alternatives when the zone cannot start', async () => {
  const calls = server((path) =>
    path.endsWith('/alternatives')
      ? [{ ...zoneSelectionRecord, zoneId: 'zone-b', zoneName: '대안권역' }]
      : path.endsWith('/zones')
        ? [{ ...zoneSelectionRecord, canStart: false, activeComplexCount: 4 }]
        : new Response('{"code":"GAME_NOT_FOUND"}', { status: 404 }),
  );
  const { result } = renderHook(() =>
    useLiveWorldcup(api, 'zone-a', success(), { reduced: false, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('empty'));
  expect(result.current.state.alternatives?.[0]?.zoneId).toBe('zone-b');
  expect(calls.some((c) => c.startsWith('POST'))).toBe(false);
});
it('ignores old scope responses and late writes after unmount', async () => {
  let release: (v: unknown) => void = () => {};
  server((path, init) =>
    init.method === 'PUT'
      ? new Promise((r) => {
          release = r;
        })
      : path.endsWith('/zones')
        ? [zoneSelectionRecord]
        : path.includes('/zones/')
          ? gameRecord(0, 'zone-a')
          : gameRecord(),
  );
  const onSuccess = success();
  const { result, rerender, unmount } = renderHook(
    ({ scope }) =>
      useLiveWorldcup(api, scope, onSuccess, { reduced: true, stops: false }),
    { initialProps: { scope: undefined as string | undefined } },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  rerender({ scope: 'zone-a' });
  await act(async () => release(gameRecord(1)));
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(onSuccess).not.toHaveBeenCalled();
  act(() => result.current.choose(0));
  unmount();
  await act(async () => release(gameRecord(1, 'zone-a')));
  expect(onSuccess).not.toHaveBeenCalled();
});

it('rechecks a general game when an in-flight load crosses Korean midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T14:59:59Z'));
  let release: (value: unknown) => void = () => {};
  let reads = 0;
  server(() => {
    reads++;
    return reads === 1
      ? new Promise((r) => {
          release = r;
        })
      : gameRecord(2);
  });
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(reads).toBe(1));
  vi.setSystemTime(new Date('2026-11-20T15:00:01Z'));
  await act(async () => release(gameRecord()));
  await waitFor(() => expect(result.current.state.match?.cursor).toBe(2));
});
it('does not repeat POST when the start response was lost after creating a game', async () => {
  let created = false;
  let starts = 0;
  server((_path, init) => {
    if (init.method === 'POST') {
      starts++;
      created = true;
      throw new TypeError('response lost');
    }
    return created
      ? gameRecord(2)
      : new Response('{"code":"GAME_NOT_FOUND"}', { status: 404 });
  });
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => {
    result.current.retry();
    result.current.retry();
  });
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(result.current.state.match?.cursor).toBe(2);
  expect(starts).toBe(1);
});
it('does not claim a recovered vote if the server recorded a skip instead', async () => {
  let stored = gameRecord();
  let writes = 0;
  server((_path, init) => {
    if (init.method === 'PUT') {
      writes++;
      stored = {
        ...gameRecord(),
        skips: [{ roundNumber: 1, skippedAt: '2026-11-20T01:00:00Z' }],
        nextRoundNumber: 2,
      };
      throw new TypeError('lost');
    }
    return stored;
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.state.match?.cursor).toBe(1));
  expect(onSuccess).not.toHaveBeenCalled();
  expect(writes).toBe(1);
});

it('restarts reconciliation if a retry GET crosses Korean midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T14:59:58Z'));
  let release: (value: unknown) => void = () => {};
  let reads = 0,
    writes = 0;
  server((_path, init) => {
    if (init.method === 'PUT') {
      writes++;
      throw new TypeError('lost');
    }
    reads++;
    return reads === 2
      ? new Promise((r) => {
          release = r;
        })
      : gameRecord();
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => result.current.retry());
  await waitFor(() => expect(reads).toBe(2));
  vi.setSystemTime(new Date('2026-11-20T15:00:01Z'));
  await act(async () => release(gameRecord()));
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(writes).toBe(1);
  expect(onSuccess).not.toHaveBeenCalled();
});

it('keeps the same zone game across Korean midnight instead of using general day reset', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T14:59:59Z'));
  const calls = server((path, init) => {
    if (init.method === 'PUT') {
      const value = gameRecord(1, 'zone-a');
      value.roundResult = {
        roundNumber: 1,
        available: false,
        leftPercent: null,
        rightPercent: null,
      };
      return value;
    }
    if (path.endsWith('/zones')) return [zoneSelectionRecord];
    return gameRecord(0, 'zone-a');
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, 'zone-a', onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  vi.setSystemTime(new Date('2026-11-20T15:00:01Z'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('feedback'));
  expect(calls.filter((c) => c.startsWith('PUT'))).toEqual([
    'PUT /api/v1/worldcup/zones/zone-a/games/current/rounds/1/vote',
  ]);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it('shows card tiers truncated to one decimal with the matching color band', async () => {
  const record = gameRecord();
  record.matchups[0]!.left.zoneTier = 1.97;
  const game = parseGame(record);
  const [left] = gameMatch(game, game.matchups[0]!).cards;
  expect(left!.zone).toMatchObject({ value: '1.9', grade: 1 });
});

const hiddenRatio = (roundNumber: number) => ({
  roundNumber,
  available: false,
  leftPercent: null,
  rightPercent: null,
});
it('sends an unsaved choice again on retry and counts it once', async () => {
  let writes = 0;
  server((_path, init) => {
    if (init.method !== 'PUT') return gameRecord();
    writes++;
    if (writes === 1) throw new TypeError('request lost');
    return { ...gameRecord(1), roundResult: hiddenRatio(1) };
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  expect(onSuccess).not.toHaveBeenCalled();
  act(() => {
    result.current.retry();
    result.current.choose('skip');
  });
  await waitFor(() => expect(result.current.state.phase).toBe('feedback'));
  expect(result.current.state.choice).toBe(0);
  expect(writes).toBe(2);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it('advances at 1100ms or 600ms and resets feedback separately at 2400ms', async () => {
  vi.useFakeTimers();
  const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));
  const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
  const play = async (available: boolean, reduced: boolean) => {
    server((_path, init) =>
      init.method === 'PUT'
        ? {
            ...gameRecord(1),
            roundResult: available
              ? {
                  roundNumber: 1,
                  available,
                  leftPercent: 53,
                  rightPercent: 47,
                }
              : hiddenRatio(1),
          }
        : gameRecord(),
    );
    const view = renderHook(() =>
      useLiveWorldcup(api, undefined, success(), { reduced, stops: false }),
    );
    await settle();
    act(() => view.result.current.choose(0));
    await settle();
    expect(view.result.current.state.phase).toBe('feedback');
    return view;
  };
  const visible = await play(true, false);
  expect(visible.result.current.feedback).toBe('‘왼쪽단지’를 담았어요');
  await wait(1099);
  expect(visible.result.current.state.phase).toBe('feedback');
  await wait(1);
  expect(visible.result.current.state.phase).toBe('ready');
  expect(visible.result.current.feedback).toBe('‘왼쪽단지’를 담았어요');
  await wait(1300);
  expect(visible.result.current.feedback).toBe('');
  visible.unmount();
  for (const [available, reduced] of [
    [false, false],
    [true, true],
  ] as const) {
    const { result, unmount } = await play(available, reduced);
    await wait(599);
    expect(result.current.state.phase).toBe('feedback');
    await wait(1);
    expect(result.current.state.phase).toBe('ready');
    unmount();
  }
  expect(vi.getTimerCount()).toBe(0);
});
it('refuses a zone game that contains another zone', async () => {
  const calls = server((path) =>
    path.endsWith('/zones') ? [zoneSelectionRecord] : gameRecord(),
  );
  const { result } = renderHook(() =>
    useLiveWorldcup(api, 'zone-a', success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => result.current.choose(0));
  expect(calls.some((c) => c.startsWith('PUT'))).toBe(false);
});
it('retries only the next game when it fails to load after the tenth round', async () => {
  let stored = gameRecord(9);
  let broken = false;
  const calls = server((_path, init) => {
    if (init.method === 'PUT') {
      stored = { ...gameRecord(10), roundResult: hiddenRatio(10) };
      broken = true;
    } else if (broken) throw new TypeError('offline');
    else if (init.method === 'POST') stored = gameRecord();
    return stored;
  });
  const onSuccess = success();
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, onSuccess, { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  broken = false;
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(result.current.state.match?.cursor).toBe(0);
  expect(calls.filter((c) => c.startsWith('PUT'))).toHaveLength(1);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});

/** A day on the server: the current set, and `/progress` that counts it. */
function today(done: number, date = '2026-11-20') {
  const set = done % 10 || (done ? 10 : 0);
  const day = {
    done,
    game: gameRecord(set),
    progress: (): unknown => ({
      ...progressRecord,
      date,
      completedRounds: day.done,
      remainingRounds: 60 - day.done,
      nextMilestone: day.done < 30 ? 30 : day.done < 60 ? 60 : null,
      roundsUntilNextMilestone:
        day.done < 30 ? 30 - day.done : day.done < 60 ? 60 - day.done : null,
    }),
  };
  const calls = server((path, init) => {
    if (path.endsWith('/progress')) return day.progress();
    if (init.method === 'POST') {
      if (day.done >= 60)
        return new Response('{"code":"DAILY_GAME_LIMIT_REACHED"}', {
          status: 429,
        });
      day.game = gameRecord();
    }
    if (init.method === 'PUT') {
      day.done++;
      const round = Number(path.split('/').at(-2));
      const game = gameRecord(round);
      if (path.endsWith('/skip'))
        game.skips = [
          {
            roundNumber: round,
            skippedAt: game.selections.pop()!.selectedAt,
          },
        ];
      day.game = game;
      return { ...game, roundResult: hiddenRatio(round) };
    }
    return day.game;
  });
  return Object.assign(day, {
    calls,
    count: (method: string, path = '') =>
      calls.filter((c) => c.startsWith(method) && c.endsWith(path)).length,
  });
}
function play(zone?: string) {
  const onSuccess = success();
  const phases: string[] = [];
  const { result, rerender } = renderHook(
    ({ stops }) => {
      const value = useLiveWorldcup(api, zone, onSuccess, {
        reduced: true,
        stops,
      });
      phases.push(value.state.phase);
      return value;
    },
    { initialProps: { stops: true } },
  );
  const until = (phase: string) =>
    waitFor(() => expect(result.current.state.phase).toBe(phase));
  return {
    result,
    phases,
    onSuccess,
    until,
    setStops: (stops: boolean) => rerender({ stops }),
    /** Picks a side and skips the wait before the next screen. */
    pick: async (choice: 0 | 'skip' = 0) => {
      await until('ready');
      act(() => result.current.choose(choice));
      await until('feedback');
      act(() => result.current.proceed());
    },
  };
}
it('stops after ten rounds and starts the next game only when told to', async () => {
  const day = today(9);
  const { result, pick, until } = play();
  await until('ready');
  expect(day.calls[0]).toBe('GET /api/v1/worldcup/progress');
  expect(result.current.state.done).toBe(9);
  await pick();
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'ten', done: 10 });
  expect(result.current.state.game?.selections).toHaveLength(10);
  expect(day.count('POST')).toBe(0);
  act(() => {
    result.current.proceed();
    result.current.proceed();
  });
  await until('ready');
  expect(result.current.state).toMatchObject({
    done: 10,
    match: { cursor: 0 },
  });
  expect(day.count('POST')).toBe(1);
});
it('passes the twentieth round with a notice and no stop', async () => {
  today(19);
  const { result, phases, pick } = play();
  await pick();
  await waitFor(() => expect(result.current.state.toast).toBe(20));
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(result.current.state).toMatchObject({
    toast: 20,
    done: 20,
    match: { cursor: 0 },
  });
  expect(phases).not.toContain('end');
});
it.each([
  [29, 'thirty'],
  [59, 'sixty'],
])('stops for the result after round %i + 1', async (done, end) => {
  const day = today(done);
  const { result, pick, until } = play();
  await pick('skip');
  await until('end');
  expect(result.current.state).toMatchObject({ end, done: done + 1 });
  expect(day.count('POST')).toBe(0);
});
it('opens the sixty-round result without starting a game when today is finished', async () => {
  const day = today(60);
  const { result, until } = play();
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'sixty', done: 60 });
  expect(result.current.state.game?.completed).toBe(true);
  expect(day.calls).toEqual([
    'GET /api/v1/worldcup/progress',
    'GET /api/v1/worldcup/games/current',
  ]);
});
it('leaves the sixty-round result for the limit notice once screens no longer stop', async () => {
  today(60);
  const { result, until, setStops } = play();
  await until('end');
  setStops(false);
  act(() => result.current.proceed());
  await until('limit');
});
it('opens the thirty-round result that was not seen today, then moves on', async () => {
  const day = today(30, '2026-11-21');
  const { result, until } = play();
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'thirty', done: 30 });
  expect(day.count('POST')).toBe(0);
  act(() => result.current.proceed());
  await until('ready');
  expect(result.current.state.done).toBe(30);
});
it('goes straight to the next match when the thirty-round result was seen today', async () => {
  markSeen('thirty', '2026-11-22');
  today(30, '2026-11-22');
  const { phases, until } = play();
  await until('ready');
  expect(phases).not.toContain('end');
});
it('continues with the next match when progress fails after the tenth round', async () => {
  const day = today(9);
  const { result, phases, pick, until } = play();
  await until('ready');
  day.progress = () => new Response(null, { status: 503 });
  await pick();
  await waitFor(() => expect(day.count('POST')).toBe(1));
  await until('ready');
  expect(result.current.state).toMatchObject({ match: { cursor: 0 } });
  expect(result.current.state.done).toBeUndefined();
  expect(phases).not.toContain('failed');
  expect(phases).not.toContain('end');
});
it('ends a zone comparison after ten rounds without reading the daily progress', async () => {
  const calls = server((path, init) =>
    path.endsWith('/zones')
      ? [zoneSelectionRecord]
      : init.method === 'PUT'
        ? { ...gameRecord(10, 'zone-a'), roundResult: hiddenRatio(10) }
        : gameRecord(9, 'zone-a'),
  );
  const { result, pick, until } = play('zone-a');
  await pick();
  await until('end');
  expect(result.current.state.end).toBe('zone');
  expect(result.current.state.done).toBeUndefined();
  expect(calls.some((c) => c.endsWith('/progress'))).toBe(false);
});
it('moves one round for a double proceed and counts skipped rounds', async () => {
  const day = today(12);
  const { result, until, onSuccess } = play();
  await until('ready');
  act(() => result.current.choose('skip'));
  await until('feedback');
  expect(result.current.state.done).toBe(13);
  act(() => {
    result.current.proceed();
    result.current.proceed();
  });
  expect(result.current.state).toMatchObject({
    phase: 'ready',
    match: { cursor: 3 },
  });
  expect(day.count('PUT')).toBe(1);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});
it('shows the result instead of a new game when another tab finished the day', async () => {
  const day = today(59);
  const { result, until } = play();
  await until('ready');
  const api409 = new Response('{"code":"VOTE_ALREADY_RECORDED"}', {
    status: 409,
  });
  const previous = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (init.method !== 'PUT') return previous(url, init);
    day.done = 60;
    day.game = gameRecord(10);
    return api409;
  });
  act(() => result.current.choose(0));
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'sixty', done: 60 });
  expect(day.count('POST')).toBe(0);
});
it('plays today when the finished day turns over while progress is loading', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T14:59:59Z'));
  const day = today(60);
  const finished = day.progress();
  let release: (value: unknown) => void = () => {};
  day.progress = () =>
    new Promise((r) => {
      release = r;
    });
  const { result, until } = play();
  await waitFor(() => expect(day.count('GET', '/progress')).toBe(1));
  vi.setSystemTime(new Date('2026-11-20T15:00:01Z'));
  day.done = 0;
  day.game = gameRecord();
  day.progress = () => ({ ...progressRecord, date: '2026-11-21' });
  await act(async () => release(finished));
  await until('ready');
  expect(result.current.state.done).toBe(0);
});
it('never reads the daily progress while the screens do not stop', async () => {
  const calls = server(() => gameRecord());
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(calls).toEqual(['GET /api/v1/worldcup/games/current']);
});

it('counts the day right when another tab already started the game after thirty', async () => {
  const day = today(30, '2026-11-23');
  day.game = gameRecord();
  const { result, until } = play();
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'thirty', done: 30 });
});
it('still opens the sixty-round result when the last game cannot be read', async () => {
  const day = today(60);
  day.game = undefined as never;
  const { result, until } = play();
  await until('end');
  expect(result.current.state).toMatchObject({ end: 'sixty', done: 60 });
  expect(result.current.state.game).toBeUndefined();
});

it('gives the cards the initial tier the server sent and never fills a missing one', async () => {
  const game = gameRecord();
  game.matchups[0]!.left.initialTier = 4.45;
  game.matchups[0]!.right.initialTier = null;
  server(() => game);
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  expect(
    result.current.state.match!.cards.map((card) => card.initialTier),
  ).toEqual([4.45, null]);
});
it('leaves the ratio unknown for a pick found after a lost response', async () => {
  let stored = gameRecord();
  server((_path, init) => {
    if (init.method === 'PUT') {
      stored = gameRecord(1);
      throw new TypeError('connection lost');
    }
    return stored;
  });
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('failed'));
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.state.phase).toBe('feedback'));
  expect(result.current.state.ratio).toBeUndefined();
});
it('tells a changed match apart from the note of a pick', async () => {
  let stored = gameRecord();
  server((_path, init) => {
    if (init.method !== 'PUT') return stored;
    if (stored.nextRoundNumber === 1) {
      stored = gameRecord(1);
      return new Response('{"code":"VOTE_ALREADY_RECORDED"}', { status: 409 });
    }
    stored = { ...gameRecord(2), roundResult: hiddenRatio(2) };
    return stored;
  });
  const { result } = renderHook(() =>
    useLiveWorldcup(api, undefined, success(), { reduced: true, stops: false }),
  );
  await waitFor(() => expect(result.current.state.phase).toBe('ready'));
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.match?.cursor).toBe(1));
  expect(result.current.notice?.text).toBe(
    '다른 요청으로 진행이 바뀌어 최신 대진을 불러왔어요.',
  );
  act(() => result.current.choose(0));
  await waitFor(() => expect(result.current.state.phase).toBe('feedback'));
  expect(result.current.feedback).toContain('담았어요');
  expect(result.current.notice).toBeUndefined();
});
it('leaves an ended result for the match of the new day only once the day turned', async () => {
  const day = today(30, '2026-11-25');
  const { result, until } = play();
  await until('end');
  expect(result.current.state.date).toBe('2026-11-25');
  let left: boolean | undefined;
  await act(async () => {
    left = await result.current.expire();
  });
  expect(left).toBe(false);
  expect(result.current.state.phase).toBe('end');
  expect(result.current.notice).toBeUndefined();
  Object.assign(day, today(0, '2026-11-26'));
  await act(async () => {
    left = await result.current.expire();
  });
  expect(left).toBe(true);
  await until('ready');
  expect(result.current.state.done).toBe(0);
  expect(result.current.notice?.text).toBe(
    '한국 날짜가 바뀌어 오늘 대진을 다시 불러왔어요.',
  );
});
it('keeps the end screen when the day cannot be checked', async () => {
  const day = today(30, '2026-11-27');
  const { result, until } = play();
  await until('end');
  day.progress = () => new Response(null, { status: 503 });
  let left: boolean | undefined;
  await act(async () => {
    left = await result.current.expire();
  });
  expect(left).toBe(false);
  expect(result.current.state.phase).toBe('end');
});
