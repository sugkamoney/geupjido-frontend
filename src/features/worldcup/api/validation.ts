import type {
  Game,
  GameCard,
  GameRound,
  HistoryCandidate,
  HistoryItem,
  HistoryPage,
  Metric,
  MyRecord,
  Progress,
  SixtyResult,
  ThirtyResult,
  TypeRounds,
  WorldcupZone,
  ZoneSelection,
  LiveTimeline,
  TimelineCandidate,
} from './contracts';
export class WorldcupContractError extends Error {
  constructor() {
    super('Invalid worldcup API data');
    this.name = 'WorldcupContractError';
  }
}
function requireValue(condition: unknown): asserts condition {
  if (!condition) throw new WorldcupContractError();
}
function object(v: unknown): Record<string, unknown> {
  requireValue(v && typeof v === 'object' && !Array.isArray(v));
  return v as Record<string, unknown>;
}
function string(v: unknown): string {
  requireValue(typeof v === 'string' && v.trim());
  return v;
}
function number(v: unknown): number {
  requireValue(typeof v === 'number' && Number.isFinite(v));
  return v;
}
function count(v: unknown): number {
  const n = number(v);
  requireValue(Number.isSafeInteger(n) && n >= 0);
  return n;
}
function boolean(v: unknown): boolean {
  requireValue(typeof v === 'boolean');
  return v;
}
function array<T>(v: unknown, parse: (v: unknown) => T): T[] {
  requireValue(Array.isArray(v));
  return v.map(parse);
}
function nullable<T>(v: unknown, parse: (v: unknown) => T): T | null {
  return v === null ? null : parse(v);
}
function date(v: unknown): string {
  const s = string(v);
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(s));
  requireValue(new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s);
  return s;
}
function instant(v: unknown): string {
  const s = string(v);
  requireValue(
    /T.*(Z|[+-]\d{2}:\d{2})$/.test(s) && Number.isFinite(Date.parse(s)),
  );
  return s;
}
function oneOf<const T extends string>(...values: T[]) {
  return (v: unknown): T => {
    requireValue(values.includes(v as T));
    return v as T;
  };
}
function tier(v: unknown): number {
  const n = number(v);
  requireValue(n >= 1 && n <= 5.9);
  return n;
}
function percent(v: unknown): number {
  const n = number(v);
  requireValue(n >= 0 && n <= 100);
  return n;
}
function card(v: unknown): GameCard {
  const x = object(v),
    sale = object(x.representativeSale);
  const result = {
    complexId: string(x.complexId),
    name: string(x.name),
    cityName: string(x.cityName),
    zoneName: string(x.zoneName),
    zoneTier: tier(x.zoneTier),
    households: count(x.households),
    approvalYear: count(x.approvalYear),
    representativeSale: {
      exclusiveAreaSquareMeters: number(sale.exclusiveAreaSquareMeters),
      priceTenThousandWon: count(sale.priceTenThousandWon),
      contractDate: date(sale.contractDate),
    },
    zoneId: nullable(x.zoneId, string),
    regionCode: nullable(x.regionCode, string),
    initialTier: nullable(x.initialTier, tier),
  };
  requireValue(result.representativeSale.exclusiveAreaSquareMeters > 0);
  return result;
}
function round(v: unknown): GameRound {
  const x = object(v);
  requireValue(x.type === 'CROSS_ZONE' || x.type === 'WITHIN_ZONE');
  const r: GameRound = {
    roundNumber: count(x.roundNumber),
    type: x.type,
    left: card(x.left),
    right: card(x.right),
  };
  requireValue(r.left.complexId !== r.right.complexId);
  return r;
}
export function parseGame(v: unknown): Game {
  const x = object(v);
  const game: Game = {
    baseZoneId: string(x.baseZoneId),
    tierRangeUsed: nullable(x.tierRangeUsed, number),
    matchups: array(x.matchups, round),
    selections: array(x.selections, (v) => {
      const s = object(v);
      return {
        roundNumber: count(s.roundNumber),
        selectedComplexId: string(s.selectedComplexId),
        selectedAt: instant(s.selectedAt),
      };
    }),
    skips: array(x.skips, (v) => {
      const s = object(v);
      return {
        roundNumber: count(s.roundNumber),
        skippedAt: instant(s.skippedAt),
      };
    }),
    nextRoundNumber: nullable(x.nextRoundNumber, count),
    completed: boolean(x.completed),
    roundResult: null,
  };
  requireValue(
    game.matchups.length === 10 &&
      game.matchups.every((r, i) => r.roundNumber === i + 1),
  );
  const recorded = [...game.selections, ...game.skips]
    .map((s) => s.roundNumber)
    .sort((a, b) => a - b);
  requireValue(recorded.length <= 10 && recorded.every((n, i) => n === i + 1));
  requireValue(game.completed === (recorded.length === 10));
  requireValue(
    game.nextRoundNumber === (game.completed ? null : recorded.length + 1),
  );
  for (const s of game.selections) {
    const r = game.matchups[s.roundNumber - 1]!;
    requireValue(
      [r.left.complexId, r.right.complexId].includes(s.selectedComplexId),
    );
  }
  if (x.roundResult !== null) {
    const r = object(x.roundResult);
    const result = {
      roundNumber: count(r.roundNumber),
      available: boolean(r.available),
      leftPercent: nullable(r.leftPercent, count),
      rightPercent: nullable(r.rightPercent, count),
    };
    requireValue(result.roundNumber >= 1 && result.roundNumber <= 10);
    requireValue(
      result.available
        ? result.leftPercent !== null &&
            result.rightPercent !== null &&
            result.leftPercent + result.rightPercent === 100
        : result.leftPercent === null && result.rightPercent === null,
    );
    game.roundResult = result;
  }
  return game;
}
export function parseProgress(v: unknown): Progress {
  const x = object(v),
    next = nullable(x.nextMilestone, count);
  requireValue(next === null || next === 30 || next === 60);
  const p: Progress = {
    date: date(x.date),
    dailyLimit: count(x.dailyLimit),
    completedRounds: count(x.completedRounds),
    remainingRounds: count(x.remainingRounds),
    nextMilestone: next,
    roundsUntilNextMilestone: nullable(x.roundsUntilNextMilestone, count),
  };
  requireValue(
    p.dailyLimit === 60 &&
      p.completedRounds <= 60 &&
      p.remainingRounds === 60 - p.completedRounds &&
      next ===
        (p.completedRounds < 30 ? 30 : p.completedRounds < 60 ? 60 : null) &&
      p.roundsUntilNextMilestone ===
        (next === null ? null : next - p.completedRounds),
  );
  return p;
}
export function parseThirtyResult(v: unknown): ThirtyResult {
  const x = object(v);
  const r: ThirtyResult = {
    date: date(x.date),
    resultRounds: count(x.resultRounds),
    selectedRounds: count(x.selectedRounds),
    skippedRounds: count(x.skippedRounds),
    comparableRounds: count(x.comparableRounds),
    alignedRounds: count(x.alignedRounds),
    differentRounds: count(x.differentRounds),
    sameZoneRounds: count(x.sameZoneRounds),
    sameTierRounds: count(x.sameTierRounds),
    missingInitialTierRounds: count(x.missingInitialTierRounds),
    state: oneOf(
      'READY',
      'INSUFFICIENT',
      'NO_COMPARABLE',
      'ALL_SKIPPED',
    )(x.state),
    tendency: nullable(x.tendency, oneOf('ALIGNED', 'MIXED', 'DIFFERENT')),
    alignedPercent: nullable(x.alignedPercent, percent),
    headline: string(x.headline),
  };
  const ready = r.state === 'READY';
  requireValue(
    r.resultRounds === 30 &&
      r.selectedRounds + r.skippedRounds === 30 &&
      r.comparableRounds === r.alignedRounds + r.differentRounds &&
      (r.tendency !== null) === ready &&
      (r.alignedPercent !== null) === ready,
  );
  return r;
}
const METRICS = ['LOCATION', 'NEW_BUILD', 'LARGE_COMPLEX', 'VALUE'] as const;
function metric(v: unknown): Metric {
  const x = object(v);
  const m: Metric = {
    metric: oneOf(...METRICS)(x.metric),
    eligibleRounds: count(x.eligibleRounds),
    supportingRounds: count(x.supportingRounds),
    minimumRounds: count(x.minimumRounds),
    state: oneOf('READY', 'INSUFFICIENT')(x.state),
    percent: nullable(x.percent, percent),
  };
  requireValue((m.percent !== null) === (m.state === 'READY'));
  return m;
}
const TYPES = [
  'LOCATION',
  'NEW_BUILD',
  'LARGE_COMPLEX',
  'HIDDEN_VALUE',
  'SEOUL',
  'METRO_AREA',
] as const;
function typeRounds(v: unknown): TypeRounds {
  const x = object(v);
  const t = {
    type: oneOf(...TYPES)(x.type),
    eligibleRounds: count(x.eligibleRounds),
    supportingRounds: count(x.supportingRounds),
  };
  requireValue(t.supportingRounds <= t.eligibleRounds);
  return t;
}
export function parseSixtyResult(v: unknown): SixtyResult {
  const x = object(v);
  const r: SixtyResult = {
    date: date(x.date),
    resultRounds: count(x.resultRounds),
    selectedRounds: count(x.selectedRounds),
    skippedRounds: count(x.skippedRounds),
    representativeType: nullable(x.representativeType, oneOf(...TYPES)),
    representativeLabel: nullable(x.representativeLabel, string),
    strength: nullable(x.strength, oneOf('CLEAR', 'EARLY')),
    headline: string(x.headline),
    shareImageAvailable: boolean(x.shareImageAvailable),
    types: array(x.types, typeRounds),
    metrics: array(x.metrics, metric),
  };
  const typed = r.representativeType !== null;
  requireValue(
    r.resultRounds === 60 &&
      r.selectedRounds + r.skippedRounds === 60 &&
      (r.representativeLabel !== null) === typed &&
      (r.strength !== null) === typed &&
      r.shareImageAvailable === typed &&
      r.types.length === TYPES.length &&
      r.types.every(
        (t, i) =>
          t.type === TYPES[i] &&
          (t.type !== r.representativeType || t.supportingRounds > 0),
      ) &&
      r.metrics.length === METRICS.length &&
      r.metrics.every((m, i) => m.metric === METRICS[i]),
  );
  return r;
}
export function parseZones(v: unknown): WorldcupZone[] {
  return array(v, (v) => {
    const x = object(v);
    const z = {
      zoneId: string(x.zoneId),
      cityName: string(x.cityName),
      zoneName: string(x.zoneName),
      tier: nullable(x.tier, number),
      activeComplexCount: count(x.activeComplexCount),
      canStart: boolean(x.canStart),
    };
    requireValue(z.canStart === (z.tier !== null && z.activeComplexCount >= 5));
    return z;
  });
}
function candidate(v: unknown): TimelineCandidate {
  const x = object(v);
  return {
    complexId: string(x.complexId),
    name: string(x.name),
    zoneId: string(x.zoneId),
    zoneName: string(x.zoneName),
  };
}
export function parseTimeline(v: unknown): LiveTimeline {
  const x = object(v);
  const items = array(x.items, (v) => {
    const x = object(v);
    const row = {
      displayName: string(x.displayName),
      mine: boolean(x.mine),
      selectedAt: instant(x.selectedAt),
      left: candidate(x.left),
      right: candidate(x.right),
      selectedComplexId: string(x.selectedComplexId),
    };
    requireValue(
      row.left.complexId !== row.right.complexId &&
        [row.left.complexId, row.right.complexId].includes(
          row.selectedComplexId,
        ),
    );
    return row;
  });
  requireValue(items.length <= 20);
  return { items };
}
function zoneSelection(v: unknown): ZoneSelection {
  const x = object(v);
  const z: ZoneSelection = {
    zoneId: string(x.zoneId),
    comparisonCount: count(x.comparisonCount),
    selectionCount: count(x.selectionCount),
    selectionRatePercent: nullable(x.selectionRatePercent, percent),
    band: oneOf(
      'NO_COMPARISON',
      'LOW_SAMPLE',
      'BELOW_30',
      'FROM_30_TO_BELOW_70',
      'AT_LEAST_70',
    )(x.band),
    hasSelection: boolean(x.hasSelection),
  };
  const compared = z.comparisonCount;
  requireValue(
    z.selectionCount <= compared &&
      (z.selectionRatePercent === null) === (compared === 0) &&
      (z.band === 'NO_COMPARISON') === (compared === 0) &&
      (z.band === 'LOW_SAMPLE') === (compared >= 1 && compared <= 4),
  );
  return z;
}
export function parseSelectionMap(v: unknown): ZoneSelection[] {
  return array(object(v).zones, zoneSelection);
}
function historyCandidate(v: unknown): HistoryCandidate {
  return { ...candidate(v), cityName: string(object(v).cityName) };
}
function historyItem(v: unknown): HistoryItem {
  const x = object(v);
  const item: HistoryItem = {
    selectedAt: instant(x.selectedAt),
    matchType: oneOf('CROSS_ZONE', 'WITHIN_ZONE')(x.matchType),
    left: historyCandidate(x.left),
    right: historyCandidate(x.right),
    selectedComplexId: string(x.selectedComplexId),
  };
  requireValue(
    item.left.complexId !== item.right.complexId &&
      [item.left.complexId, item.right.complexId].includes(
        item.selectedComplexId,
      ),
  );
  return item;
}
export function parseHistory(v: unknown): HistoryPage {
  const x = object(v);
  requireValue(x.pageSize === 4);
  const page: HistoryPage = {
    page: count(x.page),
    pageSize: 4,
    totalCount: count(x.totalCount),
    totalPages: count(x.totalPages),
    items: array(x.items, historyItem),
  };
  // A page past the end is empty but keeps the same totals.
  requireValue(
    page.page >= 1 &&
      page.totalCount <= 100 &&
      page.totalPages === Math.ceil(page.totalCount / page.pageSize) &&
      page.items.length <= page.pageSize,
  );
  return page;
}
function displayNumber(v: unknown): string {
  const s = string(v);
  requireValue(/^\d{4}$/.test(s));
  return s;
}
export function parseMyRecord(v: unknown): MyRecord {
  const x = object(v);
  const r: MyRecord = {
    displayName: nullable(x.displayName, string),
    displayNumber: nullable(x.displayNumber, displayNumber),
    totalCompletedRounds: count(x.totalCompletedRounds),
    todayCompletedRounds: count(x.todayCompletedRounds),
    todayRemainingRounds: count(x.todayRemainingRounds),
    nextScheduledAt: nullable(x.nextScheduledAt, instant),
    latestSixtyRoundResultDate: nullable(x.latestSixtyRoundResultDate, date),
  };
  requireValue(
    (r.displayName === null) === (r.displayNumber === null) &&
      r.todayCompletedRounds + r.todayRemainingRounds === 60 &&
      r.totalCompletedRounds >= r.todayCompletedRounds,
  );
  return r;
}
