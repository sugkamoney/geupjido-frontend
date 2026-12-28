import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import {
  currentLayout,
  hasStatusChip,
  useStatusChip,
} from '../../components/app-shell/layout';
import type { MapStatus } from '../map-status/validation';
import {
  placeMapStatus,
  placeMapStatusChip,
  voteBubbleBlocked,
} from './map-status-placement';
import { useMapStatus } from './use-map-status';
import { useShellObstacles } from './use-shell-obstacles';
import type { MapBasis } from '../map-basis/model';

export type MapStatusCardProps = {
  basis: MapBasis;
  data?: MapStatus;
  phase: 'loading' | 'ready' | 'error' | 'refreshing' | 'refresh-error';
  onRetry: () => void;
  /** Tablet and narrow desktop: collapse to the one-line Map/Status Chip. */
  chip?: boolean;
  /** A phone: the chip opens its details in a sheet. */
  sheet?: boolean;
  /** Opens the worldcup from the Map/Vote Button below the card. */
  onVote?: (origin: HTMLElement) => void;
};

const obstacleSelector = [
  '.shell-navigation',
  '.shell-left-panel',
  '.shell-panel-handle',
  '.shell-detail',
  '.shell-search-input-row',
  '.shell-search-results',
  '.shell-map-controls',
  '.exploration-data-state',
  '.exploration-map-status',
  '.exploration-fixture-notice',
  '.exploration-basis-slot',
].join(', ');

export function MapStatusSlot({
  basis = 'initial',
  renderer: Renderer,
  onVote,
}: {
  /** Display basis only; the status query is shared by both bases. */
  basis?: MapBasis;
  renderer: ComponentType<MapStatusCardProps>;
  onVote?: (origin: HTMLElement) => void;
}) {
  const status = useMapStatus();
  const chip = useStatusChip();
  const ref = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [hasPlacement, setHasPlacement] = useState(false);

  const placement = useRef<ReturnType<typeof placeMapStatus>>(undefined);
  const room = useRef<{ map: DOMRect; obstacles: DOMRect[] }>(undefined);
  const updateBubble = () => {
    const slot = ref.current;
    const bubble = slot?.querySelector('.map-vote-bubble');
    if (!slot || !bubble || !room.current) return;
    slot.toggleAttribute(
      'data-vote-bubble-hidden',
      // A scrolling slot clips the bubble that reaches past its left edge.
      slot.hasAttribute('data-scrollable') ||
        voteBubbleBlocked(
          bubble.getBoundingClientRect(),
          room.current.map,
          room.current.obstacles,
        ),
    );
  };
  const updateScrolling = () => {
    const slot = ref.current;
    const content = contentRef.current;
    const current = placement.current;
    if (!slot || !content || !current) return;
    const { width, height } = content.getBoundingClientRect();
    // The slot's scroll metrics include padding and depend on overflow mode.
    slot.toggleAttribute(
      'data-scrollable',
      width > current.width ||
        height > current.height ||
        content.scrollWidth > Math.round(current.width) ||
        content.scrollHeight > Math.round(current.height),
    );
  };
  useShellObstacles(ref, obstacleSelector, (bounds, obstacles) => {
    const slot = ref.current;
    if (!slot) return;
    const tablet = currentLayout() === 'tablet';
    const boxes = obstacles
      // An unplaced basis switch is visibility:hidden but keeps a stale box.
      // The results of a tablet's search open over the second row.
      .filter(
        (node) =>
          !node.matches("[data-placed='false']") &&
          !(tablet && node.matches('.shell-search-results')),
      )
      .map((node) => node.getBoundingClientRect());
    const search = obstacles.find((node) =>
      node.matches('.shell-search-input-row'),
    );
    const next = hasStatusChip()
      ? placeMapStatusChip(
          bounds,
          boxes,
          tablet ? search?.getBoundingClientRect() : undefined,
        )
      : placeMapStatus(bounds, boxes);
    room.current = { map: bounds, obstacles: boxes };
    placement.current = next;
    setHasPlacement(!!next);
    if (!next) return;
    slot.style.right = `${bounds.right - next.right}px`;
    slot.style.top = `${next.top - bounds.top}px`;
    slot.style.setProperty('--map-status-available-width', `${next.width}px`);
    slot.style.setProperty('--map-status-available-height', `${next.height}px`);
    slot.style.maxHeight = `${next.height}px`;
    updateScrolling();
    updateBubble();
  });
  // The card (and its bubble) renders only after the first placement. Check
  // after paint and only then: measuring on every render forces a layout
  // mid-commit and can clamp other panels' scroll positions.
  const onPlaced = useEffectEvent(updateBubble);
  useEffect(() => {
    if (hasPlacement) onPlaced();
  }, [hasPlacement]);
  const onContentResize = useEffectEvent(() => {
    updateScrolling();
    updateBubble();
  });
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content || !window.ResizeObserver) return;
    const contentSize = new ResizeObserver(() => onContentResize());
    contentSize.observe(content);
    return () => contentSize.disconnect();
  }, []);

  return (
    <div
      className="exploration-status-card-slot"
      ref={ref}
      hidden={!hasPlacement}
      inert={!hasPlacement}
    >
      <div ref={contentRef}>
        {hasPlacement && (
          <Renderer basis={basis} chip={chip} {...status} onVote={onVote} />
        )}
      </div>
    </div>
  );
}
