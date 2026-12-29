import type { components } from '../../map-exploration/api/generated';
type Schema = components['schemas'];
/** Deployed OpenAPI omits required/null annotations. Validated refinements follow BE docs. */
export type GameCard = Omit<
  Required<Schema['MatchCard']>,
  'representativeSale' | 'zoneId' | 'regionCode' | 'initialTier'
> & {
  representativeSale: Required<Schema['RepresentativeSale']>;
  /** These three are null in games stored before the server kept them. */
  zoneId: string | null;
  regionCode: string | null;
  initialTier: number | null;
};
export type GameRound = Omit<Required<Schema['Round']>, 'left' | 'right'> & {
  left: GameCard;
  right: GameCard;
};
export type Game = Omit<
  Required<Schema['WorldcupGameResponse']>,
  | 'matchups'
  | 'selections'
  | 'skips'
  | 'nextRoundNumber'
  | 'roundResult'
  | 'tierRangeUsed'
> & {
  matchups: GameRound[];
  selections: Required<Schema['Selection']>[];
  skips: Required<Schema['Skip']>[];
  nextRoundNumber: number | null;
  tierRangeUsed: number | null;
  roundResult:
    | (Omit<Required<Schema['RoundResult']>, 'leftPercent' | 'rightPercent'> & {
        leftPercent: number | null;
        rightPercent: number | null;
      })
    | null;
};
export type Progress = Omit<
  Required<Schema['WorldcupDailyProgressResponse']>,
  'nextMilestone' | 'roundsUntilNextMilestone'
> & {
  /** Both are null once today's 60 rounds are done. */
  nextMilestone: 30 | 60 | null;
  roundsUntilNextMilestone: number | null;
};
export type WorldcupZone = Omit<
  Required<Schema['WorldcupZoneSelectionResponse']>,
  'tier'
> & { tier: number | null };
export type TimelineCandidate = Required<Schema['Candidate']>;
export type LiveTimelineEntry = Omit<
  Required<Schema['Entry']>,
  'left' | 'right'
> & { left: TimelineCandidate; right: TimelineCandidate };
export type LiveTimeline = { items: LiveTimelineEntry[] };
type ThirtySchema = Required<Schema['WorldcupThirtyRoundResultResponse']>;
export type ThirtyResult = Omit<ThirtySchema, 'tendency' | 'alignedPercent'> & {
  tendency: 'ALIGNED' | 'MIXED' | 'DIFFERENT' | null;
  alignedPercent: number | null;
};
export type PersonalityType = Required<Schema['TypeScoreResponse']>['type'];
export type Metric = Omit<Required<Schema['MetricResponse']>, 'percent'> & {
  percent: number | null;
};
/**
 * The rounds that could show a type (n) and those that did (m). They are not the
 * rounds of the metric with the same name. The score is not shown, so not read.
 */
export type TypeRounds = {
  type: PersonalityType;
  eligibleRounds: number;
  supportingRounds: number;
};
export type SixtyResult = Omit<
  Required<Schema['WorldcupSixtyRoundResultResponse']>,
  | 'representativeType'
  | 'representativeLabel'
  | 'strength'
  | 'types'
  | 'metrics'
> & {
  representativeType: PersonalityType | null;
  representativeLabel: string | null;
  strength: 'CLEAR' | 'EARLY' | null;
  types: TypeRounds[];
  metrics: Metric[];
};
/** The server picks `band` before it rounds the percent. Never derive one from the other. */
export type ZoneSelection = Omit<
  Required<Schema['Zone']>,
  'selectionRatePercent'
> & { selectionRatePercent: number | null };
export type SelectionBand = ZoneSelection['band'];
export type HistoryCandidate = Required<Schema['CandidateResponse']>;
/** `consensus` (how many others picked the same) is not shown, so it is not read. */
export type HistoryItem = Omit<
  Required<Schema['WorldcupPersonalHistoryEntry']>,
  'left' | 'right' | 'consensus'
> & { left: HistoryCandidate; right: HistoryCandidate };
export type HistoryPage = Omit<
  Required<Schema['WorldcupPersonalHistoryResponse']>,
  'pageSize' | 'items'
> & { pageSize: 4; items: HistoryItem[] };
/** Name and number are both null until a worldcup starts and sets the cookie. */
export type MyRecord = Omit<
  Required<Schema['WorldcupMyRecordResponse']>,
  | 'displayName'
  | 'displayNumber'
  | 'nextScheduledAt'
  | 'latestSixtyRoundResultDate'
> & {
  displayName: string | null;
  /** Four digits, also with zeros in front. */
  displayNumber: string | null;
  /** Null while the schedule is off. It may just have passed. */
  nextScheduledAt: string | null;
  /** The Korean day of the last finished sixty rounds, a typeless one included. */
  latestSixtyRoundResultDate: string | null;
};
