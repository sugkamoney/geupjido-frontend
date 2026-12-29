import { useCallback, useEffect, useState, type ComponentType } from 'react';
import type { SixtyResult } from '../api/contracts';
import type { WorldcupSource } from '../source';
import type { WorldcupPlay } from '../use-live-worldcup';
import { SixtyBurst } from '../window/end-screens';
import { WindowButton } from '../window/window-button';
import { METRIC_LABEL, PERSONALITY } from './personality';
import { ResultFrame } from './result-frame';
import { ShareLinks } from './share-button';
import { useResult } from './use-result';

export function SixtyResultCard({
  result,
  past = false,
}: {
  result: SixtyResult;
  /** From my record: the result may be from an earlier day. */
  past?: boolean;
}) {
  const type =
    result.representativeType && PERSONALITY[result.representativeType];
  const rounds = result.types.find((t) => t.type === result.representativeType);
  return (
    <div className="wcr-card wcr-sixty" data-typed={!!type}>
      {type && rounds ? (
        <>
          <span className="wcr-tag" data-strength={result.strength}>
            {result.strength === 'CLEAR' ? '뚜렷한 경향' : '가장 가까운 유형'}
          </span>
          <h3>{type.label}</h3>
          <p>
            {type.description(rounds.eligibleRounds, rounds.supportingRounds)}
          </p>
          <img
            className="wcr-art"
            src={type.art}
            width={218}
            height={188}
            alt=""
          />
        </>
      ) : (
        <>
          <h3>
            {past
              ? '유형을 계산할 만한\n선택이 없었어요'
              : '오늘은 유형을 계산할 만한\n선택이 없어요'}
          </h3>
          <p>
            유형을 가를 판이 모자랐어요.{!past && ' 내일 다시 할 수 있어요.'}
          </p>
          <div className="wcr-house" aria-hidden="true">
            <img
              src="/assets/worldcup/result-none.svg"
              width={176}
              height={206}
              alt=""
            />
            <strong>?</strong>
          </div>
        </>
      )}
      <dl className="wcr-stats">
        {result.metrics.map(({ metric, percent }) => (
          <div key={metric}>
            <dt>{METRIC_LABEL[metric]}</dt>
            <dd data-empty={percent === null}>
              <span>
                {percent === null ? '아직 판이 부족해요' : Math.round(percent)}
              </span>
              <i className="wcr-bar" aria-hidden="true">
                {percent !== null && <b style={{ width: `${percent}%` }} />}
              </i>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
/** What shares the result below its card, instead of the links above it. */
export type ShareSlot = ComponentType<{
  result: SixtyResult;
  say: (text: string) => void;
}>;
function SixtyScreen({
  source,
  play,
  Share,
  onMap,
}: {
  source: WorldcupSource;
  play: WorldcupPlay;
  Share?: ShareSlot;
  onMap?: () => void;
}) {
  const { api, seen } = source;
  const read = useCallback(
    (signal: AbortSignal) => api.result60(signal),
    [api],
  );
  const [{ status, value }, retry] = useResult(read, play.expire);
  useEffect(() => {
    if (value) seen.mark('sixty', value.date);
  }, [value, seen]);
  const toMap = onMap && (
    <WindowButton tone="gray" onClick={onMap}>
      내 선택 지도
    </WindowButton>
  );
  return (
    <ResultFrame
      title="내 급지 감각"
      description={
        <>
          오늘 1~60판에서 고른 단지를 토대로 분석했어요.{' '}
          <strong>내일 또 투표하러 와 주세요!</strong>
        </>
      }
      status={status}
      onRetry={retry}
    >
      {value && (
        <>
          {!Share && <ShareLinks result={value} say={play.say} />}
          <SixtyResultCard result={value} />
        </>
      )}
      {Share ? (
        <div className="wcr-actions">
          {value && <Share result={value} say={play.say} />}
          {toMap}
        </div>
      ) : (
        toMap
      )}
    </ResultFrame>
  );
}
/** After sixty rounds: a celebration first, unless the result was seen today. */
export function SixtyEnd({
  source,
  date,
  play,
  Share,
  open = false,
  onMap,
}: {
  source: WorldcupSource;
  /** The day that has its sixty rounds. */
  date: string;
  play: WorldcupPlay;
  Share?: ShareSlot;
  /** Back from the map: past the celebration, even without the result. */
  open?: boolean;
  /** Opens the selection map. */
  onMap?: () => void;
}) {
  const [opened, setOpened] = useState(
    () => open || source.seen.has('sixty', date),
  );
  return opened ? (
    <SixtyScreen source={source} play={play} Share={Share} onMap={onMap} />
  ) : (
    <SixtyBurst onNext={() => setOpened(true)} />
  );
}
