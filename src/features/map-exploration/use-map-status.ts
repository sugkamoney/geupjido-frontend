import { useQuery } from '@tanstack/react-query';
import { mapStatusQueryOptions } from '../map-status/query';
import type { MapStatusCardProps } from './map-status-slot';

/** The one status query, as the card and the chip show it. */
export function useMapStatus(): Pick<
  MapStatusCardProps,
  'data' | 'phase' | 'onRetry'
> {
  const { data, isFetching, isError, refetch } = useQuery(
    mapStatusQueryOptions(),
  );
  const phase = data
    ? isFetching
      ? 'refreshing'
      : isError
        ? 'refresh-error'
        : 'ready'
    : isError && !isFetching
      ? 'error'
      : 'loading';
  return {
    data,
    phase,
    onRetry: () => void refetch({ cancelRefetch: false }),
  };
}
