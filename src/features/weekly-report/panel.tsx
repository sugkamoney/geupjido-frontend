import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { Button } from '../../components/ui';
import { mapStatusQueryOptions } from '../map-status/query';
import { useWeeklyReportDetail, useWeeklyReportList } from './query';
import { DelayedNotice, FirstReportNotice } from './release-notice';
import { formatRelease } from './release-date';
import {
  CollectingZones,
  ProgressStats,
  ReportSections,
  ReportStats,
} from './report-content';
import { ReportIcon } from './report-icon';
import { useReleaseDelay } from './use-release-delay';
import './panel.css';

export type WeeklyReportPanelProps = {
  onSelectZone?: (zoneId: string) => void;
  onSelectCity?: (cityId: string) => void;
  /** Receives the trigger so a host modal can return focus to it. */
  onCompare?: (origin: HTMLElement) => void;
};

const reportDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
});

function Retry({
  label,
  pending,
  onRetry,
}: {
  label: '목록' | '상세';
  pending: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="weekly-report__notice">
      <p role="alert">
        {label === '목록' ? '리포트 목록을' : '리포트 상세를'} 불러오지
        못했어요.
      </p>
      <Button variant="Subtle" disabled={pending} onClick={onRetry}>
        {label} 다시 시도
      </Button>
    </div>
  );
}

function WeekButton({
  direction,
  targetId,
  onSelect,
}: {
  direction: 'previous' | 'next';
  targetId: number | null;
  onSelect: (id: number) => void;
}) {
  const next = direction === 'next';
  return (
    <button
      className="weekly-report__week-button"
      type="button"
      aria-label={next ? '다음 리포트' : '이전 리포트'}
      aria-disabled={targetId === null}
      data-direction={direction}
      onClick={() => {
        if (targetId !== null) onSelect(targetId);
      }}
    >
      <ReportIcon name={targetId === null ? 'arrow-muted' : 'earlier'} />
    </button>
  );
}

export function WeeklyReportPanel({
  onSelectZone,
  onSelectCity,
  onCompare,
}: WeeklyReportPanelProps) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const listQuery = useWeeklyReportList();
  const list = listQuery.data;
  const latest = list?.reports[0];
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const reportId = selectedId ?? latest?.reportId ?? null;
  const edition = list?.reports.find((report) => report.reportId === reportId);
  const detailQuery = useWeeklyReportDetail(reportId);
  const detail = detailQuery.data;
  const periodEnd = detail?.periodEnd ?? edition?.periodEnd;
  const delayed = useReleaseDelay(
    list,
    listQuery.dataUpdatedAt,
    listQuery.refetch,
  );
  // DELAYED within the grace period looks the same as PREPARING.
  const preparing =
    !delayed && (list?.state === 'PREPARING' || list?.state === 'DELAYED');
  // Only the screen before the first report shows the running totals.
  const beforeFirst = list !== undefined && !latest;
  const statusQuery = useQuery({
    ...mapStatusQueryOptions(),
    enabled: beforeFirst,
  });
  // The first open waits for the list and the latest detail together and then
  // draws the whole panel in one frame, so nothing appears in steps or pushes
  // the body down. Once drawn, later loads (a week switch or a newer latest
  // report) keep the header and navigation and load inside the body. A failed
  // list draws only its retry button, so it does not count as drawn.
  const waiting =
    listQuery.isPending ||
    (beforeFirst && statusQuery.isPending) ||
    (selectedId === null && reportId !== null && detailQuery.isPending);
  const [drawn, setDrawn] = useState(false);
  if (!waiting && list && !drawn) setDrawn(true);
  const firstLoad = waiting && !drawn;

  function selectReport(id: number | null) {
    // On a phone or a low window the panel scrolls, else only the body.
    if (panel.current) panel.current.scrollTop = 0;
    if (body.current) body.current.scrollTop = 0;
    setSelectedId(id);
  }

  return (
    <section
      ref={panel}
      aria-labelledby={titleId}
      className="weekly-report"
      data-scrolled={scrolled || undefined}
      onScroll={(event) => {
        if (event.target === event.currentTarget)
          setScrolled(event.currentTarget.scrollTop > 0);
      }}
    >
      <header className="weekly-report__header">
        <div className="weekly-report__title">
          <h2 id={titleId}>리포트</h2>
          <span>
            <ReportIcon name="basis" />
            민심 급지
          </span>
        </div>

        {!firstLoad && beforeFirst && (
          <>
            {delayed ? (
              <DelayedNotice expectedReleaseAt={list.expectedReleaseAt} first />
            ) : (
              <FirstReportNotice
                expectedReleaseAt={list.expectedReleaseAt}
                now={listQuery.dataUpdatedAt}
              />
            )}
            {statusQuery.data && <ProgressStats status={statusQuery.data} />}
          </>
        )}

        {!firstLoad && latest && preparing && (
          <div className="weekly-report__notice" role="status">
            <p>이번 리포트를 준비하고 있어요.</p>
            <p className="weekly-report__caption">
              공개 예정{' '}
              <time dateTime={list.expectedReleaseAt}>
                {formatRelease(list.expectedReleaseAt)}
              </time>
            </p>
          </div>
        )}

        {!firstLoad && reportId !== null && (
          <nav aria-label="주차 탐색" className="weekly-report__nav">
            <WeekButton
              direction="previous"
              targetId={detail?.previousReportId ?? null}
              onSelect={selectReport}
            />
            <div aria-live="polite">
              <p className="weekly-report__week">
                {periodEnd ? (
                  <>
                    <time dateTime={periodEnd}>
                      {reportDate.format(new Date(periodEnd))}
                    </time>{' '}
                    리포트
                  </>
                ) : (
                  '주간 리포트'
                )}
              </p>
              <p className="weekly-report__caption">
                {edition?.latest && !delayed ? (
                  <>
                    <strong>최신 </strong>
                    7일에 한 번 업데이트
                  </>
                ) : (
                  '지난 리포트'
                )}
              </p>
            </div>
            <WeekButton
              direction="next"
              targetId={detail?.nextReportId ?? null}
              onSelect={selectReport}
            />
          </nav>
        )}

        {!firstLoad && latest && delayed && (
          <DelayedNotice
            expectedReleaseAt={list.expectedReleaseAt}
            first={false}
          />
        )}

        {detail && (
          <>
            <div className="weekly-report__summary">
              <h3>
                <ReportIcon name="sparkle" />
                요약
              </h3>
              <p>{detail.summary}</p>
            </div>
            <ReportStats report={detail} />
          </>
        )}
      </header>

      {firstLoad && (
        <div className="weekly-report__body">
          <p role="status">리포트를 불러오는 중이에요.</p>
        </div>
      )}
      {!firstLoad && (
        <div
          ref={body}
          className="weekly-report__body"
          data-before-first={beforeFirst || undefined}
          tabIndex={list ? 0 : undefined}
          role="group"
          aria-label="리포트 내용"
        >
          {listQuery.isError && (
            <Retry
              label="목록"
              pending={listQuery.isFetching}
              onRetry={() => void listQuery.refetch()}
            />
          )}
          {list && reportId === null && (
            <CollectingZones
              title="곧 민심 급지가 나오는 권역"
              zones={list.collectingZones}
              onSelectZone={onSelectZone}
            />
          )}
          {reportId !== null && detailQuery.isPending && (
            <p role="status">리포트 상세를 불러오는 중이에요.</p>
          )}
          {reportId !== null && detailQuery.isError && (
            <>
              <Retry
                label="상세"
                pending={detailQuery.isFetching}
                onRetry={() => void detailQuery.refetch()}
              />
              {!detail && latest && reportId !== latest.reportId && (
                <Button variant="Subtle" onClick={() => selectReport(null)}>
                  최신 리포트 보기
                </Button>
              )}
            </>
          )}
          {detail && (
            <ReportSections
              report={detail}
              onSelectZone={onSelectZone}
              onSelectCity={onSelectCity}
            />
          )}
          {list && onCompare && (
            <Button
              className="weekly-report__compare"
              variant="Text"
              onClick={(event) => onCompare(event.currentTarget)}
            >
              비교하러 가기
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
