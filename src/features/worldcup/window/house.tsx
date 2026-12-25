import type { ReactNode } from 'react';
import type { Grade } from '../../../components/ui';

export const HOUSE_PATH =
  'M0 48 Q0 43 4 40 L58 3 Q64 -1 70 3 L124 40 Q128 43 128 48 V150 H0 Z';

/** One house shape; the tone only changes its colour. */
export function House({
  tone,
  className = '',
  children,
}: {
  /** `unknown` is the colour before a pick, `done` the finished set. */
  tone: Grade | 'unknown' | 'done';
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={`wcw-house ${className}`} data-house data-tone={tone}>
      <svg viewBox="0 0 128 150" aria-hidden="true">
        <path className="wcw-house-base" d={HOUSE_PATH} />
        <path className="wcw-house-fill" d={HOUSE_PATH} />
      </svg>
      {children}
    </span>
  );
}
