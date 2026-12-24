import {
  conditionRatio,
  leastFilled,
  type VoteCondition,
} from './vote-condition';

const number = new Intl.NumberFormat('ko-KR');

/**
 * Figma Zone Row `Votes`: "모인 표 46 / 50표" over a 72×4 bar, for the one
 * condition a collecting zone is furthest from.
 */
export function VoteProgress({
  conditions,
  className = '',
}: {
  conditions: VoteCondition[];
  className?: string;
}) {
  const condition = leastFilled(conditions);
  const text = `${condition.label} ${number.format(condition.count)} / ${number.format(condition.required)}${condition.unit}`;
  // Rows using this sit inside buttons, whose children are presentational, so
  // the condition and value reach assistive tech as plain text in the name.
  return (
    <span className={`ui-vote-progress ${className}`}>
      <span className="ui-vote-progress-count">{text}</span>
      <span className="ui-vote-progress-track" aria-hidden="true">
        <span style={{ width: `${conditionRatio(condition) * 100}%` }} />
      </span>
    </span>
  );
}
