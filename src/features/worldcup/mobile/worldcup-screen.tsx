import { useRef } from 'react';
import type { Zone } from '../../map-exploration/types';
import { outsideOfDay } from '../flow';
import { ShareButton } from '../results/share-button';
import type { WorldcupSource } from '../source';
import { Track } from '../track';
import type { WorldcupPlay } from '../use-live-worldcup';
import { useFromTop, useHeadingFocus } from '../use-heading-focus';
import { useTrackResults } from '../use-track-results';
import { PlayMain, PlayStatus } from '../window/play-view';
import { SetCells } from '../window/progress-rail';
import { usePlayView } from '../window/use-play-view';
import { MobileCard } from './match-cards';

/** The play on a phone. It only draws `play`; the dialog owns it. */
export function WorldcupScreen({
  play,
  source,
  zone,
  onClose,
}: {
  play: WorldcupPlay;
  source: WorldcupSource;
  /** Set for a zone comparison. */
  zone?: Zone;
  /** Leaves for the map. Another tab of the shell does so as well. */
  onClose: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const { view, motion, cells, zoneName, picked, frame } = usePlayView(
    play,
    zone,
    { waves: false },
  );
  const { done, phase } = view;
  const results = useTrackResults(source.api, done, view.date);
  useHeadingFocus(root, `${phase}:${view.match?.id}`);
  // Not between the matches, where the visitor scrolled to what is needed.
  useFromTop(view.end);
  return (
    <section
      ref={root}
      className="wcm-screen"
      aria-labelledby="worldcup-title"
      {...frame}
    >
      <div className="wcm-page">
        <header className="wcm-head">
          <strong>아파트 고르기</strong>
          {done !== undefined && <span>{`${done} / 60판`}</span>}
        </header>
        {zoneName !== undefined ? (
          <div className="wcm-box">
            <SetCells cells={cells} picked={picked} />
            <p>{outsideOfDay(zoneName)}</p>
          </div>
        ) : done !== undefined ? (
          <div className="wcm-box">
            <Track done={done} results={results} />
          </div>
        ) : (
          // Keeps the place of a count that is still on its way.
          phase === 'loading' && <div className="wcm-box" data-empty />
        )}
        <PlayMain
          view={view}
          motion={motion}
          cells={cells}
          zoneName={zoneName}
          play={play}
          source={source}
          Card={MobileCard}
          Share={ShareButton}
          onClose={onClose}
        />
      </div>
      <PlayStatus view={view} play={play} />
    </section>
  );
}
