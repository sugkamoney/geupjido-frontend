import { useCallback, useEffect } from 'react';
import type { ThirtyResult } from '../api/contracts';
import type { WorldcupSource } from '../source';
import type { WorldcupPlay } from '../use-live-worldcup';
import { WindowButton } from '../window/window-button';
import { ResultFrame } from './result-frame';
import { thirtyShape } from './thirty-shape';
import { useResult } from './use-result';

export function ThirtyResultCard({
  result,
  remaining,
}: {
  result: ThirtyResult;
  /** General rounds left today. */
  remaining: number;
}) {
  const shape = thirtyShape(result, remaining);
  return (
    <div className="wcr-card wcr-thirty" data-state={result.state}>
      <h3>{shape.title}</h3>
      <p>{shape.text}</p>
      <div className="wcr-house" data-house={shape.house}>
        <img
          src={`/assets/worldcup/result-${shape.house}.svg`}
          width={176}
          height={206}
          alt=""
        />
        <span>{shape.label}</span>
        <strong>{shape.value}</strong>
      </div>
      <dl className="wcr-stats">
        {shape.cells.map(([name, rounds]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{`${rounds}판`}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
/** After thirty rounds. The visitor can always go on, also without a result. */
export function ThirtyEnd({
  source,
  remaining,
  play,
}: {
  source: WorldcupSource;
  remaining: number;
  play: WorldcupPlay;
}) {
  const { api, seen } = source;
  const read = useCallback(
    (signal: AbortSignal) => api.result30(signal),
    [api],
  );
  const [{ status, value }, retry] = useResult(read, play.expire);
  useEffect(() => {
    if (value) seen.mark('thirty', value.date);
  }, [value, seen]);
  return (
    <ResultFrame
      title="30판 결과"
      description="오늘 1~30판에서 고른 단지를 정리했어요."
      status={status}
      onRetry={retry}
    >
      {value && <ThirtyResultCard result={value} remaining={remaining} />}
      <WindowButton tone="primary" onClick={play.proceed}>
        10판 더 비교하기
      </WindowButton>
    </ResultFrame>
  );
}
