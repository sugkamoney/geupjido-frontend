import { useEffect, useRef, useState } from 'react';
import type { Zone } from '../map-exploration/types';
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
  onRefresh,
  zone,
  origin,
  onClose,
  onSuccess,
}: {
  source: WorldcupSource;
  /** Says on a phone that the data are examples. Its live screen has no line. */
  screenNote?: string;
  onRefresh?: () => void;
  zone?: Zone;
  origin: HTMLElement | null;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const surface = useWorldcupSurface();
  // Read once: what this visit records must not end its own explanation. A zone
  // comparison has none.
  const [intro, setIntro] = useState(() => !zone && !hasSeenIntroduction());
  useEffect(() => {
    if (intro) markIntroduction();
  }, [intro]);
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
      onRefresh={onRefresh}
      zone={zone}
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
      {intro ? (
        <div className="wcw-stage">
          <WindowFrame onClose={onClose}>
            <IntroSteps onDone={start} />
          </WindowFrame>
          <small className="worldcup-fixture-note">{source.label}</small>
        </div>
      ) : (
        play
      )}
    </WindowDialog>
  );
}
/** Owns the play, so the screen and the window share how a game goes on. */
function Play({
  surface,
  source,
  onRefresh,
  zone,
  onClose,
  onSuccess,
}: {
  surface: Surface;
  source: WorldcupSource;
  onRefresh?: () => void;
  zone?: Zone;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const reduced = useReducedMotion();
  const play = useLiveWorldcup(
    source.api,
    zone?.id,
    onSuccess,
    { reduced, seen: source.seen },
    onRefresh,
  );
  const toast = <RoundToast done={play.state.toast} />;
  if (surface === 'screen')
    return (
      <>
        <WorldcupScreen
          play={play}
          source={source}
          zone={zone}
          onClose={onClose}
        />
        {toast}
      </>
    );
  return (
    <div className="wcw-stage">
      <WorldcupWindow
        play={play}
        source={source}
        zone={zone}
        onClose={onClose}
      />
      <small className="worldcup-fixture-note">{source.label}</small>
      {toast}
    </div>
  );
}
