import { useLayoutEffect, useRef } from 'react';
import { formatTier, tierGrade } from '../../../components/ui';
import { fitName } from '../model';
import type { Choice, Match, MatchCard } from '../source';
import type { WorldcupState } from '../use-live-worldcup';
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
function Card({
  card,
  index,
  choice,
  revealed,
  blocked,
  ratio,
  onChoose,
}: {
  card: MatchCard;
  index: 0 | 1;
  choice?: Choice;
  revealed: boolean;
  blocked: boolean;
  ratio?: number;
  onChoose: () => void;
}) {
  const { zone, apartment } = card;
  const price =
    apartment.priceManwon == null
      ? undefined
      : `${(apartment.priceManwon / 10000).toFixed(1)}억`;
  const households = apartment.households.toLocaleString('ko-KR');
  const area =
    apartment.areaM2 == null ? undefined : Math.round(apartment.areaM2);
  // The initial tier alone: the current one never stands in for it.
  const tier =
    revealed && card.initialTier != null
      ? formatTier(card.initialTier)
      : undefined;
  const label = [
    `${zone.name} ${zone.district} ${apartment.name}`,
    price && `최근 거래 ${price}`,
    apartment.year !== undefined && `준공 ${apartment.year}년`,
    `${households}세대`,
    area !== undefined && `${area}제곱미터`,
    tier && `초기 급지 ${tier}`,
    ratio !== undefined && `고른 비율 ${ratio}%`,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      className="wcw-card"
      data-picked={revealed && choice === index}
      data-dimmed={revealed && choice !== 'skip' && choice !== index}
      data-revealed={revealed}
      aria-label={revealed ? label : `${label}. 이 단지 고르기`}
      aria-disabled={blocked}
      aria-pressed={revealed ? choice === index : undefined}
      onClick={() => {
        if (!blocked) onChoose();
      }}
    >
      <span className="wcw-zone">
        <b>{zone.name}</b> {zone.district}
      </span>
      <Name>{apartment.name}</Name>
      <span className="wcw-price">
        최근 거래<b>{price ?? '—'}</b>
      </span>
      <House
        tone={(tier !== undefined && tierGrade(card.initialTier)) || 'unknown'}
      >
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
          <b>{apartment.year === undefined ? '—' : `${apartment.year}년`}</b>
        </span>
        <span>
          세대수<b>{households}</b>
        </span>
        <span>
          면적<b>{area === undefined ? '—' : `${area}m²`}</b>
        </span>
      </span>
      {ratio !== undefined && <span className="wcw-ratio">{ratio}%</span>}
    </button>
  );
}
export function MatchCards({
  match,
  state,
  leaving,
  onChoose,
}: {
  match: Match;
  state: WorldcupState;
  /** The finished match is sliding out; its cards no longer answer. */
  leaving: boolean;
  onChoose: (choice: 0 | 1) => void;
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
