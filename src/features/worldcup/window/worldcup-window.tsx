import { useEffect, useRef, useState } from 'react';
import { usePortraitTablet } from '../../../components/app-shell/layout';
import type { Zone } from '../../map-exploration/types';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { DAILY_LIMIT, type WorldcupPlay } from '../use-live-worldcup';
import { useHeadingFocus } from '../use-heading-focus';
import { useTrackResults } from '../use-track-results';
import { PlayMain, PlayStatus } from './play-view';
import { MapButton, ProgressRail, ProgressTop } from './progress-rail';
import { usePlayView } from './use-play-view';
import { WindowFrame } from './window-frame';

/** The play window of a desktop and a tablet. It only draws `play`; the dialog owns it. */
export function WorldcupWindow({
  play,
  source,
  zone,
  onClose,
}: {
  play: WorldcupPlay;
  source: WorldcupSource;
  /** Set for a zone comparison. */
  zone?: Zone;
  onClose: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const { view, motion, cells, zoneName, picked, frame } = usePlayView(
    play,
    zone,
    { paused: mapOpen, waves: true },
  );
  const upright = usePortraitTablet();
  // Only the track shows them, so the rail reads nothing more.
  const results = useTrackResults(
    source.api,
    upright ? view.done : undefined,
    view.date,
  );
  useHeadingFocus(root, `${view.phase}:${view.match?.id}`);
  const wasMapOpen = useRef(false);
  useEffect(() => {
    // After the effects of the screen that is back, which look for its title.
    if (wasMapOpen.current && !mapOpen)
      root.current?.querySelector<HTMLElement>('.wcw-map-open')?.focus();
    wasMapOpen.current = mapOpen;
  }, [mapOpen]);
  const openMap = () => setMapOpen(true);
  const progress = {
    cells,
    done: view.done,
    zoneName,
    picked,
    wave: motion === 'wave',
  };
  return (
    <WindowFrame
      ref={root}
      onClose={onClose}
      {...frame}
      data-tall-map={(mapOpen && upright) || undefined}
    >
      {mapOpen ? (
        <SelectionMap
          source={source}
          layout={upright ? 'tall' : 'split'}
          // A pick that was still on its way is read once it is saved.
          revision={play.state.phase === 'pending' ? 'sending' : 'saved'}
          onContinue={() => setMapOpen(false)}
          canContinue={view.phase !== 'limit' && (view.done ?? 0) < DAILY_LIMIT}
        />
      ) : (
        <>
          {upright ? (
            <ProgressTop {...progress} results={results} />
          ) : (
            <ProgressRail {...progress} />
          )}
          <PlayMain
            view={view}
            motion={motion}
            cells={cells}
            zoneName={zoneName}
            play={play}
            source={source}
            onClose={onClose}
            onMap={openMap}
          />
          <MapButton onOpen={openMap} />
        </>
      )}
      <PlayStatus view={view} play={play} />
    </WindowFrame>
  );
}
