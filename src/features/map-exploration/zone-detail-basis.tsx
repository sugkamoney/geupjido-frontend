import { useLayout } from '../../components/app-shell/layout';
import { GradeCard } from '../../components/ui';
import type { Apartment, Zone } from './types';
import {
  basisLabel,
  COLLECTING_VALUE,
  type MapBasis,
} from '../map-basis/model';

type Props = { zone: Zone; basis: MapBasis };

/** What the card and the tile say about the zone on a basis. */
function gradeOf({ zone, basis }: Props) {
  const view = zone.views?.[basis];
  if (zone.live && view)
    return { ...view, icon: basis, label: basisLabel[basis] };
  return {
    grade: zone.grade,
    value: zone.value,
    collecting: false,
    detail: zone.live ? zone.detail : '검토용 예시 · 실제 급지·순위 미연결',
    icon: zone.live ? ('initial' as const) : ('vote' as const),
    label: zone.live ? '초기 급지' : '민심급지',
  };
}

/** The phone has the small tile where the desktop has the card. */
export function ZoneGrade(props: Props) {
  return useLayout() === 'mobile' ? (
    <ZoneGradeTile {...props} />
  ) : (
    <ZoneGradeCard {...props} />
  );
}

/** Figma Grade Card: one card for the detail's basis; collecting is gray. */
export function ZoneGradeCard(props: Props) {
  const { grade, value, collecting, detail, icon, label } = gradeOf(props);
  return (
    <GradeCard
      grade={grade}
      value={
        collecting
          ? '모으는 중'
          : // 칩은 `—`(디자인 QA L1), 큰 급지 카드는 글자로 알린다.
            value === COLLECTING_VALUE
            ? '정보 없음'
            : value
      }
      label={label}
      icon={icon}
      rankText={detail}
      data-collecting={collecting || undefined}
    />
  );
}

/** Figma 1362:903, in the sheet of a phone: 56×56, `초기 급지 · 2급지`. */
export function ZoneGradeTile(props: Props) {
  const { grade, value, detail, icon, label } = gradeOf(props);
  return (
    <div className="ui-grade zone-grade-tile" data-grade={grade}>
      <span className="zone-grade-tile-value">{value}</span>
      <div>
        <p>
          <span
            className="ui-grade-card-icon"
            data-icon={icon}
            aria-hidden="true"
          />
          {label}
          {grade && ` · ${grade}급지`}
        </p>
        <small>{detail}</small>
      </div>
    </div>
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
