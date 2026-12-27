import { useRef, type ReactNode } from 'react';
import { Button, CloseButton, useDelayedFlag } from '../../../components/ui';
import type { WorldcupApi } from '../api/client';
import type { MyRecord } from '../api/contracts';
import { useRead, useReadClock } from '../use-live-data';
import { avatarLetter, nextUpdateLabel, resultLabel } from './labels';
import './record-panel.css';

const DAILY_LIMIT = 60;
/** My record, in the rail or as the screen of a tab. Everything on it comes from one summary. */
export function RecordPanel({
  api,
  revision,
  onClose,
  onContinue,
  onResult,
  onMap,
}: {
  api: WorldcupApi;
  /** Changes when a worldcup may have added rounds. */
  revision: number;
  /** Without it there is no close button, as in a tab. */
  onClose?: () => void;
  onContinue: (origin: HTMLElement) => void;
  onResult: (origin: HTMLElement) => void;
  /** Without it there is no tile for the selection map. */
  onMap?: (origin: HTMLElement) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const tick = useReadClock();
  // The day word belongs to the moment of the answer, not to a later render.
  const { data, failed, retry } = useRead(
    async (signal) => ({
      record: await api.myRecord(signal),
      now: new Date(),
    }),
    'me',
    `${revision}:${tick}`,
  );
  const slow = useDelayedFlag(!data && !failed);
  const record = data?.record;
  const finished = record?.todayRemainingRounds === 0;
  return (
    <div className="record-panel">
      <header className="record-header">
        {record && (
          <span className="record-avatar" aria-hidden="true">
            {avatarLetter(record.displayName)}
          </span>
        )}
        <div>
          <h2 ref={title} tabIndex={-1}>
            {record ? (record.displayName ?? '익명 방문자') : '내 기록'}
          </h2>
          {record && (
            <p>
              {record.displayNumber
                ? `#${record.displayNumber}, 익명 참여 중`
                : '월드컵을 시작하면 이름이 생겨요'}
            </p>
          )}
        </div>
        {onClose && <CloseButton label="내 기록 닫기" onClick={onClose} />}
      </header>
      {data ? (
        <Summary {...data} onResult={onResult} onMap={onMap} />
      ) : failed ? (
        <div className="record-message">
          <p role="alert">내 기록을 불러오지 못했어요.</p>
          <Button
            variant="Subtle"
            onClick={() => {
              // The button goes away; Escape must still reach the panel.
              title.current?.focus({ preventScroll: true });
              retry();
            }}
          >
            다시 시도
          </Button>
        </div>
      ) : (
        <p className="record-message" role="status">
          {slow && '내 기록을 불러오고 있어요.'}
        </p>
      )}
      {(record || failed) && (
        <Button
          className="record-continue"
          // Not `disabled`: the focus returns here from the sixtieth round.
          aria-disabled={finished}
          onClick={(event) => {
            if (!finished) onContinue(event.currentTarget);
          }}
        >
          {finished ? '내일 다시 할 수 있어요' : '비교 계속하기'}
        </Button>
      )}
      {record && (
        <p className="record-note">
          이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요.
        </p>
      )}
    </div>
  );
}
function Summary({
  record,
  now,
  onResult,
  onMap,
}: {
  record: MyRecord;
  now: Date;
  onResult: (origin: HTMLElement) => void;
  onMap?: (origin: HTMLElement) => void;
}) {
  const done = record.todayCompletedRounds;
  const open = record.latestSixtyRoundResultDate !== null;
  return (
    <>
      <dl className="record-stats">
        <Stat name="누적 비교">{record.totalCompletedRounds}판</Stat>
        <Stat name="오늘 남은 판">{record.todayRemainingRounds}판</Stat>
        <Stat name="다음 반영">{nextUpdateLabel(record.nextScheduledAt)}</Stat>
      </dl>
      <h3>최근 월드컵</h3>
      <div className="record-today">
        <p>
          <span>오늘 진행</span>
          <strong data-empty={done === 0}>
            {done} / {DAILY_LIMIT}판
          </strong>
        </p>
        <i className="record-bar" aria-hidden="true">
          <b style={{ width: `${(done / DAILY_LIMIT) * 100}%` }} />
        </i>
        <div className="record-tiles">
          <Tile
            art={open ? 'open' : 'locked'}
            name="60판 결과"
            label={resultLabel(record, now)}
            onOpen={open ? onResult : undefined}
          />
          {onMap && (
            <Tile art="map" name="내 선택 지도" label="열기" onOpen={onMap} />
          )}
        </div>
      </div>
    </>
  );
}
function Stat({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
function Tile({
  art,
  name,
  label,
  onOpen,
}: {
  art: 'open' | 'locked' | 'map';
  name: string;
  label: string;
  /** A tile without it cannot be pressed. */
  onOpen?: (origin: HTMLElement) => void;
}) {
  return (
    <button
      type="button"
      aria-disabled={!onOpen}
      onClick={(event) => onOpen?.(event.currentTarget)}
    >
      <img
        src={`/assets/worldcup/record-${art}.svg`}
        width={34}
        height={40}
        alt=""
      />
      <span>{name}</span> <small>{label}</small>
    </button>
  );
}
