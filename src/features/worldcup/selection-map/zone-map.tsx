import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import type { SelectionBand, ZoneSelection } from '../api/contracts';
import { nearestZone, type ZoneOutlines } from './outlines';

export type MapZone = { id: string; name: string };
/** The box of the map in 0.1px, the unit of the outline file. */
const WIDTH = 4840;
const HEIGHT = 3400;
/** How far a click may miss a compared zone: half of them are under 10px. */
const REACH_PX = 12;
const LEGEND: [mark: SelectionBand | 'OPEN', label: string][] = [
  ['NO_COMPARISON', '비교 없음'],
  ['LOW_SAMPLE', '1~4판'],
  ['OPEN', '지금 보는 권역'],
  ['BELOW_30', '30% 미만'],
  ['FROM_30_TO_BELOW_70', '30% 이상'],
  ['AT_LEAST_70', '70% 이상'],
];
const STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};
const counts = (zone: ZoneSelection) =>
  `비교 ${zone.comparisonCount}판 중 ${zone.selectionCount}판 선택`;

/** Every zone in the colour of its band, and the one whose records are open. */
export function ZoneMap({
  outlines,
  selections,
  selected,
  onSelect,
}: {
  outlines: ZoneOutlines;
  selections: ZoneSelection[];
  /** The open zone. It keeps its bubble when it has no outline. */
  selected?: MapZone;
  onSelect: (zone: MapZone) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  /** Where the arrow keys are, until another zone opens. */
  const [current, setCurrent] = useState<{ id: string; open?: string }>();
  const [hover, setHover] = useState<{ title: string; hit: boolean }>();
  const byId = useMemo(
    () => new Map(selections.map((zone) => [zone.zoneId, zone])),
    [selections],
  );
  /** The zones that open, in the order of the server. */
  const compared = useMemo(
    () =>
      selections
        .filter((zone) => zone.comparisonCount && outlines.zones[zone.zoneId])
        .map((zone) => zone.zoneId),
    [selections, outlines],
  );
  const stop = [
    current?.open === selected?.id ? current?.id : undefined,
    selected?.id,
    compared[0],
  ].find((id) => id !== undefined && compared.includes(id));
  const left = (outlines.width - WIDTH) / 2;
  const top = (outlines.height - HEIGHT) / 2;
  const hitAt = (event: MouseEvent) => {
    // A click has whole pixels, too coarse to look for zones of 4px again.
    const under = (event.target as SVGElement).dataset.zone;
    if (under !== undefined && compared.includes(under)) return under;
    const box = svg.current!.getBoundingClientRect();
    const scale = box.width / WIDTH;
    return nearestZone(
      outlines,
      compared,
      [
        (event.clientX - box.left) / scale + left,
        (event.clientY - box.top) / scale + top,
      ],
      REACH_PX / scale,
    );
  };
  const focus = (id: string) => {
    setCurrent({ id, open: selected?.id });
    svg.current
      ?.querySelector<SVGElement>(`[data-zone="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true });
  };
  const open = (id: string) => {
    focus(id);
    onSelect({ id, name: outlines.zones[id]!.name });
  };
  const point = (event: MouseEvent) => {
    const id =
      hitAt(event) ?? (event.target as SVGElement).dataset.zone ?? undefined;
    const zone = id === undefined ? undefined : byId.get(id);
    const title =
      id &&
      `${outlines.zones[id]!.name}, ${zone?.comparisonCount ? counts(zone) : '비교 없음'}`;
    if (title !== hover?.title)
      setHover(title ? { title, hit: !!zone?.comparisonCount } : undefined);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const from = (event.target as SVGElement).dataset.zone;
    if (from === undefined) return;
    const step = STEP[event.key];
    if (step) {
      event.preventDefault();
      const { length } = compared;
      focus(compared[(compared.indexOf(from) + step + length) % length]!);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) open(from);
    }
  };
  const paths = useMemo(
    () =>
      Object.entries(outlines.zones).map(([id, { name, d }]) => {
        const zone = byId.get(id);
        const opens = !!zone?.comparisonCount;
        return (
          <path
            key={id}
            d={d}
            data-zone={id}
            data-band={zone?.band ?? 'NO_COMPARISON'}
            {...(opens && {
              role: 'button',
              tabIndex: id === stop ? 0 : -1,
              'aria-label': `${name}, ${counts(zone)}`,
              'aria-current': id === selected?.id || undefined,
            })}
          />
        );
      }),
    [outlines, byId, stop, selected?.id],
  );
  const zone = selected && byId.get(selected.id);
  const outline = selected && outlines.zones[selected.id];
  return (
    <>
      <p className="wcs-sub">
        {selections.some((item) => item.comparisonCount)
          ? '지금까지 고른 비율이에요. 날짜와 상관없이 다른 권역끼리 비교한 판만 모아요.'
          : '다른 권역 단지끼리 붙었을 때 한 곳을 고르면 색이 채워져요.'}
      </p>
      <div className="wcs-map" title={hover?.title} data-hit={!!hover?.hit}>
        <svg
          ref={svg}
          viewBox={`${left} ${top} ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-label="권역마다 지금까지 고른 비율을 칠한 지도"
          onClick={(event) => {
            const id = hitAt(event);
            if (id !== undefined) open(id);
          }}
          onPointerMove={point}
          onPointerLeave={() => setHover(undefined)}
          onKeyDown={onKeyDown}
        >
          {paths}
          {stop !== undefined && (
            <path className="wcs-focus" d={outlines.zones[stop]!.d} />
          )}
          {outline && <path className="wcs-selected" d={outline.d} />}
        </svg>
      </div>
      {selected && !!zone?.comparisonCount && (
        <p className="wcs-bubble">
          <strong>{selected.name}</strong>
          <span>{counts(zone)}</span>
          <strong>{Math.round(zone.selectionRatePercent!)}%</strong>
        </p>
      )}
      <ul className="wcs-legend" aria-label="지도 색">
        {LEGEND.map(([mark, label]) => (
          <li key={mark}>
            <i data-band={mark} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </>
  );
}
