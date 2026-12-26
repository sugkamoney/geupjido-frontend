import type { ComponentProps } from 'react';
import { CloseButton } from '../../../components/ui';

/**
 * The window, 1048 × 640 unless its host resizes it. Closing never counts as
 * an answer to its screen.
 */
export function WindowFrame({
  onClose,
  closeLabel = '월드컵 닫기',
  children,
  ...props
}: ComponentProps<'section'> & { onClose: () => void; closeLabel?: string }) {
  return (
    <section {...props} className="wcw">
      {children}
      {/* Last, so Tab from the title reaches the cards first. */}
      <CloseButton
        className="wcw-close"
        label={closeLabel}
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      />
    </section>
  );
}
