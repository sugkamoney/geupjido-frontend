import { GradeCard } from '../../components/ui';
import type { Apartment, Zone } from './types';
import { useMapBasis } from '../map-basis/context';
import { basisLabel, COLLECTING_VALUE } from '../map-basis/model';

/** Figma Grade Card: one card for the basis on screen; collecting is gray. */
export function ZoneGradeCard({ zone }: { zone: Zone }) {
  const basis = useMapBasis();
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
  const basis = useMapBasis();
  const vote = zone.rating?.rankingBasis === 'VOTE';
  return (
    <p>
      {vote
        ? '투표 점수가 높은 순이에요.'
        : basis === 'vote'
          ? '민심 순위는 표가 모이면 나와요. 지금은 넓이당 가격이 높은 순이에요.'
          : '넓이당 가격이 높은 순이에요.'}
    </p>
  );
}

export function DataNote({ selected }: { selected?: Apartment }) {
  const basis = useMapBasis();
  return (
    <div className="exploration-data-note">
      <p>
        {basis === 'vote'
          ? '민심 급지는 예약 집계에 반영된 투표로 정해져요.'
          : '초기 급지는 표가 모이기 전 서비스가 처음 매긴 급지예요.'}
      </p>
      {selected && !selected.point && (
        <p role="status">이 단지의 위치 정보가 없어 지도를 이동할 수 없어요.</p>
      )}
    </div>
  );
}
