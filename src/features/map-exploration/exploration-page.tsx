import { useZoneNavigation } from './use-zone-navigation';
import { DEFAULT_RANKING_FILTERS } from '../ranking/api/contracts';
import {
  RankingContent,
  type RankingSlotContext,
} from '../ranking/ranking-content';
import { WeeklyReportPanel } from '../weekly-report/panel';
import { liveWorldcupSource } from '../worldcup/live-source';
import { LiveTimeline } from '../worldcup/live-data';
import { useLiveTimeline } from '../worldcup/use-live-data';
import {
  RecordDialog,
  type RecordView,
} from '../worldcup/my-record/record-dialog';
import { RecordPanel } from '../worldcup/my-record/record-panel';
import { hasWorldcupWindow, useWorldcupWindow } from '../worldcup/use-media';
import { WorldcupDialog } from '../worldcup/worldcup-dialog';
import { Timeline, TimelineFilters } from '../worldcup/timeline';
import {
  fixtureWorldcupSource,
  withNavigation,
  type WorldcupSource,
  type TimelineEntry,
  type Match,
  type Choice,
} from '../worldcup/source';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useMapBasis } from '../map-basis/context';
import { useSearch } from '../search/use-search';
import { fixtureSearchSource, type SearchSource } from '../search/source';
import type { SearchTarget } from '../search/model';
import { AppShell } from '../../components/app-shell/app-shell';
import { fixtures, fixtureSource } from './fixtures';
import { createDefaultMapAdapter } from './map-provider';
import { MapSurface } from './map-surface';
import { ZONE_LEVEL_DEFAULT_CENTER } from './model';
import { useZoneDetail } from './use-zone-detail';
import { buildZoneDetail } from './zone-detail';
import type {
  Apartment,
  ExplorationData,
  ExplorationSource,
  GeoBounds,
  MapAdapter,
  MapLabel,
  Zone,
  ZoneDetail,
} from './types';

/** Mounted with a list panel's content, so it is open exactly as long as this. */
function ListPanelSession({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  useLayoutEffect(() => {
    onOpenChange(true);
    return () => onOpenChange(false);
  }, [onOpenChange]);
  return null;
}

export function ExplorationPage({
  adapter: providedAdapter,
  source = fixtureSource,
  data = fixtures,
  searchSource = fixtureSearchSource,
  worldcupSource: providedWorldcupSource,
  live = false,
  onViewportChange,
  statusContent,
  desktopMapOverlay,
  zonesSettled,
  startWorldcup = false,
  onWorldcupStarted,
}: {
  adapter?: MapAdapter;
  source?: ExplorationSource;
  data?: ExplorationData;
  searchSource?: SearchSource;
  worldcupSource?: WorldcupSource;
  live?: boolean;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
  statusContent?: ReactNode;
  /** Desktop overlay above the map; receives page actions such as the worldcup. */
  desktopMapOverlay?: (actions: {
    openWorldcup: (origin: HTMLElement) => void;
  }) => ReactNode;
  /** Live only: zones for the current range answered (or failed). See MapSurface. */
  zonesSettled?: boolean;
  /** Opens the worldcup as soon as the page mounts, for a shared link. */
  startWorldcup?: boolean;
  onWorldcupStarted?: () => void;
}) {
  const worldcupSource =
    providedWorldcupSource ??
    (live ? liveWorldcupSource : fixtureWorldcupSource);
  const [revision, setRevision] = useState(0);
  const [adapter] = useState(
    () => providedAdapter ?? createDefaultMapAdapter(data),
  );
  const camera = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const { cancel: cancelZoneNavigation, navigate: navigateZone } =
    useZoneNavigation(source);
  const [rankingQuery, setRankingQuery] = useState(DEFAULT_RANKING_FILTERS);
  const [rankingDetail, setRankingDetail] = useState<{
    source: ExplorationSource;
    value: ZoneDetail;
  }>();

  const [worldcup, setWorldcup] = useState<{
    zone?: Zone;
    origin: HTMLElement | null;
  } | null>(startWorldcup ? { origin: null } : null);
  useEffect(() => {
    if (startWorldcup) onWorldcupStarted?.();
  }, [startWorldcup, onWorldcupStarted]);
  /** Counts the presses on a comparison that has a single complex; 0 hides. */
  const [alone, setAlone] = useState(0);
  useEffect(() => {
    if (!alone) return;
    const timer = setTimeout(() => setAlone(0), 2200);
    return () => clearTimeout(timer);
  }, [alone]);
  const [picks, setPicks] = useState(0);
  const [ownTimeline, setOwnTimeline] = useState<TimelineEntry[]>([]);
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'zone'>('all');
  const openWorldcup = (origin: HTMLElement, scope?: Zone) => {
    const loaded = detail.value;
    if (
      hasWorldcupWindow() &&
      scope &&
      loaded?.zone.id === scope.id &&
      loaded.apartments.length === 1
    ) {
      setAlone((n) => n + 1);
      return;
    }
    cancelZoneNavigation();
    setWorldcup({ zone: scope, origin });
  };
  const recordChoice = (match: Match, choice: Choice) => {
    if (choice === 'skip') return;
    if (live) {
      setPicks((n) => n + 1);
      return;
    }
    setPicks((n) => n + 1);
    setOwnTimeline((rows) => [
      {
        id: `own-${crypto.randomUUID()}`,
        match: withNavigation(match, data.zones),
        picked: choice,
        author: '나',
        time: '방금',
      },
      ...rows,
    ]);
  };
  const [zoneId, setZoneId] = useState<string>();
  const [selectedZone, setSelectedZone] = useState<Zone>();
  const [apartmentId, setApartmentId] = useState<string>();
  const [selectedApartment, setSelectedApartment] = useState<Apartment>();
  const [searchTarget, setSearchTarget] = useState<SearchTarget>();
  const [sheetExpanded, setSheetExpanded] = useState(false);
  // 랭킹·리포트에서 연 상세는 민심 급지다. 지도에서 고르거나 목록 패널을 닫으면
  // 지도 기준을 따르고, 패널을 다시 열어도 목록에서 누르기 전까지 그대로다.
  // 랭킹↔리포트 전환은 한 commit 안에서 닫힘·열림이 이어져 닫힘으로 보지 않는다.
  const mapBasis = useMapBasis();
  const [zoneFromList, setZoneFromList] = useState(false);
  const [listPanelOpen, setListPanelOpen] = useState(false);
  if (zoneFromList && !listPanelOpen) setZoneFromList(false);
  const detailBasis = zoneFromList ? 'vote' : mapBasis;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current) adapter.destroy();
      });
    };
  }, [adapter]);
  const detail = useZoneDetail(zoneId, source, rankingDetail);
  const searchZone =
    searchTarget?.kind === 'zone'
      ? searchTarget.item
      : searchTarget?.kind === 'apartment'
        ? searchTarget.zone
        : undefined;
  const zone =
    detail.value?.zone ??
    data.zones.find((x) => x.id === zoneId) ??
    (searchZone?.id === zoneId ? searchZone : undefined) ??
    (selectedZone?.id === zoneId ? selectedZone : undefined);
  const liveTimeline = useLiveTimeline(
    live ? worldcupSource.api : undefined,
    timelineFilter === 'zone' ? zone?.id : undefined,
    revision,
  );
  if (zone && zone !== selectedZone) setSelectedZone(zone);
  const fallbackItem =
    data.apartments.find((x) => x.id === apartmentId) ??
    (searchTarget?.kind === 'apartment' && searchTarget.item.id === apartmentId
      ? searchTarget.item
      : undefined) ??
    (selectedApartment?.id === apartmentId ? selectedApartment : undefined);
  const retainedPoint =
    selectedApartment?.id === apartmentId
      ? selectedApartment?.point
      : undefined;
  const fallbackApartment = fallbackItem
    ? { ...fallbackItem, point: fallbackItem.point ?? retainedPoint }
    : undefined;
  const detailApartment = detail.value?.apartments.find(
    (x) => x.id === apartmentId,
  );
  const apartment = detailApartment
    ? {
        ...detailApartment,
        point: detailApartment.point ?? fallbackApartment?.point,
      }
    : fallbackApartment;
  // Retain coordinates learned after selection, independently of viewport data.
  if (
    apartment?.point &&
    selectedApartment?.id === apartment.id &&
    (selectedApartment.point?.lat !== apartment.point.lat ||
      selectedApartment.point?.lng !== apartment.point.lng)
  ) {
    setSelectedApartment({ ...selectedApartment, point: apartment.point });
  }
  const clear = () => {
    cancelZoneNavigation();
    setZoneId(undefined);
    setZoneFromList(false);
    setRankingDetail(undefined);
    setSelectedZone(undefined);
    setSearchTarget(undefined);
    setApartmentId(undefined);
    setSelectedApartment(undefined);
    setSheetExpanded(false);
    adapter.releaseAnchor();
  };
  const applyLabelSelection = (label: MapLabel) => {
    setZoneFromList(false);
    setApartmentId(undefined);
    setSelectedApartment(undefined);
    if (label.kind === 'gu' || label.id !== zoneId) setRankingDetail(undefined);
    if (label.kind === 'gu') {
      setZoneId(undefined);
      setSelectedZone(undefined);
      setSearchTarget(undefined);
      setSheetExpanded(false);
      if (label.bounds) adapter.fit(label.bounds, 48, [12.55, 13.5], true);
    } else {
      setSelectedZone({ ...label, kind: 'zone' });
      setZoneId(label.id);
      adapter.center(
        label.point,
        Math.max(adapter.getSnapshot().zoom, 12.5),
        true,
      );
    }
  };
  const selectLabel = (label: MapLabel) => {
    cancelZoneNavigation();
    applyLabelSelection(label);
  };
  const selectApartment = (item: Apartment, origin: 'map' | 'list') => {
    cancelZoneNavigation();
    if (item.zoneId !== zoneId) {
      setRankingDetail(undefined);
      setSelectedZone(data.zones.find((entry) => entry.id === item.zoneId));
    }
    setZoneId(item.zoneId);
    setApartmentId(item.id);
    setSelectedApartment(item);
    if (origin === 'map') {
      setZoneFromList(false);
      adapter.releaseAnchor();
    } else if (item.point) {
      setSheetExpanded(false);
      adapter.center(item.point, Math.max(camera.zoom, 15), true);
    }
  };
  const navigateTimelineZone = (id: string, signal: AbortSignal) =>
    navigateZone(id, signal, ({ zone }) => applyLabelSelection(zone));
  const rankingSlot = {
    ranking: ({ signal, onZoneSelected }: RankingSlotContext) => (
      <>
        <ListPanelSession onOpenChange={setListPanelOpen} />
        <RankingContent
          signal={signal}
          query={rankingQuery}
          selectedZoneId={zoneId}
          onQueryChange={(query) => {
            cancelZoneNavigation();
            setRankingQuery(query);
          }}
          onSelectZone={(id, onError) => {
            void navigateZone(
              id,
              signal,
              (value) => {
                applyLabelSelection(value.zone);
                setSearchTarget(undefined);
                setSheetExpanded(false);
                setRankingDetail({ source, value });
                setZoneFromList(true);
                onZoneSelected();
              },
              onError,
            );
          }}
        />
      </>
    ),
  };
  const reportSlot = {
    report: ({ signal, onZoneSelected }: RankingSlotContext) => (
      <>
        <ListPanelSession onOpenChange={setListPanelOpen} />
        <WeeklyReportPanel
          onSelectZone={(id) => {
            void navigateZone(
              id,
              signal,
              (value) => {
                applyLabelSelection(value.zone);
                setSearchTarget(undefined);
                setSheetExpanded(false);
                setRankingDetail({ source, value });
                setZoneFromList(true);
                onZoneSelected();
              },
              // Published zone IDs can be gone from the current map; let the
              // detail panel show its failure state and retry.
              () => {
                setApartmentId(undefined);
                setSelectedApartment(undefined);
                setRankingDetail(undefined);
                setSearchTarget(undefined);
                setZoneId(id);
                setZoneFromList(true);
                onZoneSelected();
              },
            );
          }}
          onSelectCity={(id) => {
            const city = data.districts.find((item) => item.id === id);
            if (city) selectLabel(city);
          }}
          onCompare={(origin) => openWorldcup(origin)}
        />
      </>
    ),
  };
  // The windows of my record need the desktop width.
  const hasRecord = useWorldcupWindow();
  const [recordWindow, setRecordWindow] = useState<{
    view: RecordView;
    origin: HTMLElement;
  } | null>(null);
  // Growing the browser again must not bring the window back.
  if (recordWindow && !hasRecord) setRecordWindow(null);
  const recordSlot = {
    record: ({ onClose }: { onClose: () => void }) => (
      <RecordPanel
        api={worldcupSource.api}
        revision={revision}
        onClose={onClose}
        onContinue={(origin) => openWorldcup(origin)}
        onResult={(origin) => setRecordWindow({ view: 'result', origin })}
        onMap={(origin) => setRecordWindow({ view: 'map', origin })}
      />
    ),
  };
  const search = useSearch(
    searchSource,
    (target) => {
      setSearchTarget(target);
      setZoneFromList(false);
      if (target.kind === 'apartment') selectApartment(target.item, 'list');
      else selectLabel(target.item);
    },
    cancelZoneNavigation,
  );
  const allApartments = new Map<string, Apartment>();
  for (const item of [
    ...data.apartments,
    ...(detail.value?.apartments ?? []),
    ...(apartment ? [apartment] : []),
  ]) {
    allApartments.set(item.id, {
      ...item,
      point: item.point ?? allApartments.get(item.id)?.point,
    });
  }
  const mapData = {
    ...data,
    zones: [
      ...new Map(
        [...data.zones, ...(zone ? [zone] : [])].map((item) => [item.id, item]),
      ).values(),
    ],
    apartments: [...allApartments.values()],
  };
  return (
    <>
      <AppShell
        {...(live ? { ...rankingSlot, ...reportSlot } : {})}
        {...(hasRecord ? recordSlot : {})}
        onWorldcupStart={(origin) => openWorldcup(origin)}
        timelineVisible={
          live ? liveTimeline.visible : worldcupSource.timeline.visible
        }
        timelineHeader={
          <TimelineFilters
            zone={zone}
            filter={timelineFilter}
            onChange={setTimelineFilter}
          />
        }
        timeline={
          live ? (
            <LiveTimeline
              filter={timelineFilter}
              model={liveTimeline}
              zoneName={zone?.name}
              onZone={navigateTimelineZone}
            />
          ) : (
            <Timeline
              entries={[...ownTimeline, ...worldcupSource.timeline.entries]}
              zone={zone}
              filter={timelineFilter}
              onZone={selectLabel}
            />
          )
        }
        search={search}
        displayLevel={zoneId || camera.zoom >= 12.5 ? 'zone' : 'gu'}
        sheetExpanded={sheetExpanded}
        onSheetExpandedChange={setSheetExpanded}
        onLevelChange={(level) => {
          cancelZoneNavigation();
          if (level === 'gu') {
            clear();
            adapter.fit(data.overview, 48, [9.5, 12.49], true);
          } else
            adapter.center(
              zone?.point ?? ZONE_LEVEL_DEFAULT_CENTER,
              Math.max(camera.zoom, 12.9),
              true,
            );
        }}
        onMapCommand={(command) => {
          cancelZoneNavigation();
          if (command === 'fit') {
            adapter.fit(data.overview, 48, [9.5, 12.49], true);
          } else adapter.zoom(command === 'zoom-in' ? 1 : -1, undefined, true);
        }}
        detail={
          zone
            ? buildZoneDetail({
                zone,
                basis: detailBasis,
                onCompare: (origin) => openWorldcup(origin, zone),
                value: detail.value
                  ? {
                      ...detail.value,
                      apartments: detail.value.apartments.map((item) => ({
                        ...item,
                        point: item.point ?? allApartments.get(item.id)?.point,
                      })),
                    }
                  : undefined,
                failed: detail.failed,
                retry: detail.retry,
                selected: apartment,
                onSelect: (item) => selectApartment(item, 'list'),
              })
            : zoneId
              ? {
                  id: zoneId,
                  title: '권역 정보',
                  location: '',
                  content: (
                    <div role="status">
                      {detail.failed ? (
                        <>
                          <p>권역 정보를 불러오지 못했어요.</p>
                          <button onClick={detail.retry}>다시 불러오기</button>
                        </>
                      ) : (
                        '권역 정보를 불러오고 있어요.'
                      )}
                    </div>
                  ),
                }
              : undefined
        }
        onDetailClose={clear}
        desktopMapOverlay={desktopMapOverlay?.({
          openWorldcup: (origin) => openWorldcup(origin),
        })}
        map={({ frame }) => (
          <MapSurface
            adapter={adapter}
            onNavigationStart={cancelZoneNavigation}
            live={live}
            onViewportChange={onViewportChange}
            statusContent={statusContent}
            zonesSettled={zonesSettled}
            frame={frame}
            data={mapData}
            zoneId={zoneId}
            apartmentId={apartmentId}
            onLabel={selectLabel}
            onApartment={(item) => selectApartment(item, 'map')}
          />
        )}
      />
      {alone > 0 && (
        <p key={alone} className="worldcup-say" data-page role="alert">
          <span>아직 이 권역에는 비교할 단지가 한 곳뿐이에요</span>
        </p>
      )}
      {worldcup && (
        <WorldcupDialog
          source={worldcupSource}
          revision={revision}
          onRefresh={() => setRevision((n) => n + 1)}
          zone={worldcup.zone}
          count={picks}
          origin={worldcup.origin}
          onClose={() => {
            setWorldcup(null);
            setRevision((n) => n + 1);
          }}
          onSuccess={recordChoice}
        />
      )}
      {recordWindow && (
        <RecordDialog
          view={recordWindow.view}
          source={worldcupSource}
          note={live ? undefined : worldcupSource.label}
          origin={recordWindow.origin}
          onClose={() => setRecordWindow(null)}
          onGone={() => {
            setRecordWindow(null);
            setRevision((n) => n + 1);
          }}
        />
      )}
    </>
  );
}
