import type { ComponentProps } from 'react';

export function Chevron() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M7.5 4.5 L13 10 L7.5 15.5" />
    </svg>
  );
}
/** The one action of a screen, at the lower right of the window. */
export function WindowButton({
  tone,
  arrow = true,
  className = '',
  children,
  ...props
}: ComponentProps<'button'> & { tone: 'primary' | 'gray'; arrow?: boolean }) {
  return (
    <button
      {...props}
      type="button"
      className={`wcw-button ${className}`}
      data-tone={tone}
    >
      {children}
      {arrow && <Chevron />}
    </button>
  );
}
