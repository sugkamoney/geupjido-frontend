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
} from './validation';
export class WorldcupApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`Worldcup API request failed (${status})`);
    this.name = 'WorldcupApiError';
  }
}
async function request<T>(
  path: string,
  method: string,
  signal: AbortSignal,
  parse: (value: unknown) => T,
  body?: unknown,
): Promise<T> {
  signal.throwIfAborted();
  const response = await fetch(`/api/v1/worldcup${path}`, {
    method,
    signal,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  signal.throwIfAborted();
  if (!response.ok) {
    const value: unknown = await response.json().catch(() => undefined);
    signal.throwIfAborted();
    const code =
      value &&
      typeof value === 'object' &&
      'code' in value &&
      typeof value.code === 'string'
        ? value.code
        : undefined;
    throw new WorldcupApiError(response.status, code);
  }
  const value: unknown = await response.json();
  signal.throwIfAborted();
  return parse(value);
}
const path = (zoneId?: string) =>
  zoneId === undefined
    ? '/games'
    : `/zones/${encodeURIComponent(zoneId)}/games`;
export function createWorldcupApi() {
  return {
    start: (zoneId: string | undefined, signal: AbortSignal) =>
      request(path(zoneId), 'POST', signal, parseGame),
    current: (zoneId: string | undefined, signal: AbortSignal) =>
      request(path(zoneId) + '/current', 'GET', signal, parseGame),
    submit: (
      zoneId: string | undefined,
      round: number,
      choice: string,
      signal: AbortSignal,
    ) =>
      request(
        `${path(zoneId)}/current/rounds/${round}/${choice === 'skip' ? 'skip' : 'vote'}`,
        'PUT',
        signal,
        parseGame,
        choice === 'skip' ? undefined : { selectedComplexId: choice },
      ),
    zones: (signal: AbortSignal) =>
      request('/zones', 'GET', signal, parseZones),
    alternatives: (zoneId: string, signal: AbortSignal) =>
      request(
        `/zones/${encodeURIComponent(zoneId)}/alternatives`,
        'GET',
        signal,
        parseZones,
      ),
    progress: (signal: AbortSignal) =>
      request('/progress', 'GET', signal, parseProgress),
    result30: (signal: AbortSignal) =>
      request('/results/30', 'GET', signal, parseThirtyResult),
    result60: (signal: AbortSignal) =>
      request('/results/60', 'GET', signal, parseSixtyResult),
    /** The last finished sixty rounds, whichever day that was. */
    latestResult60: (signal: AbortSignal) =>
      request('/results/60/latest', 'GET', signal, parseSixtyResult),
    myRecord: (signal: AbortSignal) =>
      request('/me', 'GET', signal, parseMyRecord),
    timeline: (zoneId: string | undefined, signal: AbortSignal) =>
      request(
        '/timeline' +
          (zoneId === undefined ? '' : `?${new URLSearchParams({ zoneId })}`),
        'GET',
        signal,
        parseTimeline,
      ),
    /** Every day of this visitor, for every zone on the map. */
    selectionMap: (signal: AbortSignal) =>
      request('/selections/map', 'GET', signal, parseSelectionMap),
    history: (page: number, zoneId: string | undefined, signal: AbortSignal) =>
      request(
        `/selections/history?${new URLSearchParams({
          page: String(page),
          ...(zoneId === undefined ? {} : { zoneId }),
        })}`,
        'GET',
        signal,
        parseHistory,
      ),
  };
}
export type WorldcupApi = ReturnType<typeof createWorldcupApi>;
export const worldcupApi = createWorldcupApi();
