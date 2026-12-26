import { useCallback, useEffect, useRef, useState } from 'react';
import { ResultFrame } from '../results/result-frame';
import { ShareActions } from '../results/share-actions';
import { SixtyResultCard } from '../results/sixty-result';
import { useResult } from '../results/use-result';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { WindowDialog } from '../window/window-dialog';
import { WindowFrame } from '../window/window-frame';
import { monthDay } from './labels';
import './record-dialog.css';

/** As long as `wcw-say` in window.css. */
const NOTICE_MS = 2200;
export type RecordView = 'result' | 'map';
/** The windows that my record opens over the map. */
export function RecordDialog({
  view,
  source,
  note,
  origin,
  onClose,
  onGone,
}: {
  view: RecordView;
  source: WorldcupSource;
  /** Below the window. The example routes say there that nothing is real. */
  note?: string;
  origin: HTMLElement | null;
  onClose: () => void;
  /** The server no longer has what the panel offered. */
  onGone: () => void;
}) {
  const [notice, setNotice] = useState<{ id: number; text: string }>();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  const say = (text: string) =>
    setNotice((last) => ({ id: (last?.id ?? 0) + 1, text }));
  return (
    <WindowDialog origin={origin} onClose={onClose}>
      <div className="wcw-stage record-window" data-view={view}>
        <WindowFrame
          aria-labelledby="worldcup-title"
          closeLabel="내 기록 창 닫기"
          onClose={onClose}
        >
          {view === 'map' ? (
            // The play is not behind this window, so there is no way back to it.
            <SelectionMap source={source} canContinue={false} />
          ) : (
            <LastResult source={source} say={say} onGone={onGone} />
          )}
          <p className="worldcup-say" role="status">
            {notice && <span key={notice.id}>{notice.text}</span>}
          </p>
        </WindowFrame>
        {note && <small className="worldcup-fixture-note">{note}</small>}
      </div>
    </WindowDialog>
  );
}
/** The result of the last day with sixty rounds, which may be today. */
function LastResult({
  source: { api, seen },
  say,
  onGone,
}: {
  source: WorldcupSource;
  say: (text: string) => void;
  onGone: () => void;
}) {
  const read = useCallback(
    (signal: AbortSignal) => api.latestResult60(signal),
    [api],
  );
  // `useResult` reads again when `expire` changes, so it must hold still.
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  }, [onGone]);
  const expire = useCallback(async () => {
    gone.current();
    return true;
  }, []);
  const [{ status, value }, retry] = useResult(read, expire);
  useEffect(() => {
    if (value) seen.mark('sixty', value.date);
  }, [value, seen]);
  return (
    <ResultFrame
      title="내 급지 감각"
      description={
        value &&
        `${monthDay(value.date)} 1~60판에서 고른 단지를 토대로 분석했어요.`
      }
      status={status}
      onRetry={retry}
    >
      {value && (
        <>
          <ShareActions result={value} say={say} />
          <SixtyResultCard result={value} past />
        </>
      )}
    </ResultFrame>
  );
}
