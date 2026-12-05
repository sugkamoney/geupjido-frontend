import { useRef } from 'react';
import { GradeChip } from '../../components/ui';
import type { HighlightPart, SearchGroup, SearchResult } from './model';
import { useMapBasis } from '../map-basis/context';
import { basisLabel, viewForBasis } from '../map-basis/model';
const labels = { zone: '권역', gu: '구', apartment: '단지' };
// A touch selection closes the results before the browser sends the tap's
// click, which then hits the map underneath (e.g. a zone label) and replaces
// the selection. Swallow that one click near the tap for a short window; a new
// pointerdown means a new interaction, so its click is left alone.
const ghostClickWindowMs = 700;
const ghostClickSlop = 24;
function swallowGhostClick(x: number, y: number) {
  const done = () => {
    window.clearTimeout(timer);
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerdown', done, true);
  };
  const swallow = (event: MouseEvent) => {
    if (Math.hypot(event.clientX - x, event.clientY - y) > ghostClickSlop)
      return;
    event.preventDefault();
    event.stopPropagation();
    done();
  };
  const timer = window.setTimeout(done, ghostClickWindowMs);
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointerdown', done, true);
}
export function Highlight({ parts }: { parts: HighlightPart[] }) {
  return parts.map((part, i) =>
    part.match ? <strong key={i}>{part.text}</strong> : part.text,
  );
}
function ResultRow({
  result,
  id,
  active,
  onSelect,
}: {
  result: SearchResult;
  id: string;
  active: boolean;
  onSelect: () => void;
}) {
  const pointer = useRef<
    { id: number; x: number; y: number; moved: boolean } | undefined
  >(undefined);
  const suppressClick = useRef(false);
  const basis = useMapBasis();
  const item =
    result.target.kind === 'apartment'
      ? undefined
      : viewForBasis(result.target.item, basis);
  const collecting =
    result.target.kind !== 'apartment' &&
    !!result.target.item.views?.[basis].collecting;
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      tabIndex={-1}
      className="search-result"
      aria-label={`${result.name} ${result.context}`}
      title={`${result.name} ${result.context}`}
      onPointerDown={(event) => {
        // Prevent compatibility mouse focus from falling through after touch selection.
        // Native vertical panning remains governed by touch-action: pan-y.
        event.preventDefault();
        if (event.pointerType === 'mouse') {
          suppressClick.current = false;
          return;
        }
        suppressClick.current = true;
        pointer.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          moved: false,
        };
      }}
      onPointerMove={(event) => {
        const p = pointer.current;
        if (
          p &&
          p.id === event.pointerId &&
          Math.hypot(event.clientX - p.x, event.clientY - p.y) > 8
        )
          p.moved = true;
      }}
      onPointerCancel={() => {
        pointer.current = undefined;
      }}
      onPointerUp={(event) => {
        const p = pointer.current;
        pointer.current = undefined;
        if (
          p &&
          p.id === event.pointerId &&
          !p.moved &&
          Math.hypot(event.clientX - p.x, event.clientY - p.y) <= 8
        ) {
          swallowGhostClick(event.clientX, event.clientY);
          onSelect();
        }
      }}
      onClick={(event) => {
        if (event.detail === 0 || !suppressClick.current) onSelect();
      }}
    >
      {!item ? (
        <span className="search-apartment-icon">
          <img src="/assets/icons/search-apartment.svg" alt="" />
        </span>
      ) : (
        <GradeChip
          grade={item.grade}
          value={item.value}
          aria-label={`${item.live ? basisLabel[basis] : '검토용 예시 급지'} ${collecting ? '모으는 중' : item.value}`}
        />
      )}
      <span className="search-result-name">
        <Highlight parts={result.nameParts} />
      </span>
      <span className="search-result-context">
        <Highlight parts={result.contextParts} />
      </span>
    </div>
  );
}
export function SearchResults({
  groups,
  listId,
  activeId,
  onSelect,
}: {
  groups: SearchGroup[];
  listId: string;
  activeId: string | undefined;
  onSelect: (result: SearchResult) => void;
}) {
  return (
    <div
      role="listbox"
      id={listId}
      aria-label="검색 결과"
      className="search-listbox"
    >
      {groups.map((group) => (
        <div
          key={group.kind}
          role="group"
          aria-labelledby={`${listId}-${group.kind}-title`}
        >
          <div
            id={`${listId}-${group.kind}-title`}
            className="search-group-title"
          >
            {labels[group.kind]}
          </div>
          {group.results.map((result) => {
            const id = `${listId}-${group.kind}-${encodeURIComponent(result.id)}`;
            return (
              <ResultRow
                key={result.id}
                result={result}
                id={id}
                active={id === activeId}
                onSelect={() => onSelect(result)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
