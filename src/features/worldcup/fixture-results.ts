import type { Metric, SixtyResult, ThirtyResult } from './api/contracts';
import { PERSONALITY } from './results/personality';

/** Fixed and past, so example results never pass for those of a real day. */
export const FIXTURE_DATE = '2026-11-20';
const thirty: ThirtyResult = {
  date: FIXTURE_DATE,
  resultRounds: 30,
  selectedRounds: 25,
  skippedRounds: 5,
  comparableRounds: 23,
  alignedRounds: 17,
  differentRounds: 6,
  sameZoneRounds: 2,
  sameTierRounds: 0,
  missingInitialTierRounds: 0,
  state: 'READY',
  tendency: 'ALIGNED',
  alignedPercent: 73.9,
  headline: '이번에는 급지 순서와 같은 쪽을 주로 골랐어요',
};
const incomparable = {
  comparableRounds: 0,
  alignedRounds: 0,
  differentRounds: 0,
  tendency: null,
  alignedPercent: null,
} as const;
/** One result for each shape of the thirty-round card. */
export const THIRTY_RESULTS = {
  r30: thirty,
  'r30-mixed': {
    ...thirty,
    selectedRounds: 26,
    skippedRounds: 4,
    comparableRounds: 19,
    alignedRounds: 9,
    differentRounds: 10,
    sameZoneRounds: 6,
    sameTierRounds: 1,
    tendency: 'MIXED',
    alignedPercent: 47.4,
  },
  'r30-different': {
    ...thirty,
    selectedRounds: 26,
    skippedRounds: 4,
    comparableRounds: 18,
    alignedRounds: 2,
    differentRounds: 16,
    sameZoneRounds: 7,
    sameTierRounds: 1,
    tendency: 'DIFFERENT',
    alignedPercent: 11.1,
  },
  'r30-few': {
    ...thirty,
    ...incomparable,
    selectedRounds: 23,
    skippedRounds: 7,
    comparableRounds: 8,
    alignedRounds: 5,
    differentRounds: 3,
    sameZoneRounds: 9,
    sameTierRounds: 6,
    state: 'INSUFFICIENT',
  },
  'r30-no-comparable': {
    ...thirty,
    ...incomparable,
    selectedRounds: 23,
    skippedRounds: 7,
    sameZoneRounds: 15,
    sameTierRounds: 8,
    state: 'NO_COMPARABLE',
  },
  'r30-skipped': {
    ...thirty,
    ...incomparable,
    selectedRounds: 0,
    skippedRounds: 30,
    sameZoneRounds: 0,
    state: 'ALL_SKIPPED',
  },
} satisfies Record<string, ThirtyResult>;

const NAMES = ['LOCATION', 'NEW_BUILD', 'LARGE_COMPLEX', 'VALUE'] as const;
/** `null`: too few rounds. */
type Percents = [number, ...(number | null)[]];
function sixty(
  type: SixtyResult['representativeType'],
  percents: Percents | [],
  strength: SixtyResult['strength'] = 'CLEAR',
): SixtyResult {
  const counted = (eligibleRounds: number, percent: number) => ({
    eligibleRounds,
    supportingRounds: Math.round((eligibleRounds * percent) / 100),
  });
  const measured = (i: number) => {
    const percent = percents[i];
    return percent == null ? counted(type ? 3 : 0, 67) : counted(24, percent);
  };
  const met = type ? 20 : 0;
  const seoul = type === 'SEOUL' ? 80 : type === 'METRO_AREA' ? 20 : 50;
  return {
    date: FIXTURE_DATE,
    resultRounds: 60,
    selectedRounds: type ? 52 : 0,
    skippedRounds: type ? 8 : 60,
    representativeType: type,
    representativeLabel: type && PERSONALITY[type].label,
    strength: type && strength,
    headline: type
      ? `${PERSONALITY[type].label}에 가까워요`
      : '오늘은 유형을 계산할 만한 선택이 없어요',
    shareImageAvailable: !!type,
    types: [
      // Fewer than its metric: here the higher tier has to cost something.
      { type: 'LOCATION', ...counted(type ? 18 : 0, percents[0] ?? 0) },
      { type: 'NEW_BUILD', ...measured(1) },
      { type: 'LARGE_COMPLEX', ...measured(2) },
      { type: 'HIDDEN_VALUE', ...measured(3) },
      { type: 'SEOUL', ...counted(met, seoul) },
      { type: 'METRO_AREA', ...counted(met, 100 - seoul) },
    ],
    metrics: NAMES.map((metric, i): Metric => {
      const percent = percents[i] ?? null;
      return {
        metric,
        ...measured(i),
        minimumRounds: metric === 'LOCATION' ? 10 : 5,
        state: percent === null ? 'INSUFFICIENT' : 'READY',
        percent,
      };
    }),
  };
}
/** One result for each type, one that is not clear yet and one without a type. */
export const SIXTY_RESULTS = {
  r60: sixty('LOCATION', [80, 62.5, 50, null]),
  'r60-new-build': sixty('NEW_BUILD', [53, 80, 45, 33]),
  'r60-large-complex': sixty('LARGE_COMPLEX', [66, 21, 100, 83]),
  'r60-hidden-value': sixty('HIDDEN_VALUE', [63, 57, 69, 86]),
  'r60-seoul': sixty('SEOUL', [50, 53, 29, 57]),
  'r60-metro-area': sixty('METRO_AREA', [51, 69, 50, 50]),
  'r60-early': sixty('NEW_BUILD', [50, null, null, null], 'EARLY'),
  none: sixty(null, []),
} satisfies Record<string, SixtyResult>;
