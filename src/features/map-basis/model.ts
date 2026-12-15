import type { Grade } from '../../components/ui/grade';
import { formatTier, tierGrade } from '../../components/ui/tier';

/** 지도에서 급지를 읽는 기준. 사용자 노출 문구는 `초기 급지` / `민심 급지`. */
export type MapBasis = 'initial' | 'vote';

export const MAP_BASES: readonly MapBasis[] = ['initial', 'vote'];

export const basisLabel: Record<MapBasis, string> = {
  initial: '초기 급지',
  vote: '민심 급지',
};

/** Switch text. Figma `배치표 / 민심`; the service says 초기 급지 instead of 배치표. */
export const basisShortLabel: Record<MapBasis, string> = {
  initial: '초기',
  vote: '민심',
};

/** 한 기준으로 본 급지 표시값. 서버 값을 문구로 옮길 뿐 급지·순위를 계산하지 않는다. */
export type GradeView = {
  grade?: Grade;
  /** 칩 값. 민심 급지가 아직 없으면 `—`. */
  value: string;
  /** 마우스 카드 줄 설명. */
  summary: string;
  /** 권역 상세 급지 카드·검색 문맥에 쓰는 순위 문구. */
  detail: string;
  /** `voteTier=null`: 표를 모으는 중. 초기 급지로 대체하지 않는다. */
  collecting: boolean;
};

export type BasisViews = Record<MapBasis, GradeView>;

export const COLLECTING_VALUE = '—';

/**
 * Display a server tier value: truncated to one decimal, colored by the shown
 * value (`components/ui/tier.ts`). No tier → the neutral `—` chip (디자인 L1).
 */
export function tierValue(value: number | null) {
  return {
    grade: tierGrade(value),
    value: value === null ? COLLECTING_VALUE : formatTier(value),
  };
}

/**
 * Pick the view for the active basis. Items without basis views (fixtures)
 * keep their own grade/value/detail.
 */
export function viewForBasis<
  T extends { grade?: Grade; value: string; detail: string },
>(item: T & { views?: BasisViews }, basis: MapBasis): T {
  const view = item.views?.[basis];
  if (!view) return item;
  return {
    ...item,
    grade: view.grade,
    value: view.value,
    detail: view.detail,
  };
}
