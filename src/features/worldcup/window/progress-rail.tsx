import type { ComponentProps } from 'react';
import { outsideOfDay, railGoal, type Cell } from '../flow';
import { Track } from '../track';
import type { TrackResults } from '../use-track-results';
import { Chevron } from './window-button';

function Check() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.6 L10 17.4 L19 7.4" />
    </svg>
  );
}
/** The ten rounds of a set. */
export function SetCells({
  cells,
  picked,
  wave = false,
}: {
  /** Empty while the game is unknown. */
  cells: Cell[];
  /** The cell filled by the pick that is still on screen. */
  picked?: number;
  wave?: boolean;
}) {
  return (
    <div className="wcw-cells" data-wave={wave} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          data-state={cells[i] ?? 'empty'}
          data-new={i === picked}
          style={{ '--i': i } as React.CSSProperties}
        >
          {cells[i] === 'picked' && <Check />}
          {cells[i] === 'current' && i + 1}
        </span>
      ))}
    </div>
  );
}
/** The left rail: this set of ten and the rounds left to the next result. */
export function ProgressRail({
  cells,
  done,
  zoneName,
  picked,
  wave = false,
}: {
  /** Empty while the game is unknown. */
  cells: Cell[];
  /** Today's general rounds. The goal is hidden without it. */
  done?: number;
  /** Set for a zone comparison, which is outside the daily rounds. */
  zoneName?: string;
  /** The cell filled by the pick that is still on screen. */
  picked?: number;
  wave?: boolean;
}) {
  const recorded = cells.filter(
    (cell) => cell === 'picked' || cell === 'skipped',
  ).length;
  const goal =
    zoneName === undefined && done !== undefined
      ? railGoal(done, picked !== undefined)
      : undefined;
  return (
    <aside className="wcw-rail" aria-label="오늘 진행">
      <strong>아파트 고르기</strong>
      <p>
        {zoneName === undefined
          ? '하루에 60판까지 할 수 있어요.'
          : outsideOfDay(zoneName)}
      </p>
      <div className="wcw-set">
        <SetCells cells={cells} picked={picked} wave={wave} />
        {cells.length > 0 && (
          <span className="wcw-count">{`${recorded} / ${cells.length}`}</span>
        )}
      </div>
      {goal && (
        <div className="wcw-goal">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M11.6 2.6 H5.8 A1.6 1.6 0 0 0 4.2 4.2 V15.8 A1.6 1.6 0 0 0 5.8 17.4 H14.2 A1.6 1.6 0 0 0 15.8 15.8 V6.8 Z M11.6 2.6 V6.8 H15.8 M7.4 10.4 H12.6 M7.4 13.4 H12.6" />
          </svg>
          <span>{goal.label}</span>
          <small>{`${goal.value} / ${goal.total}`}</small>
          <i>
            <b style={{ width: `${(goal.value / goal.total) * 100}%` }} />
          </i>
        </div>
      )}
    </aside>
  );
}
/** In place of the rail on an upright tablet: the day, across the top. */
export function ProgressTop({
  cells,
  done,
  zoneName,
  picked,
  wave,
  results,
}: ComponentProps<typeof ProgressRail> & { results: TrackResults }) {
  return (
    <aside className="wcw-rail" data-top aria-label="오늘 진행">
      <strong>
        아파트 고르기
        {done !== undefined && <small>{`${done} / 60판`}</small>}
      </strong>
      {zoneName === undefined ? (
        <Track done={done} results={results} />
      ) : (
        <>
          <p>{outsideOfDay(zoneName)}</p>
          <SetCells cells={cells} picked={picked} wave={wave} />
        </>
      )}
    </aside>
  );
}
/** Beside the progress, but after the cards for the Tab key. */
export function MapButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="wcw-map-open"
      onClick={(event) => {
        // Not a click that asks for the next match.
        event.stopPropagation();
        onOpen();
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M2.8 5.2 L7.4 3.4 L12.6 5.4 L17.2 3.6 V14.8 L12.6 16.6 L7.4 14.6 L2.8 16.4 Z M7.4 3.4 V14.6 M12.6 5.4 V16.6" />
      </svg>
      내 선택 지도
      <Chevron />
    </button>
  );
}
