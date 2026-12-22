import { daysUntil, formatRelease, formatReleaseDay } from './release-date';
import { ReportIcon } from './report-icon';

/** Figma `1192:8653`: what the first report is and when it is expected. */
export function FirstReportNotice({
  expectedReleaseAt,
  now,
}: {
  expectedReleaseAt: string;
  now: number;
}) {
  const left = daysUntil(expectedReleaseAt, now);
  return (
    <div className="weekly-report__first" role="status">
      <p className="weekly-report__first-label">
        <ReportIcon name="report" />첫 리포트
      </p>
      <p className="weekly-report__first-title">첫 리포트를 준비하고 있어요</p>
      <p className="weekly-report__first-text">
        표가 충분히 모이면 7일마다 권역별 급지 흐름을 정리해 올려요.
      </p>
      <p className="weekly-report__release">
        <span>공개 예정</span>
        <time dateTime={expectedReleaseAt}>
          {formatRelease(expectedReleaseAt)}
        </time>
        {left && <span className="weekly-report__days">{left}</span>}
      </p>
    </div>
  );
}

/** Figma `1192:9025`. `first` has no older report to fall back on. */
export function DelayedNotice({
  expectedReleaseAt,
  first,
}: {
  expectedReleaseAt: string;
  first: boolean;
}) {
  return (
    <div className="weekly-report__delayed" role="status">
      <ReportIcon name="info" />
      <div>
        <p className="weekly-report__delayed-title">
          {first
            ? '첫 리포트가'
            : `${formatReleaseDay(expectedReleaseAt)} 리포트가`}{' '}
          늦어지고 있어요
        </p>
        <p className="weekly-report__delayed-text">
          {first
            ? '집계가 끝나면 바로 올려 드릴게요.'
            : '집계가 끝나면 바로 바꿔 드릴게요. 그동안 지난 리포트를 보여 드려요.'}
        </p>
      </div>
    </div>
  );
}
