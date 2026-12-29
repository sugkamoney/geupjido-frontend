import { useEffect, useRef, type ReactNode } from 'react';
import { useBackLayer } from './back-layer';

/** How far the grabber has to come down to close the sheet. */
const CLOSE_DRAG = 40;

/**
 * A modal sheet at the bottom of a phone, over the tab bar as well. Render it
 * while it is open; the focus goes back to where it was.
 */
export function BottomSheet({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; y: number } | null>(null);
  const pressedDim = useRef(false);
  useBackLayer(true, onClose);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="bottom-sheet"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        // React hands it on to the sheet below, which would close as well.
        event.stopPropagation();
        onClose();
      }}
      // The dialog itself is the dim: what it holds is in the sheet. A press
      // that starts in the sheet and ends on the dim is a click on the dialog.
      onPointerDown={(event) => {
        pressedDim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedDim.current)
          onClose();
      }}
    >
      <div className="bottom-sheet-panel">
        <div
          className="bottom-sheet-grabber"
          aria-hidden="true"
          onPointerDown={(event) => {
            drag.current = { id: event.pointerId, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            const start = drag.current;
            drag.current = null;
            if (
              start?.id === event.pointerId &&
              event.clientY - start.y > CLOSE_DRAG
            )
              onClose();
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <span />
        </div>
        {children}
      </div>
    </dialog>
  );
}
