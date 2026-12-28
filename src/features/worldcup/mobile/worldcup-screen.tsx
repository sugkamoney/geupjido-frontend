import { useEffect, useRef, useState } from 'react';
import { useBackLayer } from '../../../components/app-shell/back-layer';
import type { Zone } from '../../map-exploration/types';
import { outsideOfDay } from '../flow';
import { ShareButton } from '../results/share-button';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { Track } from '../track';
import { DAILY_LIMIT, type WorldcupPlay } from '../use-live-worldcup';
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
  const [mapOpen, setMapOpen] = useState(false);
  /** The day whose result opened the map, and has it again afterwards. */
  const [resultDay, setResultDay] = useState<string>();
  /** The tab that closed the map, which keeps the focus. */
  const pressed = useRef<HTMLElement>(null);
  const closeMap = () => {
    const active = document.activeElement as HTMLElement | null;
    pressed.current =
      active === document.body || root.current?.contains(active)
        ? null
        : active;
    setMapOpen(false);
  };
  useBackLayer(mapOpen, closeMap);
  const { view, motion, cells, zoneName, picked, frame } = usePlayView(
    play,
    zone,
    { paused: mapOpen, waves: false },
  );
  const { done, phase } = view;
  const results = useTrackResults(source.api, done, view.date);
  useHeadingFocus(root, `${phase}:${view.match?.id}`);
  // Not between the matches, where the visitor scrolled to what is needed.
  useFromTop(view.end);
  const wasMapOpen = useRef(false);
  useEffect(() => {
    // After the effects of the result that is back, which look for its title.
    if (wasMapOpen.current && !mapOpen)
      (
        pressed.current ??
        root.current?.querySelector<HTMLElement>('.wcr-actions > :last-child')
      )?.focus({ preventScroll: true });
    wasMapOpen.current = mapOpen;
  }, [mapOpen]);
  return (
    <section
      ref={root}
      className="wcm-screen"
      aria-labelledby="worldcup-title"
      {...frame}
    >
      {mapOpen ? (
        <SelectionMap
          layout="stack"
          source={source}
          onContinue={closeMap}
          canContinue={view.phase !== 'limit' && (done ?? 0) < DAILY_LIMIT}
        />
      ) : (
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
            resultOpen={!!view.date && resultDay === view.date}
            onMap={() => {
              setResultDay(view.date);
              setMapOpen(true);
            }}
            onClose={onClose}
          />
        </div>
      )}
      <PlayStatus view={view} play={play} />
    </section>
  );
}
