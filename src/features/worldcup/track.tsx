import { useState } from 'react';
import { PERSONALITY } from './results/personality';
import { thirtyShape } from './results/thirty-shape';
import type { TrackResults } from './use-track-results';

const HALF = 30;
const DAY = 60;

function House({
  className,
  house,
  pop,
  children,
}: {
  className: string;
  /** `none` is the grey house of a result that is not there. */
  house: string;
  pop?: boolean;
  children: string;
}) {
  return (
    <span className={className} data-house={house} data-pop={pop}>
      <img
        src={`/assets/worldcup/result-${house}.svg`}
        width={40}
        height={47}
        alt=""
      />
      <b>{children}</b>
    </span>
  );
}
/** The day from its first round to both results. */
export function Track({
  done,
  results,
}: {
  /** Today's general rounds. Nothing shows without it. */
  done?: number;
  results: TrackResults;
}) {
  // Only a result that opens in front of the visitor pops up.
  const [start, setStart] = useState(done);
  if (start === undefined && done !== undefined) setStart(done);
  if (done === undefined) return null;
  const shape = results.thirty && thirtyShape(results.thirty, DAY - done);
  const type =
    results.sixty?.representativeType &&
    PERSONALITY[results.sixty.representativeType];
  const say = (stop: number, value?: string) =>
    done < stop
      ? `${stop}판 결과는 ${stop - done}판 뒤에`
      : `${stop}판 결과${value ? ` ${value}` : '가 열렸어요'}`;
  const label =
    done < HALF
      ? `${say(HALF)}, ${say(DAY)} 열려요.`
      : done < DAY
        ? `${say(HALF, shape?.value)}. ${say(DAY)} 열려요.`
        : `${say(HALF, shape?.value)}. ${say(DAY, type?.label)}.`;
  const opened = (stop: number) => (start ?? done) < stop;
  return (
    <div
      className="wct"
      role="img"
      aria-label={`오늘 60판 중 ${done}판을 했어요. ${label}`}
    >
      <House
        className="wct-thirty"
        house={shape?.house ?? 'none'}
        pop={!!shape && opened(HALF)}
      >
        {shape?.value ?? '%'}
      </House>
      {type ? (
        <span className="wct-sixty" data-type data-pop={opened(DAY)}>
          <img src={type.art} width={56} height={48} alt="" />
        </span>
      ) : (
        <House className="wct-sixty" house="none">
          ?
        </House>
      )}
      {[done, done - HALF].map((rounds, half) => (
        <i key={half} className="wct-bar">
          <b
            style={{
              width: `${(Math.min(Math.max(rounds, 0), HALF) / HALF) * 100}%`,
            }}
          />
        </i>
      ))}
      <small>1판</small>
      <small data-on={done >= HALF}>30판 결과</small>
      <small data-on={done >= DAY}>60판 결과</small>
    </div>
  );
}
