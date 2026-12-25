import { useEffect, useRef, useState } from 'react';
import type { Zone } from '../map-exploration/types';
import { CompactIntro, CompactPlay } from './compact-play';
import { hasSeenIntroduction, markIntroduction } from './intro';
import type { Choice, Match, WorldcupSource } from './source';
import { useLiveWorldcup } from './use-live-worldcup';
import { useReducedMotion, useWorldcupWindow } from './use-media';
import { RoundToast } from './window/end-screens';
import { IntroSteps } from './window/intro-steps';
import { WindowFrame } from './window/window-frame';
import { WorldcupWindow } from './window/worldcup-window';

export function WorldcupDialog({
  source,
  revision = 0,
  onRefresh,
  zone,
  count,
  origin,
  onClose,
  onSuccess,
}: {
  source: WorldcupSource;
  revision?: number;
  onRefresh?: () => void;
  zone?: Zone;
  count: number;
  origin: HTMLElement | null;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const composition = useRef(false);
  const wide = useWorldcupWindow();
  const version = wide ? 'v2' : 'v1';
  // Read once: what this visit records must not end its own explanation.
  const [seen] = useState(() => ({
    v1: hasSeenIntroduction('v1'),
    v2: hasSeenIntroduction('v2'),
  }));
  const [intro, setIntro] = useState(true);
  // The window opens a zone comparison without an explanation.
  if (intro && (seen[version] || (wide && zone))) setIntro(false);
  // A new width shows the other explanation, which is recorded as well.
  useEffect(() => {
    if (intro) markIntroduction(version);
  }, [intro, version]);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      const target =
        origin?.isConnected && origin.getClientRects().length
          ? origin
          : Array.from(
              document.querySelectorAll<HTMLElement>('.shell-nav-item'),
            ).find((item) => item.getClientRects().length);
      target?.focus({ preventScroll: true });
    };
  }, [origin]);
  return (
    <dialog
      ref={ref}
      className="worldcup-dialog"
      aria-labelledby="worldcup-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!composition.current) onClose();
      }}
      onCompositionStart={() => {
        composition.current = true;
      }}
      onCompositionEnd={() => {
        composition.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]',
            ),
          ).filter((node) => node.getClientRects().length);
          if (buttons.length) {
            const current = buttons.indexOf(
              document.activeElement as HTMLElement,
            );
            const next = event.shiftKey
              ? current <= 0
                ? buttons.length - 1
                : current - 1
              : (current + 1) % buttons.length;
            event.preventDefault();
            buttons[next]?.focus();
          }
        }
        if (
          event.key === 'Escape' &&
          (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <div className="worldcup-layout">
        {intro && wide ? (
          <div className="wcw-stage" data-window>
            <WindowFrame onClose={onClose}>
              <IntroSteps onDone={() => setIntro(false)} />
            </WindowFrame>
            <small className="worldcup-fixture-note">{source.label}</small>
          </div>
        ) : intro ? (
          <CompactIntro
            label={source.label}
            onStart={() => setIntro(false)}
            onClose={onClose}
          />
        ) : (
          <Play
            wide={wide}
            source={source}
            revision={revision}
            onRefresh={onRefresh}
            zone={zone}
            count={count}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        )}
      </div>
    </dialog>
  );
}
/** Owns the play, so a width change swaps the screen and not the game. */
function Play({
  wide,
  source,
  revision,
  onRefresh,
  zone,
  count,
  onClose,
  onSuccess,
}: {
  wide: boolean;
  source: WorldcupSource;
  revision: number;
  onRefresh?: () => void;
  zone?: Zone;
  count: number;
  onClose: () => void;
  onSuccess: (match: Match, choice: Choice) => void;
}) {
  const reduced = useReducedMotion();
  const play = useLiveWorldcup(
    source.api,
    zone?.id,
    onSuccess,
    { reduced, stops: wide, seen: source.seen },
    onRefresh,
  );
  const { state, proceed } = play;
  // The narrow play has no end screens: go on when the window shrinks on one.
  useEffect(() => {
    if (!wide && state.phase === 'end') proceed();
  }, [wide, state.phase, proceed]);
  return (
    <div className="wcw-stage" data-window={wide}>
      {wide ? (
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
