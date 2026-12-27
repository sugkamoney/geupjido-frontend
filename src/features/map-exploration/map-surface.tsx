import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { GradeChip } from '../../components/ui';
import { currentLayout } from '../../components/app-shell/layout';
import type { MapFrame } from '../../components/app-shell/types';
import { MapStatusView } from './map-status';
import { useMapBasis } from '../map-basis/context';
import {
  MAP_BASES,
  basisLabel,
  viewForBasis,
  type MapBasis,
} from '../map-basis/model';
import { LabelGradeChip } from './label-grade-chip';
import { MapTarget } from './map-target';
import { useMapInput } from './use-map-input';
import {
  LABEL_HOUSE_HEIGHT,
  labelHousePath,
  layoutOverlays,
  polygonOpacity,
  visibleApartments,
  visibleLabels,
  ZONE_LEVEL,
} from './model';

/** 구 라벨을 붙잡아 두는 최대 시간: 카메라 이동 + 200ms 대기 + 보통 응답 시간보다 넉넉하게. */
const HOLD_MS = 1500;
import type {
  Apartment,
  ExplorationData,
  MapAdapter,
  MapLabel,
  GeoBounds,
} from './types';

export function MapSurface({
  adapter,
  frame,
  data,
  zoneId,
  apartmentId,
  onLabel,
  onApartment,
  onNavigationStart,
  onReload = () => window.location.reload(),
  live = false,
  onViewportChange,
  statusContent,
  zonesSettled,
}: {
  adapter: MapAdapter;
  frame: MapFrame;
  data: ExplorationData;
  zoneId?: string;
  apartmentId?: string;
  onLabel: (item: MapLabel) => void;
  onApartment: (item: Apartment) => void;
  onNavigationStart?: () => void;
  /** 인증 실패·설정 누락의 `다시 시도`. */
  onReload?: () => void;
  live?: boolean;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
  statusContent?: ReactNode;
  /**
   * Live only: the zones query for the current range answered or failed. While
   * false right after crossing into the zone level, the 구 labels stay instead of
   * an empty map. Undefined (fixtures) never holds.
   */
  zonesSettled?: boolean;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLDivElement | null>(null);
  const camera = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const status = useSyncExternalStore(adapter.subscribe, adapter.getStatus);
  const naver = adapter.kind === 'naver';
  const basis = useMapBasis();
  const [size, setSize] = useState({ width: 1000, height: 800 });
  const [measured, setMeasured] = useState(false);
  const [hover, setHoverId] = useState<string>();
  // 마우스 카드는 body에 fixed로 그리므로(디자인 3-4) 카드를 띄울 때 지도 원점을 잡아 둔다.
  const [origin, setOrigin] = useState({ left: 0, top: 0 });
  const setHover = (id: string | undefined) => {
    if (id && root.current) {
      const { left, top } = root.current.getBoundingClientRect();
      setOrigin({ left, top });
    }
    setHoverId(id);
  };
  const hoverCurrent = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clearHover = () => {
    clearTimeout(timer.current);
    hoverCurrent.current = undefined;
    setHoverId(undefined);
  };
  const enter = (id: string, pointerType: string) => {
    if (pointerType !== 'mouse' || currentLayout() === 'mobile') return;
    clearTimeout(timer.current);
    if (hoverCurrent.current) {
      hoverCurrent.current = id;
      setHover(id);
    } else
      timer.current = setTimeout(() => {
        hoverCurrent.current = id;
        setHover(id);
      }, 100);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      hoverCurrent.current = undefined;
      setHover(undefined);
    }, 120);
  };
  useEffect(() => {
    const off = adapter.subscribe(clearHover);
    return () => {
      off();
      clearTimeout(timer.current);
    };
  }, [adapter]);
  useLayoutEffect(() => {
    // 같은 node로 다시 불러도 adapter가 무시한다(StrictMode 재실행 포함). 정리는 페이지가 destroy로 한다.
    if (canvas.current) adapter.mount(canvas.current);
  }, [adapter]);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      const bounds = node.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const next = { width: bounds.width, height: bounds.height };
      setSize(next);
      setMeasured(true);
      adapter.setViewport(next, frame);
    };
    measure();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : undefined;
    observer?.observe(node);
    return () => observer?.disconnect();
  }, [adapter, frame]);
  const input = useMapInput(
    adapter,
    root,
    () => {
      clearHover();
      onNavigationStart?.();
    },
    naver ? 'observe' : 'drive',
  );
  const ready = status === 'ready';
  const zoneLevel = camera.zoom >= ZONE_LEVEL;
  // 구→권역 첫 진입 (사용자 결정 B): 권역 응답이 오거나 실패하거나 HOLD_MS가 지나면 권역으로
  // 바꾼다. 권역 단계 안의 이동(새 범위 응답 대기)은 직전 권역 결과를 유지하므로 다시 붙잡지 않는다.
  const [zoneLabelsReady, setZoneLabelsReady] = useState(true);
  if (zonesSettled !== undefined) {
    const next = !zoneLevel ? false : zonesSettled ? true : zoneLabelsReady;
    if (next !== zoneLabelsReady) setZoneLabelsReady(next);
  }
  const holding = zoneLevel && !zoneLabelsReady && !zoneId;
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => setZoneLabelsReady(true), HOLD_MS);
    return () => clearTimeout(timer);
  }, [holding]);
  useEffect(() => {
    if (!ready || !measured || !onViewportChange) return;
    const timer = setTimeout(() => {
      const points = [
        { x: 0, y: 0 },
        { x: size.width, y: 0 },
        { x: 0, y: size.height },
        { x: size.width, y: size.height },
      ].map(adapter.unproject);
      if (
        !points.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      )
        return;
      const sw = {
        lat: Math.max(-90, Math.min(...points.map((p) => p.lat))),
        lng: Math.max(-180, Math.min(...points.map((p) => p.lng))),
      };
      const ne = {
        lat: Math.min(90, Math.max(...points.map((p) => p.lat))),
        lng: Math.min(180, Math.max(...points.map((p) => p.lng))),
      };
      if (sw.lat < ne.lat && sw.lng < ne.lng)
        onViewportChange({ sw, ne }, camera.zoom);
    }, 200);
    return () => clearTimeout(timer);
  }, [adapter, camera, measured, onViewportChange, ready, size]);
  // NAVER: overlay를 SDK 입력 요소 안에 portal로 그려 라벨·핀에서 시작한 드래그·휠이 SDK로
  // 전달되게 한다(Step 4b smoke). 좌표 기준은 같은 원점의 container pixel이다.
  const host = ready ? adapter.getOverlayHost?.() : undefined;
  const place = (node: ReactNode) => (host ? createPortal(node, host) : node);
  const layers = layoutOverlays(
    visibleLabels(data, camera.zoom, zoneId, holding),
    visibleApartments(data, camera.zoom, apartmentId),
    adapter.project,
    size,
    zoneId,
    apartmentId,
  );
  const selectedZone = data.zones.find((x) => x.id === zoneId);
  const zone = selectedZone && viewForBasis(selectedZone, basis);
  const card = ready
    ? layers.labels.find((x) => x.item.id === hover)
    : undefined;
  // Figma Map/Hover Card: 240×164, 8 above the label roof (label height 53),
  // tail pointing at the label center. Flips below when the top is too tight.
  const views = card?.item.views;
  const cardWidth = Math.min(views ? 240 : 250, size.width - 16);
  const cardHeight = views ? 164 : 80;
  const cardGap = views ? 8 : 0;
  const cardLeft = card
    ? Math.max(
        8,
        Math.min(size.width - cardWidth - 8, card.point.x - cardWidth / 2),
      )
    : 8;
  const cardAbove = card ? card.point.y - 53 - cardGap - cardHeight >= 8 : true;
  const cardTop = card
    ? Math.max(
        8,
        Math.min(
          size.height - cardHeight,
          cardAbove
            ? card.point.y - 53 - cardGap - cardHeight
            : card.point.y + 12 + cardGap,
        ),
      )
    : 8;
  const tailLeft = card
    ? Math.max(16, Math.min(cardWidth - 16, card.point.x - cardLeft))
    : 0;
  const hoverCard =
    card &&
    (card.item.views ? (
      <div
        role="tooltip"
        className="exploration-hover-card"
        data-basis-card
        data-placement={cardAbove ? 'above' : 'below'}
        style={
          {
            left: origin.left + cardLeft,
            top: origin.top + cardTop,
            width: cardWidth,
            '--hover-tail-left': `${tailLeft}px`,
          } as CSSProperties
        }
      >
        <div className="exploration-hover-head">
          <strong>{card.item.name}</strong>
          {card.item.kind === 'zone' && card.item.district && (
            <span>{card.item.district}</span>
          )}
        </div>
        <div className="exploration-hover-rows">
          {MAP_BASES.map((rowBasis) => {
            const view = card.item.views![rowBasis];
            return (
              <div
                key={rowBasis}
                className="exploration-hover-row"
                data-basis={rowBasis}
                data-active={rowBasis === basis}
              >
                <span className="exploration-hover-icon" aria-hidden="true" />
                <span className="exploration-hover-text">
                  <span>{basisLabel[rowBasis]}</span>
                  <small>{view.summary}</small>
                </span>
                <GradeChip
                  size="default"
                  grade={view.grade}
                  value={view.value}
                  aria-label={gradeLabel(card.item, rowBasis, live)}
                />
              </div>
            );
          })}
        </div>
      </div>
    ) : (
      <div
        role="tooltip"
        className="exploration-hover-card"
        style={{
          left: origin.left + cardLeft,
          top: origin.top + cardTop,
          width: cardWidth,
        }}
      >
        <div>
          <strong>{card.item.name}</strong>
          <span>{card.item.district}</span>
        </div>
        <div>
          <GradeChip
            grade={card.item.grade}
            value={card.item.value}
            aria-label={gradeLabel(card.item, basis, live)}
          />
          <span>{card.item.detail}</span>
        </div>
      </div>
    ));
  return (
    <div
      ref={root}
      className="exploration-map"
      role="region"
      aria-label={live ? '지도' : '검토용 지도'}
      tabIndex={0}
      data-zoom={camera.zoom}
      data-center-lat={camera.center.lat}
      data-center-lng={camera.center.lng}
      data-frame={JSON.stringify(frame)}
      data-provider={adapter.kind}
      {...input.handlers}
    >
      <div ref={canvas} className="exploration-map-canvas" />
      {/* 디자인 5-1: 실제 지도(서비스 데이터 + NAVER)에는 안내 상자가 없다. 지도나 데이터가
          검토용일 때만 그 사실을 알린다 (요구사항: 검토용 표시). */}
      {live && naver ? (
        <h1 className="sr-only">급지도</h1>
      ) : (
        <div
          className="exploration-fixture-notice"
          style={{
            left: Math.max(12, frame.x + 12),
            maxWidth: Math.max(80, frame.width - 24),
          }}
        >
          <h1>급지도</h1>
          <p>
            <span className="exploration-notice-desktop">
              {live
                ? `${basisLabel[basis]} · 서비스 데이터 · 지도 바탕은 검토용`
                : naver
                  ? '검토용 데이터 · 실제 위치·시세 미검증'
                  : '검토용 지도·데이터 · NAVER 지도·실제 시세 미연결'}
            </span>
            <span className="exploration-notice-mobile">
              {live
                ? '서비스 데이터 · 검토용 지도 바탕'
                : naver
                  ? '검토용 데이터'
                  : '검토용 · 지도·시세 미연결'}
            </span>
          </p>
          <span>줌 {camera.zoom.toFixed(2)}</span>
        </div>
      )}
      {statusContent && (
        <div
          className="exploration-data-state"
          style={{ left: frame.x + 12, top: frame.y + 72 }}
        >
          {statusContent}
        </div>
      )}
      <MapStatusView
        status={status}
        onRetry={() => adapter.retry()}
        onReload={onReload}
      />
      {ready &&
        place(
          <div className="exploration-overlay">
            {zone &&
              (zone.geometry || zone.polygon?.length) &&
              polygonOpacity(camera.zoom) > 0 && (
                <svg
                  className="exploration-area"
                  width={size.width}
                  height={size.height}
                  aria-hidden="true"
                >
                  <path
                    key={zone.id}
                    data-selected-polygon={zone.id}
                    fillRule="evenodd"
                    d={(zone.geometry
                      ? (zone.geometry.type === 'Polygon'
                          ? [zone.geometry.coordinates]
                          : zone.geometry.coordinates
                        ).flatMap((rings) =>
                          rings.map((ring) =>
                            ring.map(([lng, lat]) => ({ lat, lng })),
                          ),
                        )
                      : [zone.polygon!]
                    )
                      .map(
                        (ring) =>
                          ring
                            .map((p, index) => {
                              const point = adapter.project(p);
                              return `${index ? 'L' : 'M'}${point.x},${point.y}`;
                            })
                            .join(' ') + ' Z',
                      )
                      .join(' ')}
                    style={{
                      fill: zone.grade
                        ? `var(--map-grade-${zone.grade})`
                        : 'var(--text-tertiary)',
                      stroke: zone.grade
                        ? `var(--map-grade-${zone.grade})`
                        : 'var(--text-tertiary)',
                      fillOpacity: polygonOpacity(camera.zoom),
                    }}
                    strokeWidth={2.5}
                  />
                </svg>
              )}
            {layers.labels.map(
              ({ item: source, point, showLabel, name, width }) => {
                const item = viewForBasis(source, basis);
                const chipLabel = gradeLabel(source, basis, live);
                return (
                  <MapTarget
                    key={item.id}
                    className="exploration-label"
                    data-selected={item.id === zoneId}
                    data-dot={!showLabel}
                    aria-label={`${item.kind === 'zone' ? '권역' : '구'} ${item.name}`}
                    aria-pressed={item.id === zoneId}
                    style={
                      {
                        left: point.x,
                        top: point.y,
                        width: showLabel ? width : undefined,
                        '--marker-color': item.grade
                          ? `var(--map-grade-${item.grade})`
                          : 'var(--text-tertiary)',
                      } as CSSProperties
                    }
                    canActivate={input.canActivate}
                    capture={!naver}
                    onActivate={() => {
                      clearHover();
                      onLabel(source);
                    }}
                    onPointerEnter={(event) =>
                      enter(item.id, event.pointerType)
                    }
                    onPointerLeave={leave}
                  >
                    {showLabel && (
                      <>
                        <span className="exploration-label-house">
                          <svg
                            className="exploration-house-asset"
                            width={width}
                            height={LABEL_HOUSE_HEIGHT}
                            viewBox={`0 0 ${width} ${LABEL_HOUSE_HEIGHT}`}
                            overflow="visible"
                            aria-hidden="true"
                          >
                            <path d={labelHousePath(width)} />
                          </svg>
                          <span className="exploration-label-body">
                            <LabelGradeChip
                              basis={basis}
                              grade={item.grade}
                              value={item.value}
                              icon={source.views ? basis : undefined}
                              aria-label={chipLabel}
                            />
                            <span>{name}</span>
                          </span>
                        </span>
                        <span className="exploration-label-stem" />
                      </>
                    )}
                    <span className="exploration-dot">
                      {item.grade ? (
                        <img src={`/assets/map/dot-${item.grade}.svg`} alt="" />
                      ) : (
                        <i className="exploration-neutral-dot" />
                      )}
                    </span>
                  </MapTarget>
                );
              },
            )}
            {layers.pins.map(({ item, point, showName, namePlacement }) => (
              <MapTarget
                key={item.id}
                className="exploration-pin"
                aria-label={`지도 단지 ${item.name}`}
                aria-pressed={item.id === apartmentId}
                data-selected={item.id === apartmentId}
                style={{ left: point.x, top: point.y }}
                canActivate={input.canActivate}
                capture={!naver}
                onActivate={() => {
                  clearHover();
                  onApartment(item);
                }}
              >
                <span
                  className="exploration-pin-name"
                  data-show={showName}
                  data-placement={namePlacement}
                >
                  {item.name}
                </span>
                <span className="exploration-pin-body">
                  <span className="exploration-apartment-icon">
                    <img src="/assets/map/apartment-white.svg" alt="" />
                  </span>
                </span>
                <span className="exploration-pin-tail">
                  <img src="/assets/map/pin-tail.svg" alt="" />
                </span>
              </MapTarget>
            ))}
          </div>,
        )}
      {/* 디자인 3-4: 마우스 카드는 지도 고지·NAVER 로고·지도 위 컨트롤보다 항상 위에 그린다.
          지도 영역(isolation)과 SDK 층 밖, body에 fixed로 둔다. */}
      {hoverCard && createPortal(hoverCard, document.body)}
    </div>
  );
}

/** Accessible chip name; a collecting vote grade is read as `모으는 중`. */
function gradeLabel(item: MapLabel, basis: MapBasis, live: boolean) {
  if (!live) return `검토용 급지 ${item.value}`;
  const view = item.views?.[basis];
  return `${basisLabel[basis]} ${view?.collecting ? '모으는 중' : (view?.value ?? item.value)}`;
}
