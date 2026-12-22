import { useId, type ReactNode } from 'react';
import type { MapStatus } from '../map-status/validation';
import type {
  WeeklyReportCollectingZone,
  WeeklyReportDetail,
  WeeklyReportZoneChange,
} from './contracts';
import { VoteProgress } from '../../components/ui';
import { ReportIcon } from './report-icon';
import { formatTier, tierGrade } from '../../components/ui/tier';

const count = new Intl.NumberFormat('ko-KR');
// 권역 급지는 앱 공통 규칙대로 둘째 자리부터 버린 한 자리(디자인 1-2, `formatTier`).
// 구 평균 급지와 경계까지 거리는 서버의 소수 둘째 자리까지 보인다 (1-2 예외, 디자이너 확인 대기).
const precise = new Intl.NumberFormat('ko-KR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});
type TierFormat = (value: number) => string;
const average: TierFormat = (value) => precise.format(value);

export function ReportStats({ report }: { report: WeeklyReportDetail }) {
  return (
    <dl className="weekly-report__stats">
      <div>
        <dt>참여한 사람</dt>
        <dd>
          {count.format(report.participantCount)}
          <small>명</small>
        </dd>
      </div>
      <div>
        <dt>모인 표</dt>
        <dd>
          {count.format(report.validVoteCount)}
          <small>표</small>
        </dd>
      </div>
      <div>
        <dt>급지 바뀐 곳</dt>
        <dd>
          {report.changedGradeZoneCount === null ? (
            <small>비교 대상 없음</small>
          ) : (
            <>
              {count.format(report.changedGradeZoneCount)}
              <small>곳</small>
            </>
          )}
        </dd>
      </div>
    </dl>
  );
}

/** Current totals from the map status, shown until a first report exists. */
export function ProgressStats({ status }: { status: MapStatus }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="weekly-report__progress">
      <h3 id={id}>지금까지</h3>
      <dl className="weekly-report__stats">
        <div>
          <dt>참여한 사람</dt>
          <dd>
            {count.format(status.participantCount)}
            <small>명</small>
          </dd>
        </div>
        <div>
          <dt>모인 표</dt>
          <dd>
            {count.format(status.validVoteCount)}
            <small>표</small>
          </dd>
        </div>
        <div>
          <dt>민심 급지 나온 곳</dt>
          <dd>
            {count.format(status.voteBasedZoneCount)}
            <small>곳</small>
          </dd>
        </div>
      </dl>
    </section>
  );
}

function ReportSection({
  title,
  empty,
  children,
}: {
  title: string;
  empty?: string;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="weekly-report__section">
      <h3 id={id}>{title}</h3>
      {empty ? (
        <p className="weekly-report__empty">{empty}</p>
      ) : (
        <ul>{children}</ul>
      )}
    </section>
  );
}

function ReportRow({
  name,
  context,
  rank,
  onSelect,
  children,
}: {
  name: string;
  context: string;
  rank?: number;
  onSelect?: () => void;
  children?: ReactNode;
}) {
  const content = (
    <>
      {rank !== undefined && (
        <span className="weekly-report__rank" data-top={rank <= 3}>
          {rank}
        </span>
      )}
      <span className="weekly-report__name">
        <strong>{name}</strong>
        <small>{context}</small>
      </span>
      {children}
    </>
  );
  return (
    <li>
      {onSelect ? (
        <button type="button" className="weekly-report__row" onClick={onSelect}>
          {content}
        </button>
      ) : (
        <div className="weekly-report__row">{content}</div>
      )}
    </li>
  );
}

function ReportGrade({
  value,
  format = formatTier,
}: {
  value?: number;
  format?: TierFormat;
}) {
  const grade = value === undefined ? undefined : tierGrade(value);
  const icon = grade === undefined ? 'grade-collecting' : 'grade-dark';
  return (
    <span
      className={
        value === undefined
          ? 'weekly-report__grade'
          : 'ui-grade weekly-report__grade'
      }
      data-grade={grade}
    >
      <ReportIcon name={icon} />
      {value === undefined ? (
        <span aria-label="민심 급지 수집 중">—</span>
      ) : (
        format(value)
      )}
    </span>
  );
}

function TierChange({
  before,
  after,
  format = formatTier,
}: {
  before: number;
  after: number;
  format?: TierFormat;
}) {
  return (
    <span className="weekly-report__caption">
      {format(before)} → {format(after)}
    </span>
  );
}

export function CollectingZones({
  title = '표를 모으는 중',
  zones,
  onSelectZone,
}: {
  title?: string;
  zones: WeeklyReportCollectingZone[];
  onSelectZone?: (id: string) => void;
}) {
  return (
    <ReportSection
      title={title}
      empty={zones.length === 0 ? '표를 모으는 권역이 아직 없어요.' : undefined}
    >
      {zones.map((zone) => (
        <ReportRow
          key={zone.zoneId}
          name={zone.zoneName}
          context={zone.cityName}
          onSelect={onSelectZone && (() => onSelectZone(zone.zoneId))}
        >
          <VoteProgress
            showLabel
            conditions={[
              {
                label: '유효표',
                count: zone.validVoteCount,
                required: zone.requiredValidVoteCount,
                unit: '표',
              },
              {
                label: '참여자',
                count: zone.participantCount,
                required: zone.requiredParticipantCount,
                unit: '명',
              },
              {
                label: '권역 간 유효표',
                count: zone.crossZoneVoteCount,
                required: zone.requiredCrossZoneVoteCount,
                unit: '표',
              },
            ]}
          />
          <ReportGrade />
        </ReportRow>
      ))}
    </ReportSection>
  );
}

export function ReportSections({
  report,
  onSelectZone,
  onSelectCity,
}: {
  report: WeeklyReportDetail;
  onSelectZone?: (id: string) => void;
  onSelectCity?: (id: string) => void;
}) {
  const firstReport = report.changedGradeZoneCount === null;
  const movementSections: {
    title: string;
    zones: WeeklyReportZoneChange[];
    empty: string;
  }[] = [
    {
      title: '많이 올라간 권역',
      zones: report.risenZones,
      empty: '올라간 권역이 없어요.',
    },
    {
      title: '많이 내려간 권역',
      zones: report.fallenZones,
      empty: '내려간 권역이 없어요.',
    },
  ];
  return (
    <>
      {!firstReport &&
        movementSections.map(({ title, zones, empty }) => (
          <ReportSection
            key={title}
            title={title}
            empty={zones.length === 0 ? empty : undefined}
          >
            {zones.map((zone, index) => (
              <ReportRow
                key={zone.zoneId}
                name={zone.zoneName}
                context={zone.cityName}
                rank={index + 1}
                onSelect={onSelectZone && (() => onSelectZone(zone.zoneId))}
              >
                <TierChange
                  before={zone.previousTier}
                  after={zone.currentTier}
                />
                <ReportGrade value={zone.currentTier} />
              </ReportRow>
            ))}
          </ReportSection>
        ))}
      <ReportSection
        title="급지가 바뀌기 직전인 권역"
        empty={
          report.nearBoundaryZones.length === 0
            ? '급지 경계에 가까운 권역이 없어요.'
            : undefined
        }
      >
        {report.nearBoundaryZones.map((zone) => (
          <ReportRow
            key={zone.zoneId}
            name={zone.zoneName}
            context={`${zone.cityName} · ${Math.floor(zone.upperGradeBoundary)}급지까지 ${precise.format(zone.distance)}`}
            onSelect={onSelectZone && (() => onSelectZone(zone.zoneId))}
          >
            <ReportGrade value={zone.currentTier} />
          </ReportRow>
        ))}
      </ReportSection>
      <CollectingZones
        zones={report.collectingZones}
        onSelectZone={onSelectZone}
      />
      {!firstReport && (
        <ReportSection
          title="구별로 보면"
          empty={
            report.cityChanges.length === 0
              ? '평균 민심 급지가 바뀐 구가 없어요.'
              : undefined
          }
        >
          {report.cityChanges.map((city) => (
            <ReportRow
              key={city.cityId}
              name={city.cityName}
              context={`${city.regionName} · 비교 권역 ${count.format(city.comparedZoneCount)}곳`}
              onSelect={onSelectCity && (() => onSelectCity(city.cityId))}
            >
              <TierChange
                before={city.previousAverageTier}
                after={city.currentAverageTier}
                format={average}
              />
              <ReportGrade value={city.currentAverageTier} format={average} />
            </ReportRow>
          ))}
        </ReportSection>
      )}
    </>
  );
}
