import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The modal layer of a window: it locks the page behind it, keeps Tab inside
 * and gives the focus back. The window needs a heading `#worldcup-title`.
 */
export function WindowDialog({
  origin,
  onClose,
  children,
}: {
  /** What opened the window. A menu takes the focus when it is gone. */
  origin: HTMLElement | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const composition = useRef(false);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      if (origin?.isConnected && origin.getClientRects().length) {
        origin.focus({ preventScroll: true });
        return;
      }
      // The width of a phone takes the panel of `origin` away as well, and the
      // shell has given the focus to its tab.
      if (document.activeElement !== document.body) return;
      const menus = Array.from(
        document.querySelectorAll<HTMLElement>('.shell-nav-item'),
      ).filter((item) => item.getClientRects().length);
      const current = menus.find((item) => item.matches('[aria-current]'));
      (current ?? menus[0])?.focus({ preventScroll: true });
    };
  }, [origin]);
  return (
    <dialog
      ref={ref}
      className="worldcup-dialog"
      aria-labelledby="worldcup-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!composition.current) onClose();
      }}
      onCompositionStart={() => {
        composition.current = true;
      }}
      onCompositionEnd={() => {
        composition.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]',
            ),
          ).filter((node) => node.getClientRects().length);
          if (buttons.length) {
            const current = buttons.indexOf(
              document.activeElement as HTMLElement,
            );
            const next = event.shiftKey
              ? current <= 0
                ? buttons.length - 1
                : current - 1
              : (current + 1) % buttons.length;
            event.preventDefault();
            buttons[next]?.focus();
          }
        }
        if (
          event.key === 'Escape' &&
          (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <div className="worldcup-layout">{children}</div>
    </dialog>
  );
}
