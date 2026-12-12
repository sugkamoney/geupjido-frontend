import {
  conditionRatio,
  leastFilled,
  type VoteCondition,
} from './vote-condition';

const number = new Intl.NumberFormat('ko-KR');

/**
 * Figma Zone Row `Votes`: "79 / 80표" over a 72×4 bar, for the one condition
 * a collecting zone is furthest from.
 */
export function VoteProgress({
  conditions,
  className = '',
}: {
  conditions: VoteCondition[];
  className?: string;
}) {
  const condition = leastFilled(conditions);
  const text = `${number.format(condition.count)} / ${number.format(condition.required)}${condition.unit}`;
  return (
    <span className={`ui-vote-progress ${className}`}>
      <span className="ui-vote-progress-count" aria-hidden="true">
        {text}
      </span>
      <span
        className="ui-vote-progress-track"
        role="progressbar"
        aria-label={condition.label}
        aria-valuemin={0}
        aria-valuemax={condition.required}
        aria-valuenow={Math.min(condition.count, condition.required)}
        aria-valuetext={text}
      >
        <span style={{ width: `${conditionRatio(condition) * 100}%` }} />
      </span>
    </span>
  );
}
