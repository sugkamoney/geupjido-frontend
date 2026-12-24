import { Button, GradeStage } from '../../components/ui';
import type { ShellDetail } from '../../components/app-shell/types';
import type { MapBasis } from '../map-basis/model';
import type { Apartment, Zone, ZoneDetail } from './types';
import { ApartmentList } from './apartment-list';
import { DataNote, RankingNote, ZoneGradeCard } from './zone-detail-basis';

export function buildZoneDetail({
  zone,
  basis,
  value,
  failed,
  retry,
  selected,
  onSelect,
  onCompare,
}: {
  zone: Zone;
  /** 목록에서 연 상세는 지도 스위치와 다를 수 있다. */
  basis: MapBasis;
  value?: ZoneDetail;
  failed: boolean;
  retry: () => void;
  selected?: Apartment;
  onSelect: (item: Apartment) => void;
  onCompare?: (origin: HTMLElement) => void;
}): ShellDetail {
  return {
    id: zone.id,
    title: zone.name,
    location: `${zone.region ?? '서울'} › ${zone.district ?? ''}`,
    summary: <ZoneGradeCard zone={zone} basis={basis} />,
    collapsedSelection: selected ? (
      <button
        className="exploration-selected-summary"
        onClick={() => onSelect(selected)}
        aria-label={`선택 단지 확대 ${selected.name}`}
      >
        {selected.name}
      </button>
    ) : undefined,
    expandedSummary: zone.live ? (
      <DataNote basis={basis} selected={selected} />
    ) : zone.stage ? (
      <GradeStage stage={zone.stage} />
    ) : (
      <p className="exploration-data-note">
        단계·가격 데이터는 아직 연결되지 않았어요.
      </p>
    ),
    actions: (
      <Button
        variant="Outline"
        className="w-full"
        disabled={!onCompare}
        onClick={(event) => onCompare?.(event.currentTarget)}
      >
        이 권역 단지 비교하기
      </Button>
    ),
    listTitle: (
      <>
        <h3>
          권역 안 단지 순위
          {value && (
            <span className="exploration-list-count">
              {value.apartments.length}곳
            </span>
          )}
        </h3>
        {zone.live ? (
          <RankingNote zone={zone} />
        ) : (
          <p>현재 순위는 시세순입니다. 검토용 목록은 예시 순서입니다.</p>
        )}
      </>
    ),
    content: failed ? (
      <div className="shell-empty" role="status">
        <p>권역 정보를 불러오지 못했어요.</p>
        <Button variant="Subtle" onClick={retry}>
          다시 불러오기
        </Button>
      </div>
    ) : value ? (
      <ApartmentList
        apartments={value.apartments}
        selected={selected?.id}
        onSelect={onSelect}
      />
    ) : (
      <p className="shell-empty" role="status">
        권역 정보를 불러오고 있어요.
      </p>
    ),
  };
}
