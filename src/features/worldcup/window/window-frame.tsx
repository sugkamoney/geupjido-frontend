import type { ComponentProps } from 'react';
import { CloseButton } from '../../../components/ui';

/** The 1048 × 640 window. Closing never counts as an answer to its screen. */
export function WindowFrame({
  onClose,
  children,
  ...props
}: ComponentProps<'section'> & { onClose: () => void }) {
  return (
    <section {...props} className="wcw">
      {children}
      {/* Last, so Tab from the title reaches the cards first. */}
      <CloseButton
        className="wcw-close"
        label="월드컵 닫기"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      />
    </section>
  );
}
