import type { SixtyResult, ThirtyResult } from './contracts';
export const cardRecord = {
  complexId: 'left',
  name: '왼쪽단지',
  cityName: '예시구',
  zoneName: '예시권역',
  zoneTier: 2.5,
  households: 1000,
  approvalYear: 2005,
  representativeSale: {
    exclusiveAreaSquareMeters: 84.9,
    priceTenThousandWon: 150000,
    contractDate: '2026-10-01',
  },
  zoneId: 'zone-a' as string | null,
  regionCode: 'seoul' as string | null,
  initialTier: 2.5 as number | null,
};
export function gameRecord(done = 0, scope?: string) {
  return {
    baseZoneId: scope ?? 'zone-a',
    tierRangeUsed: scope ? null : 1,
    matchups: Array.from({ length: 10 }, (_, i) => ({
      roundNumber: i + 1,
      type: scope || i < 4 ? 'WITHIN_ZONE' : 'CROSS_ZONE',
      left: { ...cardRecord, complexId: `left-${i + 1}` },
      right: {
        ...cardRecord,
        complexId: `right-${i + 1}`,
        name: '오른쪽단지',
        zoneName: scope || i < 4 ? '예시권역' : '다른권역',
        zoneId: scope || i < 4 ? 'zone-a' : 'zone-b',
      },
    })),
    selections: Array.from({ length: done }, (_, i) => ({
      roundNumber: i + 1,
      selectedComplexId: `left-${i + 1}`,
      selectedAt: `2026-11-20T01:00:${String(i).padStart(2, '0')}Z`,
    })),
    skips: [] as { roundNumber: number; skippedAt: string }[],
    nextRoundNumber: done === 10 ? null : done + 1,
    completed: done === 10,
    roundResult: null as null | {
      roundNumber: number;
      available: boolean;
      leftPercent: number | null;
      rightPercent: number | null;
    },
  };
}
export const progressRecord = {
  date: '2026-11-20',
  dailyLimit: 60,
  completedRounds: 0,
  remainingRounds: 60,
  nextMilestone: 30,
  roundsUntilNextMilestone: 30,
};
export const zoneSelectionRecord = {
  zoneId: 'zone-a',
  cityName: '예시구',
  zoneName: '예시권역',
  tier: 2.5,
  activeComplexCount: 5,
  canStart: true,
};
export const timelineRecord = {
  items: [
    {
      displayName: '나',
      mine: true,
      selectedAt: '2026-11-20T01:00:00Z',
      left: {
        complexId: 'left-1',
        name: '왼쪽단지',
        zoneId: 'zone-a',
        zoneName: '예시권역',
      },
      right: {
        complexId: 'right-1',
        name: '오른쪽단지',
        zoneId: 'zone-a',
        zoneName: '예시권역',
      },
      selectedComplexId: 'left-1',
    },
  ],
};
export function thirtyRecord(
  overrides: Partial<ThirtyResult> = {},
): ThirtyResult {
  return {
    date: '2026-11-20',
    resultRounds: 30,
    selectedRounds: 25,
    skippedRounds: 5,
    comparableRounds: 23,
    alignedRounds: 16,
    differentRounds: 7,
    sameZoneRounds: 2,
    sameTierRounds: 0,
    missingInitialTierRounds: 0,
    state: 'READY',
    tendency: 'MIXED',
    alignedPercent: 69.6,
    headline: '이번에는 같은 쪽도, 다른 쪽도 골랐어요',
    ...overrides,
  };
}
export function sixtyRecord(overrides: Partial<SixtyResult> = {}): SixtyResult {
  return {
    date: '2026-11-20',
    resultRounds: 60,
    selectedRounds: 52,
    skippedRounds: 8,
    representativeType: 'LOCATION',
    representativeLabel: '입지 근본파',
    strength: 'CLEAR',
    headline: '입지 근본파에 가까워요',
    shareImageAvailable: true,
    // The type LOCATION counts other rounds than the metric LOCATION.
    types: [
      { type: 'LOCATION', eligibleRounds: 26, supportingRounds: 22 },
      { type: 'NEW_BUILD', eligibleRounds: 8, supportingRounds: 5 },
      { type: 'LARGE_COMPLEX', eligibleRounds: 6, supportingRounds: 0 },
      { type: 'HIDDEN_VALUE', eligibleRounds: 3, supportingRounds: 2 },
      { type: 'SEOUL', eligibleRounds: 12, supportingRounds: 7 },
      { type: 'METRO_AREA', eligibleRounds: 12, supportingRounds: 5 },
    ],
    metrics: [
      {
        metric: 'LOCATION',
        eligibleRounds: 20,
        supportingRounds: 16,
        minimumRounds: 10,
        state: 'READY',
        percent: 80,
      },
      {
        metric: 'NEW_BUILD',
        eligibleRounds: 8,
        supportingRounds: 5,
        minimumRounds: 5,
        state: 'READY',
        percent: 62.5,
      },
      {
        metric: 'LARGE_COMPLEX',
        eligibleRounds: 6,
        supportingRounds: 0,
        minimumRounds: 5,
        state: 'READY',
        percent: 0,
      },
      {
        metric: 'VALUE',
        eligibleRounds: 3,
        supportingRounds: 2,
        minimumRounds: 5,
        state: 'INSUFFICIENT',
        percent: null,
      },
    ],
    ...overrides,
  };
}
/** Copied from the example in the backend's worldcup-selection-map-api.md. */
export const selectionMapRecord = {
  zones: [
    {
      zoneId: 'zone-a',
      comparisonCount: 1,
      selectionCount: 1,
      selectionRatePercent: 100,
      band: 'LOW_SAMPLE',
      hasSelection: true,
    },
    {
      zoneId: 'zone-b',
      comparisonCount: 1,
      selectionCount: 0,
      selectionRatePercent: 0,
      band: 'LOW_SAMPLE',
      hasSelection: false,
    },
  ],
};
/** Copied from the example in the backend's worldcup-personal-history-api.md. */
export const historyRecord = {
  page: 1,
  pageSize: 4,
  totalCount: 1,
  totalPages: 1,
  items: [
    {
      selectedAt: '2026-12-11T03:00:00Z',
      matchType: 'CROSS_ZONE',
      left: {
        complexId: 'complex-a',
        name: '왼쪽 단지',
        zoneId: 'zone-a',
        zoneName: '왼쪽 권역',
        cityName: '강남구',
      },
      right: {
        complexId: 'complex-b',
        name: '오른쪽 단지',
        zoneId: 'zone-b',
        zoneName: '오른쪽 권역',
        cityName: '분당구',
      },
      selectedComplexId: 'complex-a',
      consensus: {
        state: 'VISIBLE',
        selectedPercent: 82,
        validVoteCount: 11,
      },
    },
  ],
};

/** Copied from the example in the backend's worldcup-my-record-api.md. */
export const myRecordRecord = {
  displayName: '익명의 벚나무',
  displayNumber: '0234',
  totalCompletedRounds: 139,
  todayCompletedRounds: 19,
  todayRemainingRounds: 41,
  nextScheduledAt: '2026-12-26T09:00:00Z',
  latestSixtyRoundResultDate: '2026-12-25',
};
/** What the development server answered without a cookie on 2026-12-26. */
export const firstVisitRecord = {
  displayName: null,
  displayNumber: null,
  totalCompletedRounds: 0,
  todayCompletedRounds: 0,
  todayRemainingRounds: 60,
  nextScheduledAt: '2026-12-26T15:00:00Z',
  latestSixtyRoundResultDate: null,
};
