import { formatTier } from '../../../components/ui';
import type { Choice, MatchCard } from '../source';

export type CardProps = {
  card: MatchCard;
  index: 0 | 1;
  choice?: Choice;
  revealed: boolean;
  blocked: boolean;
  ratio?: number;
  onChoose: () => void;
};
/** What a card says and how it answers, whatever its shape. */
export function cardFacts({
  card,
  index,
  choice,
  revealed,
  blocked,
  ratio,
  onChoose,
}: CardProps) {
  const { zone, apartment } = card;
  const price =
    apartment.priceManwon == null
      ? undefined
      : `${(apartment.priceManwon / 10000).toFixed(1)}억`;
  const year = apartment.year === undefined ? undefined : `${apartment.year}년`;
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
    year && `준공 ${year}`,
    `${households}세대`,
    area !== undefined && `${area}제곱미터`,
    tier && `초기 급지 ${tier}`,
    ratio !== undefined && `고른 비율 ${ratio}%`,
  ]
    .filter(Boolean)
    .join(', ');
  return {
    price: price ?? '—',
    year,
    households,
    area: area === undefined ? undefined : `${area}m²`,
    tier,
    button: {
      type: 'button',
      'data-picked': revealed && choice === index,
      'data-dimmed': revealed && choice !== 'skip' && choice !== index,
      'data-revealed': revealed,
      'aria-label': revealed ? label : `${label}. 이 단지 고르기`,
      'aria-disabled': blocked,
      'aria-pressed': revealed ? choice === index : undefined,
      onClick: () => {
        if (!blocked) onChoose();
      },
    } as const,
  };
}
