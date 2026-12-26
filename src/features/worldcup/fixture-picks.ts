import { fixtures } from '../map-exploration/fixtures';
import { WorldcupApiError } from './api/client';
import type {
  GameCard,
  GameRound,
  HistoryCandidate,
  HistoryItem,
  HistoryPage,
  SelectionBand,
  ZoneSelection,
} from './api/contracts';

const PAGE_SIZE = 4;
const HISTORY_LIMIT = 100;
const candidate = (card: GameCard): HistoryCandidate => ({
  complexId: card.complexId,
  name: card.name,
  zoneId: card.zoneId!,
  zoneName: card.zoneName,
  cityName: card.cityName,
});
export function toPick(
  round: Pick<GameRound, 'type' | 'left' | 'right'>,
  selectedComplexId: string,
  selectedAt: string,
): HistoryItem {
  return {
    selectedAt,
    matchType: round.type,
    left: candidate(round.left),
    right: candidate(round.right),
    selectedComplexId,
  };
}
const between = (pick: HistoryItem, zoneId: string) =>
  pick.matchType === 'CROSS_ZONE' &&
  (pick.left.zoneId === zoneId || pick.right.zoneId === zoneId);
function bandOf(compared: number, selected: number): SelectionBand {
  if (!compared) return 'NO_COMPARISON';
  if (compared < 5) return 'LOW_SAMPLE';
  // Whole rounds, as on the server: 13 of 44 shows 30% but is below it.
  if (selected * 10 < compared * 3) return 'BELOW_30';
  return selected * 10 < compared * 7 ? 'FROM_30_TO_BELOW_70' : 'AT_LEAST_70';
}
/** Counts every pick, not only the latest 100 of the history. */
export function countSelections(picks: HistoryItem[]): ZoneSelection[] {
  return fixtures.zones.map(({ id }) => {
    const rounds = picks.filter((pick) => between(pick, id));
    const selected = rounds.filter(
      ({ left, right, selectedComplexId }) =>
        (left.complexId === selectedComplexId ? left : right).zoneId === id,
    ).length;
    return {
      zoneId: id,
      comparisonCount: rounds.length,
      selectionCount: selected,
      selectionRatePercent: rounds.length
        ? Math.round((selected / rounds.length) * 100)
        : null,
      band: bandOf(rounds.length, selected),
      hasSelection: selected > 0,
    };
  });
}
/** `picks` run from the oldest to the newest. */
export function historyPage(
  picks: HistoryItem[],
  page: number,
  zoneId: string | undefined,
): HistoryPage {
  if (page < 1 || zoneId === '')
    throw new WorldcupApiError(400, 'INVALID_REQUEST');
  const latest = picks
    .filter((pick) => zoneId === undefined || between(pick, zoneId))
    .slice(-HISTORY_LIMIT)
    .reverse();
  return {
    page,
    pageSize: PAGE_SIZE,
    totalCount: latest.length,
    totalPages: Math.ceil(latest.length / PAGE_SIZE),
    items: latest.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  };
}
