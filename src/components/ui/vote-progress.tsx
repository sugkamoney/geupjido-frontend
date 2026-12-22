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
  showLabel = false,
  className = '',
}: {
  conditions: VoteCondition[];
  /** Prints the condition name before the count, as in the report rows. */
  showLabel?: boolean;
  className?: string;
}) {
  const condition = leastFilled(conditions);
  const text = `${number.format(condition.count)} / ${number.format(condition.required)}${condition.unit}`;
  // Rows using this sit inside buttons, whose children are presentational, so
  // the condition and value reach assistive tech as plain text in the name.
  return (
    <span className={`ui-vote-progress ${className}`}>
      <span className="sr-only">{`${condition.label} ${text}`}</span>
      <span className="ui-vote-progress-count" aria-hidden="true">
        {showLabel ? `${condition.label} ${text}` : text}
      </span>
      <span className="ui-vote-progress-track" aria-hidden="true">
        <span style={{ width: `${conditionRatio(condition) * 100}%` }} />
      </span>
    </span>
  );
}
