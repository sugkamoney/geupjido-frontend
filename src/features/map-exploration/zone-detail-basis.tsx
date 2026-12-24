import { GradeCard } from '../../components/ui';
import type { Apartment, Zone } from './types';
import {
  basisLabel,
  COLLECTING_VALUE,
  type MapBasis,
} from '../map-basis/model';

/** Figma Grade Card: one card for the detail's basis; collecting is gray. */
export function ZoneGradeCard({
  zone,
  basis,
}: {
  zone: Zone;
  basis: MapBasis;
}) {
  const view = zone.views?.[basis];
  if (!zone.live || !view)
    return (
      <GradeCard
        grade={zone.grade}
        value={zone.value}
        label={zone.live ? '초기 급지' : undefined}
        icon={zone.live ? 'initial' : 'vote'}
        rankText={
          zone.live ? zone.detail : '검토용 예시 · 실제 급지·순위 미연결'
        }
      />
    );
  return (
    <GradeCard
      grade={view.grade}
      value={
        view.collecting
          ? '모으는 중'
          : // 칩은 `—`(디자인 QA L1), 큰 급지 카드는 글자로 알린다.
            view.value === COLLECTING_VALUE
            ? '정보 없음'
            : view.value
      }
      label={basisLabel[basis]}
      icon={basis}
      rankText={view.detail}
      data-collecting={view.collecting || undefined}
    />
  );
}

/**
 * The server ranks complexes by the zone's own rankingBasis, not by the basis
 * on screen. State which ranking is shown instead of re-ranking.
 */
export function RankingNote({ zone }: { zone: Zone }) {
  const vote = zone.rating?.rankingBasis === 'VOTE';
  return (
    <p>
      {vote ? '투표 점수가 높은 순이에요.' : '넓이당 가격이 높은 순이에요.'}
    </p>
  );
}

export function DataNote({
  basis,
  selected,
}: {
  basis: MapBasis;
  selected?: Apartment;
}) {
  const unlocated = !!selected && !selected.point;
  if (basis === 'vote' && !unlocated) return null;
  return (
    <div className="exploration-data-note">
      {basis === 'initial' && (
        <p>초기 급지는 표가 모이기 전 서비스가 처음 매긴 급지예요.</p>
      )}
      {unlocated && (
        <p role="status">이 단지의 위치 정보가 없어 지도를 이동할 수 없어요.</p>
      )}
    </div>
  );
}
