import { useRef, useState } from 'react';
import { isNarrowDesktop } from '../../components/app-shell/use-shell-layout';
import { MapBasisSwitch, MapBasisToast } from '../map-basis/basis-switch';
import type { MapBasis } from '../map-basis/model';
import { statusChip } from './map-status-placement';
import {
  basisSwitchWidth,
  gap,
  placeBasisSwitch,
  placeNarrowBasisSwitch,
} from './map-basis-placement';
import { useShellObstacles } from './use-shell-obstacles';

const panelSelector = [
  '.shell-navigation',
  '.shell-left-panel',
  '.shell-panel-handle',
  '.shell-detail',
];
const searchSelector = '.shell-search-input-row';
const obstacleSelector = [
  searchSelector,
  '.shell-search-results',
  '.shell-map-controls',
  '.exploration-data-state',
  '.exploration-map-status',
];
const cardSelector = '.map-status-summary';
const chipSelector = `.map-status[data-chip] ${cardSelector}`;
const voteSelector = '.map-vote-button';
// The switch itself is observed so a late font swap re-centers it. Only the
// chip's width is read, never its place: the status slot avoids this switch.
// The vote button's place limits the toast, which the status slot ignores.
const selector = [
  ...panelSelector,
  ...obstacleSelector,
  // Observed as a card too: crossing 1920 turns the same node into the chip.
  cardSelector,
  voteSelector,
  '.map-basis-switch',
];

/** Desktop map overlay: basis switch with its toast below. */
export function MapBasisSlot({
  basis,
  onChange,
}: {
  basis: MapBasis;
  onChange: (basis: MapBasis) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState(false);
  const [revision, setRevision] = useState(0);
  useShellObstacles(ref, selector.join(', '), (map, nodes) => {
    const slot = ref.current;
    const control = slot?.querySelector('.map-basis-switch');
    if (!slot || !control) return;
    const { width, height } = control.getBoundingClientRect();
    const boxes = (list: string[]) =>
      nodes
        .filter((node) => node.matches(list.join(', ')))
        .map((node) => node.getBoundingClientRect());
    const [chip] = boxes([chipSelector]);
    const [vote] = boxes([voteSelector]);
    const narrow = isNarrowDesktop();
    // The search leaves room for both as drawn: their text is a few px wider
    // on some systems, and an error text widens the chip. It must shrink
    // before it is measured, or the switch would not fit and drop below.
    const shell = slot.closest<HTMLElement>('.app-shell');
    const reserve = (name: string, design: number, drawn = 0) =>
      shell?.style.setProperty(name, `${Math.max(design, Math.ceil(drawn))}px`);
    if (narrow) {
      reserve('--shell-chip', statusChip.width, chip?.width);
      reserve('--shell-basis', basisSwitchWidth, width);
    }
    const [search] = boxes([searchSelector]);
    const next =
      search && narrow
        ? placeNarrowBasisSwitch(
            map,
            { width, height },
            search,
            boxes(obstacleSelector.filter((name) => name !== searchSelector)),
            chip?.width,
          )
        : placeBasisSwitch(
            map,
            { width, height },
            boxes(panelSelector),
            boxes(obstacleSelector),
          );
    setPlaced(!!next);
    if (!next) return;
    slot.style.left = `${next.left}px`;
    slot.style.top = `${next.top}px`;
    slot.toggleAttribute(
      'data-below-search',
      narrow && !!search && map.top + next.top > search.top,
    );
    // The toast stays between the search's left edge and the vote button.
    const center = map.left + next.left + width / 2;
    const limit = (name: string, x?: number) => {
      if (narrow && x !== undefined)
        slot.style.setProperty(name, `${x - center}px`);
      else slot.style.removeProperty(name);
    };
    limit('--basis-toast-start', search?.left);
    limit('--basis-toast-end', vote && vote.left - gap);
  });
  return (
    <div
      ref={ref}
      className="exploration-basis-slot"
      data-placed={placed}
      inert={!placed}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      // Escape still reaches the status popover's document listener.
      onKeyDown={(event) => {
        if (event.key !== 'Escape') event.stopPropagation();
      }}
    >
      <MapBasisSwitch
        basis={basis}
        onChange={(next) => {
          setRevision((value) => value + 1);
          onChange(next);
        }}
      />
      <MapBasisToast basis={basis} revision={revision} />
    </div>
  );
}
