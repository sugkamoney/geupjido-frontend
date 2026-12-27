import { useLayoutEffect, useRef, type ComponentType } from 'react';
import { tierGrade } from '../../../components/ui';
import { fitName } from '../model';
import type { Match } from '../source';
import type { WorldcupState } from '../use-live-worldcup';
import { cardFacts, type CardProps } from './card-facts';
import { House } from './house';

function Name({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    let mounted = true;
    const fit = () => {
      if (!mounted) return;
      node.style.fontSize = '';
      const { scrollWidth, clientWidth } = node;
      if (scrollWidth > clientWidth)
        node.style.fontSize = `${fitName(scrollWidth, clientWidth)}px`;
    };
    fit();
    // The first card can be measured before the web font arrives.
    void document.fonts?.ready.then(fit);
    return () => {
      mounted = false;
    };
  }, [children]);
  return (
    <span ref={ref} className="wcw-name">
      {children}
    </span>
  );
}
function WindowCard(props: CardProps) {
  const { zone, apartment, initialTier } = props.card;
  const { price, year, households, area, tier, button } = cardFacts(props);
  return (
    <button {...button} className="wcw-card">
      <span className="wcw-zone">
        <b>{zone.name}</b> {zone.district}
      </span>
      <Name>{apartment.name}</Name>
      <span className="wcw-price">
        최근 거래<b>{price}</b>
      </span>
      <House tone={(tier !== undefined && tierGrade(initialTier)) || 'unknown'}>
        {tier === undefined ? (
          <span className="wcw-unknown">?</span>
        ) : (
          <span className="wcw-tier">
            초기 급지<b>{tier}</b>
          </span>
        )}
      </House>
      <span className="wcw-facts">
        <span>
          준공
          <b>{year ?? '—'}</b>
        </span>
        <span>
          세대수<b>{households}</b>
        </span>
        <span>
          면적<b>{area ?? '—'}</b>
        </span>
      </span>
      {props.ratio !== undefined && (
        <span className="wcw-ratio">{props.ratio}%</span>
      )}
    </button>
  );
}
export function MatchCards({
  match,
  state,
  leaving,
  onChoose,
  Card = WindowCard,
}: {
  match: Match;
  state: WorldcupState;
  /** The finished match is sliding out; its cards no longer answer. */
  leaving: boolean;
  onChoose: (choice: 0 | 1) => void;
  /** How one of the two complexes looks. */
  Card?: ComponentType<CardProps>;
}) {
  const revealed = state.phase === 'feedback';
  const { ratio } = state;
  return (
    <div
      className="wcw-match"
      data-leaving={leaving}
      aria-busy={state.phase === 'pending'}
    >
      {([0, 1] as const).map((index) => (
        <Card
          key={index}
          card={match.cards[index]}
          index={index}
          choice={state.choice}
          revealed={revealed}
          blocked={leaving || state.phase !== 'ready'}
          ratio={
            revealed && ratio?.kind === 'visible'
              ? ratio.values[index]
              : undefined
          }
          onChoose={() => onChoose(index)}
        />
      ))}
      <span className="wcw-vs" aria-hidden="true">
        VS
      </span>
    </div>
  );
}
