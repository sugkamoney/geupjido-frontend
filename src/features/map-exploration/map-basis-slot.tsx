import { useRef, useState } from 'react';
import {
  currentLayout,
  hasStatusChip,
} from '../../components/app-shell/layout';
import { MapBasisSwitch, MapBasisToast } from '../map-basis/basis-switch';
import type { MapBasis } from '../map-basis/model';
import { statusChip } from './map-status-placement';
import {
  basisSwitchWidth,
  gap,
  inset,
  placeBasisSwitch,
  placeBasisSwitchBesideSearch,
} from './map-basis-placement';
import { useShellObstacles } from './use-shell-obstacles';

const panelSelector = [
  '.shell-navigation',
  '.shell-left-panel',
  '.shell-panel-handle',
  '.shell-detail',
];
const searchSelector = '.shell-search-input-row';
const resultsSelector = '.shell-search-results';
const obstacleSelector = [
  searchSelector,
  resultsSelector,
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

/** Tablet and desktop map overlay: basis switch with its toast below. */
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
    const narrow = hasStatusChip();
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
        ? placeBasisSwitchBesideSearch(
            map,
            { width, height },
            search,
            // The results of a tablet's search open over the second row.
            boxes(
              obstacleSelector.filter(
                (name) =>
                  name !== searchSelector &&
                  !(currentLayout() === 'tablet' && name === resultsSelector),
              ),
            ),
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
    // The toast stays between the search's left edge and the vote button. Under
    // the second row there is no room beside the button, so it lies over it.
    const center = map.left + next.left + width / 2;
    const limit = (name: string, x?: number) => {
      if (narrow && x !== undefined)
        slot.style.setProperty(name, `${x - center}px`);
      else slot.style.removeProperty(name);
    };
    limit('--basis-toast-start', search?.left);
    const below = !!search && map.top + next.top > search.top;
    limit(
      '--basis-toast-end',
      below ? map.right - inset : vote && vote.left - gap,
    );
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
