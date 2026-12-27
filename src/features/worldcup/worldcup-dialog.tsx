import { useEffect, useRef, useState } from 'react';
import type { Zone } from '../map-exploration/types';
import { CompactIntro, CompactPlay } from './compact-play';
import { hasSeenIntroduction, markIntroduction } from './intro';
import type { Choice, Match, WorldcupSource } from './source';
import { useLiveWorldcup } from './use-live-worldcup';
import { MobileFrame } from './mobile/mobile-frame';
import { WorldcupScreen } from './mobile/worldcup-screen';
import {
  useReducedMotion,
  useWorldcupSurface,
  type Surface,
} from './use-media';
import { RoundToast } from './window/end-screens';
import { IntroSteps } from './window/intro-steps';
import { WindowDialog } from './window/window-dialog';
import { WindowFrame } from './window/window-frame';
import { WorldcupWindow } from './window/worldcup-window';

export function WorldcupDialog({
  source,
  screenNote,
  revision = 0,
  onRefresh,
  zone,
  count,
  origin,
  onClose,
  onSuccess,
}: {
  source: WorldcupSource;
  /** Says on a phone that the data are examples. Its live screen has no line. */
  screenNote?: string;
  revision?: number;
  onRefresh?: () => void;
  zone?: Zone;
  count: number;
  origin: HTMLElement | null;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const surface = useWorldcupSurface();
  const version = surface === 'legacy' ? 'v1' : 'v2';
  // Read once: what this visit records must not end its own explanation.
  const [seen] = useState(() => ({
    v1: hasSeenIntroduction('v1'),
    v2: hasSeenIntroduction('v2'),
  }));
  const [intro, setIntro] = useState(true);
  // Only the compact play explains itself before a zone comparison.
  if (intro && (seen[version] || (version === 'v2' && zone))) setIntro(false);
  // A new width shows the other explanation, which is recorded as well.
  useEffect(() => {
    if (intro) markIntroduction(version);
  }, [intro, version]);
  const start = () => setIntro(false);
  const leaving = useRef(false);
  const leave = () => {
    leaving.current = true;
    onClose();
  };
  const play = (
    <Play
      surface={surface}
      source={source}
      revision={revision}
      onRefresh={onRefresh}
      zone={zone}
      count={count}
      onClose={surface === 'screen' ? leave : onClose}
      onSuccess={onSuccess}
    />
  );
  // Not a dialog: the tab bar under it stays in use. A width that swaps the
  // two starts again from the round the server has saved.
  if (surface === 'screen')
    return (
      <MobileFrame origin={origin} leaving={leaving} note={screenNote}>
        {intro ? (
          <section className="wcm-screen" aria-labelledby="worldcup-title">
            <div className="wcm-page">
              <IntroSteps onDone={start} />
            </div>
          </section>
        ) : (
          play
        )}
      </MobileFrame>
    );
  return (
    <WindowDialog origin={origin} onClose={onClose}>
      {!intro ? (
        play
      ) : surface === 'window' ? (
        <div className="wcw-stage" data-window>
          <WindowFrame onClose={onClose}>
            <IntroSteps onDone={start} />
          </WindowFrame>
          <small className="worldcup-fixture-note">{source.label}</small>
        </div>
      ) : (
        <CompactIntro label={source.label} onStart={start} onClose={onClose} />
      )}
    </WindowDialog>
  );
}
/** Owns the play, so the window and the compact play share one game. */
function Play({
  surface,
  source,
  revision,
  onRefresh,
  zone,
  count,
  onClose,
  onSuccess,
}: {
  surface: Surface;
  source: WorldcupSource;
  revision: number;
  onRefresh?: () => void;
  zone?: Zone;
  count: number;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const reduced = useReducedMotion();
  const stops = surface !== 'legacy';
  const play = useLiveWorldcup(
    source.api,
    zone?.id,
    onSuccess,
    { reduced, stops, seen: source.seen },
    onRefresh,
  );
  const { state, proceed } = play;
  // The compact play has no end screens: go on when the window shrinks on one.
  useEffect(() => {
    if (!stops && state.phase === 'end') proceed();
  }, [stops, state.phase, proceed]);
  if (surface === 'screen')
    return (
      <>
        <WorldcupScreen
          play={play}
          source={source}
          zone={zone}
          onClose={onClose}
        />
        <RoundToast done={state.toast} />
      </>
    );
  return (
    <div className="wcw-stage" data-window={stops}>
      {stops ? (
        <>
          <WorldcupWindow
            play={play}
            source={source}
            zone={zone}
            onClose={onClose}
          />
          <small className="worldcup-fixture-note">{source.label}</small>
        </>
      ) : (
        <CompactPlay
          play={play}
          source={source}
          revision={revision}
          count={count}
          onClose={onClose}
        />
      )}
      {/* Stays mounted across width changes so a notice never shows twice. */}
      <RoundToast done={state.toast} />
    </div>
  );
}
