import { useCallback, useEffect } from 'react';
import type { ThirtyResult } from '../api/contracts';
import type { SeenResults } from '../seen-results';
import type { WorldcupSource } from '../source';
import type { WorldcupPlay } from '../use-live-worldcup';
import { WindowButton } from '../window/window-button';
import { ResultFrame } from './result-frame';
import { useResult } from './use-result';

const ROUNDS = 30;
const LATER =
  '60판을 채우면 신축, 대단지, 가치까지 더해 내 급지 감각을 알려 드려요.';
type Shape = {
  /** Breaks where the design does. */
  title: string;
  text: string;
  house: 'same' | 'both' | 'different' | 'none';
  label: string;
  value: string;
  cells: [name: string, rounds: number][];
};
const TENDENCY = {
  ALIGNED: { title: '급지 순서와 같은 쪽을\n주로 골랐어요', house: 'same' },
  MIXED: {
    title: '급지 순서와 같은 쪽도,\n다른 쪽도 골랐어요',
    house: 'both',
  },
  DIFFERENT: {
    title: '급지 순서와 다른 쪽을\n주로 골랐어요',
    house: 'different',
  },
} as const;
/** Only the server decides the state and the tendency. */
function shapeOf(result: ThirtyResult, remaining: number): Shape {
  if (result.state === 'ALL_SKIPPED')
    return {
      title: '30판을 모두 넘겼어요',
      text: '고른 판이 있어야 결과가 나와요. 마음이 가는 단지가 보이면 골라 보세요.',
      house: 'none',
      label: '고른 판',
      value: `${result.selectedRounds}판`,
      cells: [
        ['고른 판', result.selectedRounds],
        ['넘긴 판', result.skippedRounds],
        ['오늘 남은 판', remaining],
      ],
    };
  if (result.state === 'READY')
    return {
      ...TENDENCY[result.tendency!],
      text: LATER,
      label: '같게 고른 비율',
      value: `${Math.round(result.alignedPercent!)}%`,
      cells: [
        ['같게 고른 판', result.alignedRounds],
        ['다르게 고른 판', result.differentRounds],
        ['세지 않은 판', ROUNDS - result.comparableRounds],
      ],
    };
  const few = result.state === 'INSUFFICIENT';
  return {
    title: few
      ? '아직 선택 성향을 말하기에는\n비교한 판이 적어요'
      : '급지 순서와 비교할 수 있는\n판이 없어요',
    text: LATER,
    house: few ? 'different' : 'none',
    label: '비교할 수 있었던 판',
    value: `${result.comparableRounds}판`,
    cells: [
      ['같은 권역끼리', result.sameZoneRounds],
      ['급지가 같은 판', result.sameTierRounds],
      ['넘긴 판', result.skippedRounds],
    ],
  };
}
export function ThirtyResultCard({
  result,
  remaining,
}: {
  result: ThirtyResult;
  /** General rounds left today. */
  remaining: number;
}) {
  const shape = shapeOf(result, remaining);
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
  api,
  seen,
  remaining,
  play,
}: {
  api: WorldcupSource['api'];
  seen: SeenResults;
  remaining: number;
  play: WorldcupPlay;
}) {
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
