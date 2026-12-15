export type VoteCondition = {
  label: string;
  count: number;
  required: number;
  unit: '표' | '명';
};

export const conditionRatio = ({ count, required }: VoteCondition) =>
  required > 0 ? Math.min(1, count / required) : 1;

/** The condition furthest from its target; earlier entries win ties. */
export function leastFilled(conditions: VoteCondition[]) {
  return conditions.reduce((least, next) =>
    conditionRatio(next) < conditionRatio(least) ? next : least,
  );
}
