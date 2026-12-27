import { useEffect, useRef, useState } from 'react';
import { endAfter, toastAfter } from '../flow';
import type { WorldcupState } from '../use-live-worldcup';

const WAVE_MS = 520;
const LEAVE_MS = 180;
type Scene = { view: WorldcupState; motion?: 'wave' | 'leave' };

function leaves(
  view: WorldcupState,
  next: WorldcupState,
  zoned: boolean,
  waves: boolean,
) {
  if (view.phase !== 'feedback') return undefined;
  if (next.phase !== 'ready' && next.phase !== 'loading') return undefined;
  if (!view.game?.completed) return 'leave';
  // An end screen takes the place of the cards at once.
  if (zoned || (view.done !== undefined && endAfter(view.done)))
    return undefined;
  return waves && view.done !== undefined && toastAfter(view.done)
    ? 'wave'
    : 'leave';
}
/**
 * The state to draw. A finished match stays for a moment while its cards slide
 * out; where the ten cells show (`waves`), they wave first at 20, 40 and 50
 * rounds.
 */
export function useScene(
  state: WorldcupState,
  reduced: boolean,
  zoned: boolean,
  waves: boolean,
): Scene {
  const [scene, setScene] = useState<Scene>({ view: state });
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  if (!scene.motion && scene.view !== state) {
    const motion = reduced
      ? undefined
      : leaves(scene.view, state, zoned, waves);
    setScene(motion ? { view: scene.view, motion } : { view: state });
  }
  const { motion } = scene;
  useEffect(() => {
    if (!motion) return;
    const timer = setTimeout(
      () =>
        setScene((now) =>
          motion === 'wave'
            ? { ...now, motion: 'leave' }
            : { view: latest.current },
        ),
      motion === 'wave' ? WAVE_MS : LEAVE_MS,
    );
    return () => clearTimeout(timer);
  }, [motion]);
  return scene;
}
