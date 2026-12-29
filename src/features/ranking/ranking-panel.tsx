import { useLayoutEffect, useRef, useState } from 'react';
import { currentLayout } from '../../components/app-shell/layout';
import {
  Button,
  formatTier,
  GradeChip,
  tierGrade,
  truncateTier,
  VoteProgress,
  useDelayedFlag,
} from '../../components/ui';
import { COLLECTING_VALUE } from '../map-basis/model';
import chevronDown from './assets/chevron-down.svg?no-inline';
import homeHeart from './assets/home-heart.svg?no-inline';
import './ranking-panel.css';

const regions = {
  ALL: '전체',
  SEOUL: '서울',
  GYEONGGI_INCHEON: '경기·인천',
} as const;

const tiers = [
  { tab: 'GRADE_1', grade: 1, label: '1급지' },
  { tab: 'GRADE_2', grade: 2, label: '2급지' },
  { tab: 'GRADE_3', grade: 3, label: '3급지' },
  { tab: 'GRADE_4', grade: 4, label: '4급지' },
  { tab: 'GRADE_5', grade: 5, label: '5급지' },
  { tab: 'COLLECTING', grade: null, label: '모으는 중' },
] as const;

const sorts = [
  { value: 'CURRENT', label: '민심 급지 순' },
  { value: 'RISEN', label: '많이 오른 곳' },
  { value: 'FALLEN', label: '많이 내린 곳' },
] as const;

export type RankingPanelQuery = {
  region: keyof typeof regions;
  tab: (typeof tiers)[number]['tab'];
  sort: (typeof sorts)[number]['value'];
};

type RankingPanelZone = {
  zoneId: string;
  name: string;
  cityName: string;
  regionName: string;
  tier: number | null;
  rank: number | null;
  previousTier: number | null;
  tierDelta: number | null;
  movement: 'UP' | 'DOWN' | 'SAME' | 'NONE';
  validVoteCount: number;
  participantCount: number;
  crossZoneVoteCount: number;
};

export type RankingPanelResult = RankingPanelQuery & {
  gradeCounts: readonly { grade: number; count: number }[];
  collectingCount: number;
  lastCompletedAt: string | null;
  previousCompletedAt: string | null;
  zones: readonly RankingPanelZone[];
};

export type RankingPanelProps = {
  query: RankingPanelQuery;
  result?: RankingPanelResult | null;
  status: 'loading' | 'error' | 'ready';
  onQueryChange: (query: RankingPanelQuery) => void;
  onSelectZone: (zoneId: string) => void;
  onRetry: () => void;
  onRetrySelection?: () => void;
  selectedZoneId?: string | null;
};

const publicationFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

/** "12월 6일 오후 3시"; minutes only off the hour. */
function formatPublication(iso: string): string {
  const { month, day, hour, minute } = Object.fromEntries(
    publicationFormat
      .formatToParts(new Date(iso))
      .map(({ type, value }) => [type, Number(value)]),
  ) as Record<'month' | 'day' | 'hour' | 'minute', number>;
  const clock = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시`;
  return `${month}월 ${day}일 ${clock}${minute ? ` ${minute}분` : ''}`;
}

function RankingMovement({
  zone,
  hasPreviousPublication,
}: {
  zone: RankingPanelZone;
  hasPreviousPublication: boolean;
}) {
  const { movement, tierDelta, previousTier, tier } = zone;
  // 보이는 두 급지(버린 값)의 차이(0.1 단위 정수). 둘 다 있을 때만 계산한다.
  const visibleSteps =
    tier !== null && previousTier !== null
      ? Math.abs(
          Math.round((truncateTier(tier) - truncateTier(previousTier)) * 10),
        )
      : null;
  // 서버가 UP/DOWN이어도 보이는 값이 같으면(2.98 vs 2.91 → 둘 다 2.9) 변동 없음으로 보인다.
  const unchanged = movement === 'SAME' || visibleSteps === 0;
  if (
    (movement === 'UP' || movement === 'DOWN') &&
    tierDelta !== null &&
    !unchanged
  ) {
    const up = movement === 'UP';
    // 이전 급지가 없으면 서버 변동 폭을 버려 쓴다.
    const delta =
      visibleSteps !== null
        ? formatTier(visibleSteps / 10)
        : formatTier(tierDelta);
    return (
      <span
        className="ranking-movement"
        title={
          previousTier === null
            ? undefined
            : `이전 급지 ${formatTier(previousTier)}`
        }
      >
        <span aria-hidden="true">
          {up ? '▲' : '▼'} {delta}
        </span>
        <span className="sr-only">
          {delta} {up ? '상승' : '하락'}
        </span>
      </span>
    );
  }
  if (
    movement === 'NONE' &&
    hasPreviousPublication &&
    previousTier === null &&
    tier !== null
  ) {
    return <span className="ranking-movement">새로</span>;
  }
  return (
    <span className="ranking-movement ranking-movement-muted">
      <span aria-hidden="true">–</span>
      <span className="sr-only">
        {unchanged ? '변동 없음' : '이전 급지 비교 없음'}
      </span>
    </span>
  );
}

function RankingZoneRow({
  zone,
  collecting,
  selected,
  hasPreviousPublication,
  onSelectZone,
}: {
  zone: RankingPanelZone;
  collecting: boolean;
  selected: boolean;
  hasPreviousPublication: boolean;
  onSelectZone: RankingPanelProps['onSelectZone'];
}) {
  return (
    <li>
      <button
        type="button"
        className="ranking-zone"
        data-collecting={collecting || undefined}
        aria-current={selected || undefined}
        onClick={() => onSelectZone(zone.zoneId)}
      >
        {!collecting && (
          <span
            className="ranking-rank"
            data-top={zone.rank !== null && zone.rank <= 3}
            aria-label={zone.rank === null ? '순위 미정' : undefined}
          >
            {zone.rank ?? '–'}
          </span>
        )}
        <span className="ranking-zone-label">
          <span className="ranking-zone-name">{zone.name}</span>
          <span className="ranking-zone-region">
            {zone.cityName || zone.regionName}
          </span>
        </span>
        {!collecting && (
          <RankingMovement
            zone={zone}
            hasPreviousPublication={hasPreviousPublication}
          />
        )}
        {collecting && (
          <VoteProgress
            className="ranking-progress"
            conditions={[
              {
                label: '모인 표',
                count: zone.validVoteCount,
                required: 50,
                unit: '표',
              },
              {
                label: '참여',
                count: zone.participantCount,
                required: 10,
                unit: '명',
              },
              {
                label: '다른 권역과',
                count: zone.crossZoneVoteCount,
                required: 20,
                unit: '표',
              },
            ]}
          />
        )}
        {/* The server's starting tier and rank stay out of a collecting row. */}
        {collecting ? (
          <GradeChip
            className="ranking-grade"
            value={COLLECTING_VALUE}
            aria-label="민심 급지 모으는 중"
          />
        ) : (
          <GradeChip
            className="ranking-grade"
            grade={tierGrade(zone.tier)}
            value={zone.tier === null ? '–' : formatTier(zone.tier)}
            aria-label={
              zone.tier === null ? '급지 미정' : `급지 ${formatTier(zone.tier)}`
            }
          />
        )}
      </button>
    </li>
  );
}

export function RankingPanel({
  query,
  result,
  status,
  onQueryChange,
  onSelectZone,
  onRetry,
  onRetrySelection,
  selectedZoneId,
}: RankingPanelProps) {
  const { region, tab, sort } = query;
  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // On a phone everything under the title scrolls as one, else only the list.
  const scroller = () =>
    currentLayout() === 'mobile' ? panelRef.current : listRef.current;
  useLayoutEffect(() => {
    const scroll = scroller();
    if (scroll) scroll.scrollTop = 0;
  }, [tab]);
  // Sort and region keep the reader's place. The new list may be shorter, or
  // empty while it loads, so hold the scroll height that this place needs.
  const [keptTop, setKeptTop] = useState(0);
  const changeList = (next: RankingPanelQuery) => {
    setKeptTop(scroller()?.scrollTop ?? 0);
    onQueryChange(next);
  };

  const collecting = tab === 'COLLECTING';
  const regionResult = result?.region === region ? result : undefined;
  const matchesQuery = regionResult?.tab === tab && regionResult.sort === sort;
  const loading =
    status === 'loading' || (status === 'ready' && !!result && !matchesQuery);
  // A fast load fills the counts and list without flashing loading text.
  const slowLoading = useDelayedFlag(loading);
  const zones = matchesQuery ? regionResult.zones : [];
  // While another tab or sort loads, the previous rows stay in place, dimmed
  // and out of reach, instead of the list emptying and refilling.
  const staleZones =
    loading && !matchesQuery ? (regionResult?.zones ?? []) : [];
  const stale = staleZones.length > 0;
  // Before the first answer the publication line keeps its height but stays
  // blank, instead of showing generic copy that is swapped a moment later.
  const firstLoad = status === 'loading' && !regionResult;
  const publication = regionResult?.lastCompletedAt;

  return (
    <section
      ref={panelRef}
      className="ranking-panel"
      aria-label="랭킹"
      data-scrolled={scrolled || undefined}
      onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
    >
      <div className="ranking-header">
        <div className="ranking-heading">
          <h2>랭킹</h2>
          <span className="ranking-basis">
            <img src={homeHeart} width={16} height={16} alt="" />
            민심 급지
          </span>
        </div>
        <p className="ranking-description">
          랭킹은 3시간마다 바뀌어요.
          <br />
          {publication ? (
            <>
              최근 반영{' '}
              <time dateTime={publication}>
                {formatPublication(publication)}
              </time>
            </>
          ) : regionResult ? (
            '아직 발표된 랭킹이 없어요.'
          ) : firstLoad ? (
            '\u00a0'
          ) : (
            '업데이트를 꼭 확인해 보세요!'
          )}
        </p>
        <div className="ranking-tabs" role="group" aria-label="급지">
          {tiers.map(({ tab, grade, label }) => {
            const selected = query.tab === tab;
            const count =
              regionResult &&
              (grade === null
                ? regionResult.collectingCount
                : (regionResult.gradeCounts.find((item) => item.grade === grade)
                    ?.count ?? 0));
            return (
              <button
                key={tab}
                type="button"
                className={
                  grade === null ? 'ranking-tab' : 'ranking-tab ui-grade'
                }
                data-grade={grade ?? undefined}
                aria-pressed={selected}
                disabled={count === 0 && !selected}
                onClick={() => {
                  setKeptTop(0);
                  onQueryChange({
                    ...query,
                    tab,
                    sort: tab === 'COLLECTING' ? 'CURRENT' : query.sort,
                  });
                }}
              >
                <span className="ranking-swatch" aria-hidden="true" />
                <span>{label}</span>
                {/* The dash keeps the tab height while the count loads; it
                    is hidden only during a fast load and shows when the load
                    is slow or fails. */}
                <span
                  className="ranking-count"
                  data-pending={count === undefined && loading && !slowLoading}
                >
                  {count ?? '–'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {onRetrySelection && (
        <div className="ranking-status ranking-selection-error">
          <p role="alert">권역 정보를 불러오지 못했어요.</p>
          <Button variant="Outline" onClick={onRetrySelection}>
            권역 다시 시도
          </Button>
        </div>
      )}

      <div className="ranking-scroll" ref={listRef}>
        {keptTop > 0 && (
          <div
            className="ranking-scroll-keep"
            style={{ height: `calc(100% + ${keptTop}px)` }}
            aria-hidden="true"
          />
        )}
        <div className="ranking-controls">
          {!collecting && (
            <div className="ranking-sorts" role="group" aria-label="정렬">
              {sorts.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="ranking-sort"
                  aria-pressed={query.sort === value}
                  onClick={() => changeList({ ...query, sort: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="ranking-region">
            <span aria-hidden="true" className="ranking-region-value">
              {regions[query.region]}
            </span>
            <select
              aria-label="지역"
              value={query.region}
              onChange={(event) =>
                changeList({
                  ...query,
                  region: event.currentTarget
                    .value as RankingPanelQuery['region'],
                })
              }
            >
              {Object.entries(regions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <img src={chevronDown} width={16} height={16} alt="" />
          </div>
        </div>

        {slowLoading && (
          <p className="ranking-status" role="status">
            랭킹을 불러오는 중이에요.
          </p>
        )}
        {status === 'error' && (
          <div className="ranking-status">
            <p role="alert">랭킹을 불러오지 못했어요.</p>
            <Button variant="Outline" onClick={onRetry}>
              다시 시도
            </Button>
          </div>
        )}
        {status === 'ready' && !loading && zones.length === 0 && (
          <p className="ranking-status" role="status">
            조건에 맞는 권역이 없어요.
          </p>
        )}
        {collecting && status === 'ready' && !loading && zones.length > 0 && (
          <p className="ranking-note">
            표와 참여한 사람이 더 모이면 급지가 나와요.
          </p>
        )}
        {(stale ? staleZones : zones).length > 0 &&
          (stale || (status === 'ready' && !loading)) && (
            <ul
              className="ranking-zones"
              role="list"
              aria-label="권역 목록"
              data-stale={stale}
              aria-hidden={stale || undefined}
              inert={stale}
            >
              {(stale ? staleZones : zones).map((zone) => (
                <RankingZoneRow
                  key={zone.zoneId}
                  zone={zone}
                  collecting={
                    stale ? regionResult?.tab === 'COLLECTING' : collecting
                  }
                  selected={selectedZoneId === zone.zoneId}
                  hasPreviousPublication={Boolean(
                    regionResult?.previousCompletedAt,
                  )}
                  onSelectZone={onSelectZone}
                />
              ))}
            </ul>
          )}
      </div>
    </section>
  );
}
