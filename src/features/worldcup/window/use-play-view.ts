import type { ComponentProps, KeyboardEvent } from 'react';
import type { Zone } from '../../map-exploration/types';
import { railCells, type Cell } from '../flow';
import type { WorldcupPlay } from '../use-live-worldcup';
import { useReducedMotion } from '../use-media';
import { useScene } from './use-scene';

/** What the window and the phone screen both draw of a play. */
export function usePlayView(
  play: WorldcupPlay,
  zone: Zone | undefined,
  /**
   * `paused`: something else covers the match. `waves`: the ten cells of the
   * set show also outside a zone comparison.
   */
  { paused = false, waves }: { paused?: boolean; waves: boolean },
) {
  const reduced = useReducedMotion();
  const { view, motion } = useScene(play.state, reduced, !!zone, waves);
  const { match, game, phase } = view;
  const recorded = game ? railCells(game) : [];
  // The next round is not current while the last pick is still on screen.
  const cells: Cell[] =
    phase === 'feedback'
      ? recorded.map((cell) => (cell === 'current' ? 'empty' : cell))
      : recorded;
  // A visitor can move from an empty zone to one the server offers.
  const zoneName =
    zone &&
    (match?.cards[0].zone.name ??
      game?.matchups[0]?.left.zoneName ??
      zone.name);
  const canProceed = !paused && !motion && phase === 'feedback';
  return {
    view,
    motion,
    cells,
    zoneName,
    /** The cell filled by the pick that is still on screen. */
    picked: phase === 'feedback' ? match?.cursor : undefined,
    /** For the whole screen: any press ends the feedback early. */
    frame: {
      'data-phase': phase,
      'data-motion': motion,
      onClick: () => {
        if (canProceed) play.proceed();
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        // A held key must not answer the rounds that follow.
        if (event.repeat) event.preventDefault();
        else if (
          canProceed &&
          !(event.target as HTMLElement).closest('button')
        ) {
          event.preventDefault();
          play.proceed();
        }
      },
    } satisfies ComponentProps<'section'> & Record<`data-${string}`, unknown>,
  };
}
