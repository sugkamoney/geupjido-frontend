import { useCallback, useEffect, useRef } from 'react';
import { ResultFrame } from '../results/result-frame';
import { ShareActions } from '../results/share-actions';
import { SixtyResultCard, type ShareSlot } from '../results/sixty-result';
import { useResult } from '../results/use-result';
import type { WorldcupSource } from '../source';
import { monthDay } from './labels';

/** What `useNotice` has to say, if anything. */
export function Notice({ notice }: { notice?: { id: number; text: string } }) {
  return (
    <p className="worldcup-say" role="status">
      {notice && <span key={notice.id}>{notice.text}</span>}
    </p>
  );
}
/** The result of the last day with sixty rounds, which may be today. */
export function LastResult({
  source: { api, seen },
  say,
  onGone,
  Share,
}: {
  source: WorldcupSource;
  say: (text: string) => void;
  /** The server no longer has the result. */
  onGone: () => void;
  /** Shares below the card, instead of the links above it. */
  Share?: ShareSlot;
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
          {!Share && <ShareActions result={value} say={say} />}
          <SixtyResultCard result={value} past />
          {Share && <Share result={value} say={say} />}
        </>
      )}
    </ResultFrame>
  );
}
