import type { ComponentPropsWithRef } from 'react';

export type Grade = 1 | 2 | 3 | 4 | 5;
/** Basis icon shown in chips and the grade card: vote = house with heart, initial = table. */
export type GradeChipIcon = 'vote' | 'initial';
export function GradeChip({
  grade,
  value,
  icon,
  size = 'small',
  className = '',
  ...props
}: ComponentPropsWithRef<'span'> & {
  grade?: Grade;
  value: string;
  icon?: GradeChipIcon;
  /** small: 16 high (labels, lists). default: 24 high (hover card rows). */
  size?: 'small' | 'default';
}) {
  return (
    <span
      {...props}
      className={`ui-grade ui-grade-chip ${className}`}
      data-grade={grade}
      data-size={size}
      aria-label={props['aria-label'] ?? `민심급지 ${value}`}
    >
      {icon && (
        <span
          className="ui-grade-chip-icon"
          data-icon={icon}
          aria-hidden="true"
        />
      )}
      {value}
    </span>
  );
}
export function GradeCard({
  grade,
  value,
  rankText,
  label = '민심급지',
  icon,
  className = '',
  ...props
}: ComponentPropsWithRef<'div'> & {
  grade?: Grade;
  value: string;
  rankText: string;
  label?: string;
  icon?: GradeChipIcon;
}) {
  return (
    <div
      {...props}
      className={`ui-grade ui-grade-card ${className}`}
      data-grade={grade}
    >
      <img
        className="ui-grade-house"
        src="/assets/images/house-screen.webp"
        alt=""
      />
      <span className="ui-grade-title">
        {icon && (
          <span
            className="ui-grade-card-icon"
            data-icon={icon}
            aria-hidden="true"
          />
        )}
        {label}
      </span>
      <span className="ui-grade-value">{value}</span>
      <span className="ui-grade-rank">{rankText}</span>
    </div>
  );
}
