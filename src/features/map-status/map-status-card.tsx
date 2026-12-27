import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { BottomSheet } from '../../components/app-shell/bottom-sheet';
import { Button, useDelayedFlag } from '../../components/ui';
import initialIcon from './assets/basis-initial.svg';
import voteIcon from './assets/basis-vote.svg';
import calendarIcon from './assets/calendar.svg';
import chevronIcon from './assets/chevron-down.svg';
import type { MapStatus } from './validation';
import { MapVoteEntry } from './map-vote-entry';
import './map-status-card.css';

export type MapStatusCardProps = {
  basis: 'initial' | 'vote';
  data?: MapStatus;
  phase: 'loading' | 'ready' | 'error' | 'refreshing' | 'refresh-error';
  onRetry: () => void;
  /** Narrow desktop: collapse to the one-line Figma Map/Status Chip. */
  chip?: boolean;
  /** A phone: the chip opens the details in a sheet instead of a popover. */
  sheet?: boolean;
  /** Opens the worldcup from the Map/Vote Button below the card. */
  onVote?: (origin: HTMLElement) => void;
};

const number = new Intl.NumberFormat('ko-KR');

const phaseMessage = {
  loading: '불러오는 중',
  ready: '',
  error: '지도 상태를 불러오지 못했어요',
  refreshing: '갱신 중',
  'refresh-error': '마지막으로 불러온 정보 · 갱신 실패',
} satisfies Record<MapStatusCardProps['phase'], string>;

const MINUTE = 60_000;

/**
 * Relative time to a future reservation: whole minutes rounded up, then whole
 * hours, then whole days. Null once the reservation is reached, so a past
 * reservation never shows a negative or zero countdown.
 */
function reservationCountdown(remaining: number): string | null {
  if (!(remaining > 0)) return null;
  const minutes = Math.ceil(remaining / MINUTE);
  if (minutes < 60) return `${minutes}분 뒤`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 뒤`;
  return `${Math.floor(minutes / (24 * 60))}일 뒤`;
}

const koreanClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

function koreanParts(time: number) {
  const parts = koreanClock.formatToParts(new Date(time));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((x) => x.type === type)?.value);
  const [year, month, date] = [part('year'), part('month'), part('day')];
  return {
    day: Date.UTC(year, month - 1, date) / 86_400_000,
    month,
    date,
    hour: part('hour'),
    minute: part('minute'),
  };
}

/** Figma Map/Status Popover: the aggregation's date in KST, `11월 10일`. */
function CompletedDate({ instant }: { instant: string }) {
  const { month, date } = koreanParts(Date.parse(instant));
  return <time dateTime={instant}>{`${month}월 ${date}일`}</time>;
}

/**
 * Figma Map/Status Card time in KST: `오후 9시` today, `내일 오후 9시`
 * tomorrow, `12월 14일 오후 9시` otherwise; minutes only off the hour. The
 * popover also names today: `오늘 오후 9시`.
 */
function reservationTime(deadline: number, now: number) {
  const at = koreanParts(deadline);
  const days = at.day - koreanParts(now).day;
  const day =
    days === 0 ? '' : days === 1 ? '내일 ' : `${at.month}월 ${at.date}일 `;
  const period = at.hour < 12 ? '오전' : '오후';
  const hour = at.hour % 12 || 12;
  const minute = at.minute ? `:${String(at.minute).padStart(2, '0')}` : '시';
  return { today: days === 0, time: `${day}${period} ${hour}${minute}` };
}

type Countdown = {
  elapsed: boolean;
  label: string | null;
  today: boolean;
  time: string;
};
const ELAPSED = '\u0000elapsed';
const SEPARATOR = '\u0001';

const DAY = 24 * 60 * MINUTE;
// Korea has no daylight saving time, so KST is always UTC+9.
const KST_OFFSET = 9 * 60 * MINUTE;

/** Time until the next 00:00 KST, when the reservation's day word changes. */
function untilKoreanMidnight(now: number) {
  return DAY - ((now + KST_OFFSET) % DAY);
}

/**
 * Re-reads the clock at each minute boundary of the remaining time (where the
 * label can change) and when the tab becomes visible, since background tabs
 * throttle timers. After the reservation passes, the badge no longer changes
 * but the day word does, so it keeps waking at each KST midnight.
 */
function useReservationCountdown(instant?: string | null): Countdown {
  const deadline = instant ? Date.parse(instant) : NaN;
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!Number.isFinite(deadline)) return () => {};
      let timer: ReturnType<typeof setTimeout>;
      function delay() {
        const now = Date.now();
        const remaining = deadline - now;
        return remaining > 0
          ? remaining % MINUTE || MINUTE
          : untilKoreanMidnight(now);
      }
      function tick() {
        notify();
        timer = setTimeout(tick, delay());
      }
      timer = setTimeout(tick, delay());
      document.addEventListener('visibilitychange', notify);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', notify);
      };
    },
    [deadline],
  );
  // One string snapshot, so the card re-renders only when the badge or the
  // day word (오늘 → 내일 at midnight KST) actually changes.
  const snapshot = useSyncExternalStore(
    subscribe,
    () => {
      if (!Number.isFinite(deadline)) return '';
      const now = Date.now();
      const { today, time } = reservationTime(deadline, now);
      return [
        reservationCountdown(deadline - now) ?? ELAPSED,
        time,
        today ? 'today' : '',
      ].join(SEPARATOR);
    },
    () => '',
  );
  const [label = '', time = '', today] = snapshot.split(SEPARATOR);
  return {
    elapsed: label === ELAPSED,
    label: label && label !== ELAPSED ? label : null,
    today: today === 'today',
    time,
  };
}

function Reservation({
  instant,
  countdown: { elapsed, label, today, time },
  detailed = false,
}: {
  instant: string | null;
  countdown: Countdown;
  /** The popover's line: names today and adds the countdown badge. */
  detailed?: boolean;
}) {
  return (
    <span className="map-status-line map-status-reservation">
      <img src={calendarIcon} alt="" />
      {instant ? (
        <span>
          다음 업데이트{' '}
          <strong>
            <time dateTime={instant}>
              {detailed && today ? `오늘 ${time}` : time}
            </time>
          </strong>
        </span>
      ) : (
        <span>예정된 업데이트 없음</span>
      )}
      {detailed && instant && label && (
        <span className="map-status-reservation-badge">{label}</span>
      )}
      {elapsed && (
        <span className="map-status-reservation-note">예약 시각 경과</span>
      )}
    </span>
  );
}

function Distribution({
  segments,
  total,
}: {
  segments: MapStatus['initialGradeCounts'];
  total: number;
}) {
  return (
    <span className="map-status-distribution" aria-hidden="true">
      {segments.map(({ grade, count }) => (
        <span
          key={grade}
          data-grade={grade}
          style={{ flexBasis: total ? `${(count / total) * 100}%` : '0%' }}
        />
      ))}
    </span>
  );
}

function Metric({
  label,
  count,
  unit,
}: {
  label: string;
  count: number;
  unit: string;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{number.format(count)}</strong>
        {unit}
      </dd>
    </div>
  );
}

function Detail({
  label,
  description,
  count,
  active = false,
}: {
  label: string;
  description?: string;
  count: number;
  active?: boolean;
}) {
  return (
    <div className="map-status-detail" data-active={active}>
      <dt>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </dt>
      <dd>{number.format(count)}곳</dd>
    </div>
  );
}

export function MapStatusCard({
  basis,
  data,
  phase,
  onRetry,
  sheet = false,
  chip = sheet,
  onVote,
}: MapStatusCardProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const panelId = useId();
  const titleId = useId();
  const vote = basis === 'vote';
  const basisLabel = vote ? '민심 급지' : '초기 급지';
  const countdown = useReservationCountdown(
    vote ? data?.nextScheduledAt : null,
  );
  const grades = [...(data?.initialGradeCounts ?? [])].sort(
    (a, b) => a.grade - b.grade,
  );
  const segments =
    vote && data ? [{ grade: 0, count: data.voteBasedZoneCount }] : grades;
  const busy = phase === 'loading' || phase === 'refreshing';
  // Short loads and refreshes keep the line empty instead of flashing text.
  const slow = useDelayedFlag(busy);
  const message = busy && !slow ? '' : phaseMessage[phase];
  const canRetry = phase === 'error' || phase === 'refresh-error';
  // The chip only names the basis. Without any data it says why instead; the
  // popover has the full message and retry.
  const chipMessage =
    !chip || data ? '' : phase === 'error' ? '불러오지 못했어요' : message;
  const retry = canRetry && (
    <Button
      variant="Subtle"
      className="map-status-retry"
      onClick={() => {
        // The button goes away.
        (sheet ? panel : trigger).current?.focus();
        onRetry();
      }}
    >
      다시 불러오기
    </Button>
  );

  const details = (
    <>
      <header className="map-status-panel-header">
        <h2 id={titleId}>{basisLabel} 상태</h2>
        {vote && data && (
          <span>
            {data.lastCompletedAt ? (
              <>
                <CompletedDate instant={data.lastCompletedAt} /> 기준
              </>
            ) : (
              '아직 집계 전이에요'
            )}
          </span>
        )}
      </header>
      {data && (
        <>
          {vote && (
            <dl className="map-status-metrics">
              <Metric
                label="참여한 사람"
                count={data.participantCount}
                unit="명"
              />
              <Metric label="모인 표" count={data.validVoteCount} unit="표" />
            </dl>
          )}
          <Distribution segments={segments} total={data.zoneCount} />
          {!vote && (
            <ul
              className="map-status-grades"
              role="list"
              aria-label="초기 급지별 권역 수"
            >
              {grades.map(({ grade, count }) => (
                <li key={grade} data-grade={grade}>
                  <span>{grade}급지</span>
                  <strong>{number.format(count)}곳</strong>
                </li>
              ))}
            </ul>
          )}
          <dl className="map-status-details">
            {vote ? (
              <>
                <Detail
                  label="민심 급지"
                  description="표가 충분히 모여 급지가 나온 곳"
                  count={data.voteBasedZoneCount}
                  active
                />
                <Detail label="모으는 중" count={data.collectingZoneCount} />
              </>
            ) : (
              <Detail
                label="초기 급지 없음"
                count={data.missingInitialTierZoneCount}
              />
            )}
          </dl>
          {vote && (
            <footer>
              <Reservation
                instant={data.nextScheduledAt}
                countdown={countdown}
                detailed
              />
            </footer>
          )}
        </>
      )}
      {message && <p className="map-status-panel-message">{message}</p>}
      {retry}
    </>
  );

  const dismissOnEscape = useCallback((event: KeyboardEvent) => {
    if (
      event.key !== 'Escape' ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229
    ) {
      return;
    }
    event.preventDefault();
    setOpen(false);
    trigger.current?.focus();
  }, []);

  useEffect(() => {
    // The sheet closes itself.
    if (!open || sheet) return;
    function dismissOutside(event: MouseEvent) {
      if (root.current && !event.composedPath().includes(root.current)) {
        setOpen(false);
      }
    }
    document.addEventListener('click', dismissOutside, true);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('click', dismissOutside, true);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [open, sheet, dismissOnEscape]);

  return (
    <>
      <div
        ref={root}
        className="map-status"
        data-chip={chip || undefined}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (open) dismissOnEscape(event.nativeEvent);
        }}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
      >
        <div className="map-status-summary">
          <button
            ref={trigger}
            className="map-status-trigger"
            type="button"
            aria-label={`${basisLabel} 지도 상태`}
            aria-describedby={
              data && !chip
                ? [vote && `${panelId}-participation`, `${panelId}-summary`]
                    .filter(Boolean)
                    .join(' ')
                : undefined
            }
            aria-controls={sheet ? undefined : panelId}
            aria-expanded={open}
            aria-haspopup={sheet ? 'dialog' : undefined}
            onClick={(event) => {
              // Safari leaves the focus elsewhere; the sheet gives it back here.
              if (sheet) event.currentTarget.focus();
              setOpen(!open);
            }}
          >
            <span className="map-status-line">
              <img src={vote ? voteIcon : initialIcon} alt="" />
              {chip ? (
                <span>{chipMessage || basisLabel}</span>
              ) : vote && data ? (
                <span id={`${panelId}-participation`}>
                  <strong>{number.format(data.participantCount)}</strong>명 참여
                  · <strong>{number.format(data.validVoteCount)}</strong>표
                </span>
              ) : (
                <strong>{basisLabel} 기준</strong>
              )}
              <img className="map-status-chevron" src={chevronIcon} alt="" />
            </span>
            {data && !chip && (
              <span
                id={`${panelId}-summary`}
                className="map-status-summary-values"
              >
                <span>
                  {basisLabel}{' '}
                  <strong>
                    {number.format(
                      vote
                        ? data.voteBasedZoneCount
                        : data.initialTierZoneCount,
                    )}
                  </strong>{' '}
                  / {number.format(data.zoneCount)}곳
                </span>
                <Distribution segments={segments} total={data.zoneCount} />
                {vote && (
                  <Reservation
                    instant={data.nextScheduledAt}
                    countdown={countdown}
                  />
                )}
              </span>
            )}
          </button>
          <div
            className={chip ? 'sr-only' : 'map-status-message'}
            role="status"
          >
            {message}
          </div>
          {!open && !chip && retry}
        </div>

        {!sheet && (
          <section
            className="map-status-panel"
            id={panelId}
            aria-labelledby={titleId}
            aria-busy={busy}
            hidden={!open}
            tabIndex={0}
          >
            {open && details}
          </section>
        )}
        {onVote && (
          <MapVoteEntry
            onVote={(origin) => {
              setOpen(false);
              onVote(origin);
            }}
          />
        )}
      </div>
      {sheet && open && (
        <BottomSheet
          label={`${basisLabel} 상태`}
          onClose={() => setOpen(false)}
        >
          <div className="map-status map-status-sheet">
            <section
              ref={panel}
              className="map-status-panel"
              aria-labelledby={titleId}
              aria-busy={busy}
              tabIndex={-1}
            >
              {details}
            </section>
          </div>
        </BottomSheet>
      )}
    </>
  );
}
