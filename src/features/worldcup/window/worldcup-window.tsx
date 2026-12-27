import { useEffect, useRef, useState } from 'react';
import type { Zone } from '../../map-exploration/types';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { DAILY_LIMIT, type WorldcupPlay } from '../use-live-worldcup';
import { useHeadingFocus } from '../use-heading-focus';
import { PlayMain, PlayStatus } from './play-view';
import { MapButton, ProgressRail } from './progress-rail';
import { usePlayView } from './use-play-view';
import { WindowFrame } from './window-frame';

/** The play window from 1101px. It only draws `play`; the dialog owns it. */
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
  useHeadingFocus(root, `${view.phase}:${view.match?.id}`);
  const wasMapOpen = useRef(false);
  useEffect(() => {
    // After the effects of the screen that is back, which look for its title.
    if (wasMapOpen.current && !mapOpen)
      root.current?.querySelector<HTMLElement>('.wcw-map-open')?.focus();
    wasMapOpen.current = mapOpen;
  }, [mapOpen]);
  const openMap = () => setMapOpen(true);
  return (
    <WindowFrame ref={root} onClose={onClose} {...frame}>
      {mapOpen ? (
        <SelectionMap
          source={source}
          // A pick that was still on its way is read once it is saved.
          revision={play.state.phase === 'pending' ? 'sending' : 'saved'}
          onContinue={() => setMapOpen(false)}
          canContinue={view.phase !== 'limit' && (view.done ?? 0) < DAILY_LIMIT}
        />
      ) : (
        <>
          <ProgressRail
            cells={cells}
            done={view.done}
            zoneName={zoneName}
            picked={picked}
            wave={motion === 'wave'}
          />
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
