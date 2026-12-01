import { useId, type ReactNode } from 'react';
import type {
  WeeklyReportCollectingZone,
  WeeklyReportDetail,
  WeeklyReportZoneChange,
} from './contracts';
import { ReportIcon } from './report-icon';

const count = new Intl.NumberFormat('ko-KR');
// 권역 급지는 한 자리, 구 평균 급지는 최대 두 자리까지 내려온다.
const tier = new Intl.NumberFormat('ko-KR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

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

function ReportGrade({ value }: { value?: number }) {
  const grade = value === undefined ? undefined : Math.floor(value);
  const icon =
    grade === undefined
      ? 'grade-collecting'
      : grade === 1
        ? 'grade-one'
        : grade === 2 || grade === 3
          ? 'grade-dark'
          : 'grade-light';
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
        tier.format(value)
      )}
    </span>
  );
}

function TierChange({ before, after }: { before: number; after: number }) {
  return (
    <span className="weekly-report__caption">
      {tier.format(before)} → {tier.format(after)}
    </span>
  );
}

export function CollectingZones({
  zones,
  onSelectZone,
}: {
  zones: WeeklyReportCollectingZone[];
  onSelectZone?: (id: string) => void;
}) {
  return (
    <ReportSection
      title="표를 모으는 중"
      empty={zones.length === 0 ? '표를 모으는 권역이 아직 없어요.' : undefined}
    >
      {zones.map((zone) => (
        <ReportRow
          key={zone.zoneId}
          name={zone.zoneName}
          context={zone.cityName}
          onSelect={onSelectZone && (() => onSelectZone(zone.zoneId))}
        >
          <span className="weekly-report__conditions">
            <span>
              <span>유효표</span>
              <span>
                {count.format(zone.validVoteCount)} /{' '}
                {count.format(zone.requiredValidVoteCount)}표
              </span>
            </span>
            <span>
              <span>참여자</span>
              <span>
                {count.format(zone.participantCount)} /{' '}
                {count.format(zone.requiredParticipantCount)}명
              </span>
            </span>
            <span>
              <span>권역 간 유효표</span>
              <span>
                {count.format(zone.crossZoneVoteCount)} /{' '}
                {count.format(zone.requiredCrossZoneVoteCount)}표
              </span>
            </span>
          </span>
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
            context={`${zone.cityName} · ${Math.floor(zone.upperGradeBoundary)}급지까지 ${tier.format(zone.distance)}`}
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
              />
              <ReportGrade value={city.currentAverageTier} />
            </ReportRow>
          ))}
        </ReportSection>
      )}
    </>
  );
}
