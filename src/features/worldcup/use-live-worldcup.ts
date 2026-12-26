import { useCallback, useEffect, useRef, useState } from 'react';
import { formatTier, tierGrade } from '../../components/ui/tier';
import type { WorldcupApi } from './api/client';
import { WorldcupApiError } from './api/client';
import { WorldcupContractError } from './api/validation';
import type {
  Game,
  GameCard,
  GameRound,
  Progress,
  WorldcupZone,
} from './api/contracts';
import { endAfter, toastAfter, type WorldcupEnd } from './flow';
import { browserSeen, type SeenResults } from './seen-results';
import type { Choice, Match, MatchCard } from './source';
import { objectParticle, progressDelay, type Ratio } from './model';
/** General rounds a day; the server counts them. */
export const DAILY_LIMIT = 60;
export const DAILY_LIMIT_MESSAGE =
  '오늘 일반 월드컵을 모두 마쳤어요. 한국 시간 자정부터 다시 참여할 수 있어요.';
export type WorldcupState = {
  phase:
    | 'loading'
    | 'ready'
    | 'pending'
    | 'feedback'
    | 'failed'
    | 'empty'
    | 'limit'
    | 'end';
  match?: Match;
  choice?: Choice;
  ratio?: Ratio;
  message?: string;
  alternatives?: WorldcupZone[];
  /** The screen to show in the `end` phase. */
  end?: WorldcupEnd;
  /** The Korean day of a 10, 30 or 60-round `end`, as the server counts it. */
  date?: string;
  /** Set for the whole game that follows 20, 40 or 50 rounds. */
  toast?: 20 | 40 | 50;
  game?: Game;
  /** Today's general rounds. Unknown for a zone game or a failed progress read. */
  done?: number;
};
export function koreanDate(at = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
function gameCard(card: GameCard, scope?: string): MatchCard {
  const zoneId = scope ?? card.zoneId ?? '';
  return {
    zone: {
      id: zoneId,
      name: card.zoneName,
      district: card.cityName,
      value: formatTier(card.zoneTier),
      grade: tierGrade(card.zoneTier),
    },
    apartment: {
      id: card.complexId,
      zoneId,
      name: card.name,
      households: card.households,
      year: card.approvalYear,
      priceManwon: card.representativeSale.priceTenThousandWon,
      areaM2: card.representativeSale.exclusiveAreaSquareMeters,
      live: true,
    },
    contractDate: card.representativeSale.contractDate,
    initialTier: card.initialTier,
  };
}
export function gameMatch(
  game: Pick<Game, 'baseZoneId'>,
  round: GameRound,
  scope?: string,
): Match {
  return {
    id: `${game.baseZoneId}:${round.roundNumber}:${round.left.complexId}:${round.right.complexId}`,
    cursor: round.roundNumber - 1,
    kind: round.type === 'WITHIN_ZONE' ? 'apartment' : 'zone',
    cards: [gameCard(round.left, scope), gameCard(round.right, scope)],
  };
}
const sameGame = (a: Game, b: Game) =>
  JSON.stringify(a.matchups) === JSON.stringify(b.matchups) &&
  a.baseZoneId === b.baseZoneId &&
  a.selections.every((s) =>
    b.selections.some((t) => JSON.stringify(t) === JSON.stringify(s)),
  ) &&
  a.skips.every((s) =>
    b.skips.some((t) => JSON.stringify(t) === JSON.stringify(s)),
  );
const recordedRounds = (game: Game) =>
  game.selections.length + game.skips.length;
const isError = (e: unknown, status: number, code?: string) =>
  e instanceof WorldcupApiError &&
  e.status === status &&
  (!code || e.code === code);
const DAY_TURNED_MESSAGE = '한국 날짜가 바뀌어 오늘 대진을 다시 불러왔어요.';
/** As long as `wcw-say` in window.css. */
const NOTICE_MS = 2200;
export type WorldcupPlay = ReturnType<typeof useLiveWorldcup>;
export function useLiveWorldcup(
  api: WorldcupApi,
  zoneId: string | undefined,
  onSuccess: (match: Match, choice: Choice) => void,
  /**
   * `stops`: the desktop window. It shows an `end` after a set instead of going
   * on to the next game, and leaves a pick on screen for a shorter time.
   * `seen`: the results that need not stop the play again.
   */
  {
    reduced,
    stops,
    seen = browserSeen,
  }: { reduced: boolean; stops: boolean; seen?: SeenResults },
  onRefresh?: () => void,
) {
  const [state, setState] = useState<WorldcupState>({ phase: 'loading' }),
    [feedback, setFeedback] = useState(''),
    [notice, setNotice] = useState<{ id: number; text: string }>();
  const latest = useRef({ onSuccess, reduced, stops, seen, onRefresh });
  useEffect(() => {
    latest.current = { onSuccess, reduced, stops, seen, onRefresh };
  }, [onSuccess, reduced, stops, seen, onRefresh]);
  const actions = useRef({
    choose: (() => {}) as (choice: Choice) => void,
    retry: () => {},
    alternative: (() => {}) as (id: string) => void,
    proceed: () => {},
    expire: () => Promise.resolve(false),
    say: (() => {}) as (text: string) => void,
  });
  useEffect(() => {
    let alive = true,
      locked = true,
      canRetry = false,
      game: Game | undefined,
      scope = zoneId,
      loadedDate = koreanDate();
    let request: AbortController | undefined,
      advance: ReturnType<typeof setTimeout> | undefined,
      reset: ReturnType<typeof setTimeout> | undefined,
      hush: ReturnType<typeof setTimeout> | undefined;
    let uncertain:
      { game: Game; round: number; choice: Choice; match: Match } | undefined;
    /** Today's rounds before the current game; unknown when not read. */
    let before: number | undefined, toast: WorldcupState['toast'];
    /** What `proceed` does now; taken once so a second call does nothing. */
    let next: (() => void) | undefined;
    let notices = 0;
    const announce = (text: string) => {
      setNotice({ id: ++notices, text });
      clearTimeout(hush);
      hush = setTimeout(() => setNotice(undefined), NOTICE_MS);
    };
    const put = (value: WorldcupState) =>
      setState({
        ...value,
        game,
        toast,
        done:
          before === undefined
            ? undefined
            : before + (game ? recordedRounds(game) : 0),
      });
    const onProceed = (action: () => void) => {
      next = () => {
        next = undefined;
        clearTimeout(advance);
        action();
      };
    };
    const begin = () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      return controller.signal;
    };
    const valid = (signal: AbortSignal) => alive && !signal.aborted;
    const show = (value: Game) => {
      if (
        scope &&
        (value.baseZoneId !== scope ||
          value.matchups.some((r) => r.type !== 'WITHIN_ZONE'))
      )
        throw new WorldcupContractError();
      game = value;
      loadedDate = koreanDate();
      const round = value.matchups.find(
        (r) => r.roundNumber === value.nextRoundNumber,
      );
      if (!round) throw new WorldcupContractError();
      locked = false;
      put({ phase: 'ready', match: gameMatch(value, round, scope) });
    };
    const fail = (e: unknown, match?: Match) => {
      locked = true;
      canRetry = true;
      if (isError(e, 429, 'DAILY_GAME_LIMIT_REACHED'))
        put({
          phase: 'limit',
          message: DAILY_LIMIT_MESSAGE,
        });
      else if (isError(e, 409, 'GAME_UNAVAILABLE'))
        put({ phase: 'empty', message: '비교할 단지가 아직 부족해요.' });
      else
        put({
          phase: 'failed',
          match,
          message: uncertain
            ? '선택 결과를 확인하지 못했어요. 다시 시도하면 저장 여부부터 확인해요.'
            : '대진을 불러오지 못했어요.',
        });
    };
    const start = async (signal: AbortSignal) => {
      if (scope) {
        const zones = await api.zones(signal);
        if (!valid(signal)) return null;
        const zone = zones.find((z) => z.zoneId === scope);
        if (!zone?.canStart) {
          const alternatives = await api.alternatives(scope, signal);
          if (valid(signal))
            put({
              phase: 'empty',
              message: '이 권역은 비교할 단지가 아직 부족해요.',
              alternatives,
            });
          canRetry = true;
          return null;
        }
      }
      try {
        return await api.start(scope, signal);
      } catch (e) {
        if (scope && isError(e, 409, 'GAME_UNAVAILABLE')) {
          const alternatives = await api.alternatives(scope, signal);
          if (valid(signal))
            put({
              phase: 'empty',
              message: '이 권역은 비교할 단지가 아직 부족해요.',
              alternatives,
            });
          canRetry = true;
          return null;
        }
        throw e;
      }
    };
    const currentOrStart = async (
      signal: AbortSignal,
    ): Promise<Game | null> => {
      const date = koreanDate();
      try {
        const current = await api.current(scope, signal);
        if (!valid(signal)) return null;
        if (!scope && date !== koreanDate()) return currentOrStart(signal);
        if (!current.completed) return current;
      } catch (e) {
        if (!isError(e, 404, 'GAME_NOT_FOUND')) throw e;
      }
      if (!valid(signal)) return null;
      if (!scope && date !== koreanDate()) return currentOrStart(signal);
      const started = await start(signal);
      if (valid(signal) && !scope && date !== koreanDate())
        return currentOrStart(signal);
      return started;
    };
    const readProgress = async (signal: AbortSignal) => {
      if (scope || !latest.current.stops) return undefined;
      try {
        return await api.progress(signal);
      } catch {
        // Only the count and the result screens depend on it: play goes on.
        return undefined;
      }
    };
    /** The day of the end screen on show. */
    let shown: string | undefined;
    const stop = (end: WorldcupEnd, today?: Progress) => {
      locked = true;
      canRetry = false;
      before =
        today && today.completedRounds - (game ? recordedRounds(game) : 0);
      shown = today?.date;
      put({ phase: 'end', end, date: shown });
      onProceed(() => void load({ continuing: true }));
    };
    /**
     * Shows the next match, or the result of a day that is already at 30 or 60
     * rounds. `continuing` skips the thirty-round result: it was just shown, or
     * could not be. `known` is progress read a moment ago.
     */
    const openNext = async (
      signal: AbortSignal,
      { continuing = false, known }: { continuing?: boolean; known?: Progress },
    ): Promise<void> => {
      const date = koreanDate();
      const crossedMidnight = () => !scope && date !== koreanDate();
      const progress = known ?? (await readProgress(signal));
      if (!valid(signal)) return;
      const end = progress && endAfter(progress.completedRounds);
      if (
        progress &&
        (end === 'sixty' ||
          (end === 'thirty' &&
            !continuing &&
            !latest.current.seen.has('thirty', progress.date)))
      ) {
        // The result stands on its own; the game only fills the round cells.
        const current = await api.current(scope, signal).catch(() => undefined);
        if (!valid(signal)) return;
        if (crossedMidnight()) return openNext(signal, {});
        game = current;
        loadedDate = date;
        stop(end, progress);
        return;
      }
      const value = await currentOrStart(signal);
      if (!valid(signal) || !value) return;
      if (progress && crossedMidnight()) return openNext(signal, {});
      before = progress && progress.completedRounds - recordedRounds(value);
      show(value);
    };
    const load = async (
      options: { continuing?: boolean; known?: Progress } = {},
    ) => {
      locked = true;
      canRetry = false;
      next = undefined;
      clearTimeout(advance);
      toast =
        (options.known && toastAfter(options.known.completedRounds)) ??
        undefined;
      put({ phase: 'loading' });
      const signal = begin();
      try {
        await openNext(signal, options);
      } catch (e) {
        if (valid(signal)) fail(e);
      }
    };
    const confirm = (
      value: Game,
      match: Match,
      choice: Choice,
      signal: AbortSignal,
      recovered = false,
    ) => {
      if (!valid(signal)) return;
      const round = match.cursor + 1;
      const recorded =
        choice === 'skip'
          ? value.skips.some((s) => s.roundNumber === round)
          : value.selections.some(
              (s) =>
                s.roundNumber === round &&
                s.selectedComplexId === match.cards[choice].apartment.id,
            );
      if (!game || !sameGame(game, value) || !recorded)
        throw new WorldcupContractError();
      if (!recovered && value.roundResult?.roundNumber !== round)
        throw new WorldcupContractError();
      game = value;
      uncertain = undefined;
      const result = value.roundResult;
      // A recovered pick has no round result, so its ratio stays unknown.
      const ratio: Ratio | undefined = recovered
        ? undefined
        : result?.available
          ? {
              kind: 'visible',
              values: [result.leftPercent!, result.rightPercent!],
            }
          : { kind: 'hidden' };
      put({ phase: 'feedback', match, choice, ratio });
      const picked = choice === 'skip' ? undefined : match.cards[choice];
      const name =
        match.kind === 'zone' ? picked?.zone.name : picked?.apartment.name;
      setNotice(undefined);
      setFeedback(
        name
          ? `‘${name}’${objectParticle(name)} 담았어요`
          : '넘긴 판은 담기지 않아요',
      );
      clearTimeout(reset);
      reset = setTimeout(() => {
        if (alive) setFeedback('');
      }, 2400);
      latest.current.onSuccess(match, choice);
      latest.current.onRefresh?.();
      // Read during the feedback so the end screen does not wait for it.
      const progress = value.completed ? readProgress(signal) : undefined;
      onProceed(() => {
        if (!alive) return;
        if (!scope && loadedDate !== koreanDate()) void load();
        else if (value.completed) void finish(signal, progress!);
        else {
          try {
            show(value);
          } catch (e) {
            fail(e);
          }
        }
      });
      advance = setTimeout(
        () => next?.(),
        progressDelay(ratio, latest.current.reduced, latest.current.stops),
      );
    };
    /** After the tenth round: an end screen, or straight on to the next game. */
    const finish = async (
      signal: AbortSignal,
      reading: Promise<Progress | undefined>,
    ) => {
      if (!latest.current.stops) return load();
      if (scope) return stop('zone');
      put({ phase: 'loading' });
      const known = await reading;
      if (!valid(signal)) return;
      const end = known && endAfter(known.completedRounds);
      if (end) stop(end, known);
      else await load({ continuing: true, known });
    };
    const resync = async (signal: AbortSignal, message: string) => {
      uncertain = undefined;
      toast = undefined;
      await openNext(signal, {});
      if (!valid(signal)) return;
      latest.current.onRefresh?.();
      setFeedback(message);
      announce(message);
    };
    /** `false` when the day of the end screen is not over, or not known to be. */
    const expire = async () => {
      const signal = begin();
      try {
        const { date } = await api.progress(signal);
        if (valid(signal) && date === shown) return false;
      } catch {
        if (valid(signal)) return false;
      }
      if (!valid(signal)) return true;
      try {
        await resync(signal, DAY_TURNED_MESSAGE);
      } catch (e) {
        if (valid(signal)) fail(e);
      }
      return true;
    };
    const send = async (choice: Choice, match: Match, signal: AbortSignal) => {
      if (!game) return;
      uncertain = { game, round: match.cursor + 1, choice, match };
      try {
        const value = await api.submit(
          scope,
          match.cursor + 1,
          choice === 'skip' ? 'skip' : match.cards[choice].apartment.id,
          signal,
        );
        if (valid(signal)) confirm(value, match, choice, signal);
      } catch (e) {
        if (!valid(signal)) return;
        if (isError(e, 409) || isError(e, 404, 'GAME_NOT_FOUND')) {
          try {
            await resync(
              signal,
              '다른 요청으로 진행이 바뀌어 최신 대진을 불러왔어요.',
            );
          } catch (error) {
            if (valid(signal)) fail(error);
          }
        } else fail(e, match);
      }
    };
    const choose = async (choice: Choice) => {
      if (locked || !game || game.nextRoundNumber === null) return;
      locked = true;
      const match = gameMatch(
        game,
        game.matchups[game.nextRoundNumber - 1]!,
        scope,
      );
      put({ phase: 'pending', match, choice });
      const signal = begin();
      if (!scope && loadedDate !== koreanDate()) {
        try {
          await resync(signal, DAY_TURNED_MESSAGE);
        } catch (e) {
          if (valid(signal)) fail(e);
        }
        return;
      }
      await send(choice, match, signal);
    };
    const retry = async () => {
      if (!canRetry) return;
      canRetry = false;
      if (!uncertain) {
        await load();
        return;
      }
      const pending = uncertain;
      locked = true;
      put({
        phase: 'pending',
        match: pending.match,
        choice: pending.choice,
      });
      const signal = begin();
      try {
        if (!scope && loadedDate !== koreanDate()) {
          await resync(signal, DAY_TURNED_MESSAGE);
          return;
        }
        let current: Game;
        try {
          current = await api.current(scope, signal);
        } catch (e) {
          if (isError(e, 404, 'GAME_NOT_FOUND')) {
            await resync(signal, '최신 진행을 다시 불러왔어요.');
            return;
          }
          throw e;
        }
        if (!valid(signal)) return;
        if (!scope && loadedDate !== koreanDate()) {
          await resync(signal, DAY_TURNED_MESSAGE);
          return;
        }
        if (!sameGame(pending.game, current)) {
          await resync(signal, '게임이 바뀌어 최신 진행을 불러왔어요.');
          return;
        }
        const selection = current.selections.find(
            (s) => s.roundNumber === pending.round,
          ),
          skip = current.skips.find((s) => s.roundNumber === pending.round);
        if (selection || skip) {
          if (
            (pending.choice === 'skip' && skip) ||
            (pending.choice !== 'skip' &&
              selection?.selectedComplexId ===
                pending.match.cards[pending.choice].apartment.id)
          ) {
            confirm(current, pending.match, pending.choice, signal, true);
          } else
            await resync(
              signal,
              '이미 확정된 판이 있어 최신 진행을 불러왔어요.',
            );
          return;
        }
        game = current;
        await send(pending.choice, pending.match, signal);
      } catch (e) {
        if (valid(signal)) fail(e, pending.match);
      }
    };
    actions.current = {
      choose: (c) => {
        void choose(c);
      },
      retry: () => {
        void retry();
      },
      alternative: (id) => {
        if (!locked) return;
        scope = id;
        game = undefined;
        uncertain = undefined;
        void load();
      },
      proceed: () => next?.(),
      expire,
      say: announce,
    };
    queueMicrotask(() => {
      if (alive) {
        setFeedback('');
        setNotice(undefined);
        void load();
      }
    });
    return () => {
      alive = false;
      locked = true;
      request?.abort();
      clearTimeout(advance);
      clearTimeout(reset);
      clearTimeout(hush);
      actions.current = {
        choose: () => {},
        retry: () => {},
        alternative: () => {},
        proceed: () => {},
        expire: () => Promise.resolve(false),
        say: () => {},
      };
    };
  }, [api, zoneId]);
  // Stable: the result screens read again when it changes.
  const expire = useCallback(() => actions.current.expire(), []);
  return {
    state,
    feedback,
    /** Shown for a short time; every one has a new `id`. */
    notice,
    choose: (choice: Choice) => actions.current.choose(choice),
    retry: () => actions.current.retry(),
    alternative: (id: string) => actions.current.alternative(id),
    /** Skips the rest of the feedback, or leaves an `end` for the next match. */
    proceed: () => actions.current.proceed(),
    /** Leaves an `end` whose day is over; `false` when it is not. */
    expire,
    /** Shows `text` in the window for a short time. */
    say: (text: string) => actions.current.say(text),
  };
}
