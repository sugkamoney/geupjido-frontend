import type { HistoryCandidate, HistoryItem } from '../api/contracts';
import { recordDay } from './records';
import type { MapZone } from './zone-map';

function Candidate({
  candidate,
  picked,
  sameZone,
}: {
  candidate: HistoryCandidate;
  picked: boolean;
  sameZone: boolean;
}) {
  return (
    <span className="wcs-candidate" data-picked={picked}>
      <span className="wcs-name">
        {picked && (
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.33333 8.4L6.66667 11.6L12.6667 4.93333" />
          </svg>
        )}
        <b>{candidate.name}</b>
        {picked && <span className="sr-only">, 고른 단지</span>}
      </span>
      <small>{`${candidate.zoneName}, ${sameZone ? '같은 권역' : candidate.cityName}`}</small>
    </span>
  );
}
/** One page of rounds. A round opens the zone that was picked in it. */
export function RecordList({
  items,
  zoneId,
  onOpen,
}: {
  items: HistoryItem[];
  /** The zone whose records these are. */
  zoneId?: string;
  onOpen: (zone: MapZone) => void;
}) {
  const now = new Date();
  return (
    <ol className="wcs-records">
      {items.map((item) => {
        const { left, right, selectedComplexId, selectedAt } = item;
        const picked = left.complexId === selectedComplexId ? left : right;
        const sameZone = item.matchType === 'WITHIN_ZONE';
        const opens = !sameZone && picked.zoneId !== zoneId;
        const content = (
          <>
            <Candidate
              candidate={left}
              picked={picked === left}
              sameZone={sameZone}
            />
            <span className="wcs-versus">VS</span>
            <Candidate
              candidate={right}
              picked={picked === right}
              sameZone={sameZone}
            />
            <span className="wcs-day">
              {recordDay(selectedAt, now)}
              {opens && (
                <>
                  <span className="sr-only">
                    {`, ${picked.zoneName} 기록 보기`}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    aria-hidden="true"
                  >
                    <path d="M5.25 3.15L9.1 7L5.25 10.85" />
                  </svg>
                </>
              )}
            </span>
          </>
        );
        return (
          <li key={`${selectedAt}:${left.complexId}:${right.complexId}`}>
            {opens ? (
              <button
                type="button"
                className="wcs-record"
                onClick={() =>
                  onOpen({ id: picked.zoneId, name: picked.zoneName })
                }
              >
                {content}
              </button>
            ) : (
              <div className="wcs-record">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
