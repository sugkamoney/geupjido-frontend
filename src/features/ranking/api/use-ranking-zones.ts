import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchRankingZones } from './client';
import {
  DEFAULT_RANKING_FILTERS,
  normalizeRankingFilters,
  type RankingFilters,
} from './contracts';

export function useRankingZones(
  filters: RankingFilters = DEFAULT_RANKING_FILTERS,
  enabled = true,
) {
  const applied = normalizeRankingFilters(filters);
  return useQuery({
    queryKey: ['ranking', 'zones', applied.region, applied.tab, applied.sort],
    queryFn: ({ signal }) => fetchRankingZones(applied, signal),
    enabled,
    // Switching tier tab or sort keeps the last result (same region counts and
    // publication line) until the new one arrives, so the panel does not reset.
    placeholderData: keepPreviousData,
    retry: false,
  });
}
