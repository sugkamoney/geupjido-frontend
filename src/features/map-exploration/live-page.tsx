import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDelayedFlag } from '../../components/ui';
import { MapStatusSlot, type MapStatusCardProps } from './map-status-slot';
import { MapBasisSlot } from './map-basis-slot';
import { MapBasisContext } from '../map-basis/context';
import type { MapBasis } from '../map-basis/model';
import { ExplorationPage } from './exploration-page';
import { createDefaultMapAdapter } from './map-provider';
import { createMapApi, MapApiError } from './api/client';
import {
  cityData,
  createLiveSources,
  toApartment,
  toZone,
} from './api/live-source';
import type { MapBounds } from './api/contracts';
import { readCachedCities, writeCachedCities } from './api/city-cache';
import type { ExplorationData, GeoBounds, MapAdapter } from './types';

const apiClient = createMapApi();
const compactQuery = '(max-width: 767px)';
function subscribeCompact(notify: () => void) {
  const media = window.matchMedia?.(compactQuery);
  media?.addEventListener('change', notify);
  return () => media?.removeEventListener('change', notify);
}
const isCompact = () => window.matchMedia?.(compactQuery).matches ?? false;
const retry = (attempt: number, error: Error) =>
  !(error instanceof MapApiError && error.status < 500) && attempt < 1;
/** From a shared link; see `ExplorationPage`. */
type WorldcupStart = {
  startWorldcup?: boolean;
  onWorldcupStarted?: () => void;
};
export function LiveExplorationPage({
  api = apiClient,
  createAdapter = createDefaultMapAdapter,
  mapStatusRenderer,
  startWorldcup,
  onWorldcupStarted,
}: WorldcupStart & {
  mapStatusRenderer?: ComponentType<MapStatusCardProps>;
  api?: ReturnType<typeof createMapApi>;
  createAdapter?: (data: ExplorationData) => MapAdapter;
}) {
  const cities = useQuery({
    queryKey: ['map', 'cities'],
    queryFn: async ({ signal }) => {
      const result = await api.cities(signal);
      writeCachedCities(result);
      return result;
    },
    // A reload starts from the last catalog so the map mounts in the first
    // frame instead of after a loading card; it always refetches (stale).
    initialData: readCachedCities,
    initialDataUpdatedAt: 0,
    retry,
    retryDelay: 300,
  });
  if (!cities.data?.length)
    return (
      <main className="page">
        <section className="message">
          <h1>급지도</h1>
          <p role="status">
            {cities.isPending
              ? '서비스 지역을 불러오고 있어요.'
              : cities.isError
                ? '지도 데이터를 불러오지 못했어요.'
                : '현재 서비스 지역이 없어요.'}
          </p>
          {!cities.isPending && (
            <button onClick={() => void cities.refetch()}>다시 불러오기</button>
          )}
        </section>
      </main>
    );
  return (
    <LiveMap
      api={api}
      initial={cityData(cities.data)}
      createAdapter={createAdapter}
      mapStatusRenderer={mapStatusRenderer}
      catalogError={cities.isError}
      retryCatalog={() => void cities.refetch()}
      startWorldcup={startWorldcup}
      onWorldcupStarted={onWorldcupStarted}
    />
  );
}

function LiveMap({
  api,
  initial,
  createAdapter,
  catalogError,
  mapStatusRenderer,
  retryCatalog,
  startWorldcup,
  onWorldcupStarted,
}: WorldcupStart & {
  api: ReturnType<typeof createMapApi>;
  initial: ExplorationData;
  createAdapter: (data: ExplorationData) => MapAdapter;
  mapStatusRenderer?: ComponentType<MapStatusCardProps>;
  catalogError: boolean;
  retryCatalog: () => void;
}) {
  const [adapter] = useState(() => createAdapter(initial));
  // Mobile web has no basis switch yet, so it always shows the initial basis.
  const [chosenBasis, setBasis] = useState<MapBasis>('initial');
  const compact = useSyncExternalStore(subscribeCompact, isCompact);
  const basis = compact ? 'initial' : chosenBasis;
  const sources = useMemo(() => createLiveSources(api), [api]);
  const [viewport, setViewport] = useState<{
    bounds: MapBounds;
    zoom: number;
  }>();
  const onViewportChange = useCallback((b: GeoBounds, zoom: number) => {
    const value = {
      bounds: {
        west: b.sw.lng,
        south: b.sw.lat,
        east: b.ne.lng,
        north: b.ne.lat,
      },
      zoom,
    };
    setViewport((previous) =>
      JSON.stringify(previous) === JSON.stringify(value) ? previous : value,
    );
  }, []);
  const zonesEnabled = !!viewport && viewport.zoom >= 12.5;
  const pinsEnabled = !!viewport && viewport.zoom >= 14.5;
  // A new viewport is a new query key. Keep the last result on screen until the
  // new one arrives so labels and pins do not blink on every camera move. The
  // zoom gates below still drop zones/pins outside their levels.
  const zones = useQuery({
    queryKey: ['map', 'zones', viewport?.bounds],
    enabled: zonesEnabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.zones(viewport!.bounds, signal),
    retry,
    retryDelay: 300,
  });
  const pins = useQuery({
    queryKey: ['map', 'complexes', viewport?.bounds],
    enabled: pinsEnabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.complexes(viewport!.bounds, signal),
    retry,
    retryDelay: 300,
  });
  const failed =
    (zonesEnabled && zones.isError) || (pinsEnabled && pins.isError);
  const fetching =
    (zonesEnabled && zones.isFetching) || (pinsEnabled && pins.isFetching);
  const empty = zonesEnabled && zones.isSuccess && !zones.data.length;
  // Labels stay on screen while the next range loads (keepPreviousData), so
  // the status line speaks up only when a load is actually slow.
  const slowFetch = useDelayedFlag(fetching);
  const statusContent = failed ? (
    <div role="alert">
      지도 데이터를 불러오지 못했어요.{' '}
      <button
        onClick={() => {
          if (zonesEnabled) void zones.refetch();
          if (pinsEnabled) void pins.refetch();
        }}
      >
        다시 불러오기
      </button>
    </div>
  ) : slowFetch ? (
    <span role="status">지도 데이터를 불러오고 있어요.</span>
  ) : empty ? (
    <span role="status">현재 지도 범위에 권역이 없어요.</span>
  ) : undefined;
  const data = {
    ...initial,
    zones: zonesEnabled ? (zones.data ?? []).map(toZone) : [],
    apartments: pinsEnabled ? (pins.data ?? []).map(toApartment) : [],
  };
  return (
    <MapBasisContext value={basis}>
      <ExplorationPage
        live
        startWorldcup={startWorldcup}
        onWorldcupStarted={onWorldcupStarted}
        adapter={adapter}
        data={data}
        source={sources.source}
        searchSource={sources.searchSource}
        onViewportChange={onViewportChange}
        zonesSettled={
          zonesEnabled &&
          ((zones.isSuccess && !zones.isPlaceholderData) || zones.isError)
        }
        desktopMapOverlay={({ openWorldcup }) => (
          <>
            <MapBasisSlot basis={basis} onChange={setBasis} />
            {mapStatusRenderer && (
              <MapStatusSlot
                basis={basis}
                renderer={mapStatusRenderer}
                onVote={openWorldcup}
              />
            )}
          </>
        )}
        statusContent={
          catalogError ? (
            <>
              <div role="alert">
                서비스 지역 갱신에 실패했어요.{' '}
                <button onClick={retryCatalog}>
                  서비스 지역 다시 불러오기
                </button>
              </div>
              {statusContent}
            </>
          ) : (
            statusContent
          )
        }
      />
    </MapBasisContext>
  );
}
