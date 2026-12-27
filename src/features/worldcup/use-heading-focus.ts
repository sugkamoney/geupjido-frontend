import { useEffect, useRef, type RefObject } from 'react';

/**
 * Moves focus to the heading on entry, or when the focused action was disabled
 * or removed. `screen` changes with every screen.
 */
export function useHeadingFocus(
  root: RefObject<HTMLElement | null>,
  screen: string,
) {
  const entered = useRef(false);
  useEffect(() => {
    const node = root.current?.querySelector<HTMLElement>('#worldcup-title');
    if (!node) return;
    const active = document.activeElement as HTMLElement | null;
    const dialog = node.closest('dialog');
    const valid =
      entered.current &&
      !!active &&
      active.isConnected &&
      // Outside a dialog the visitor may have moved on to the tab bar.
      (dialog ? dialog.contains(active) : active !== document.body) &&
      !active.matches(':disabled') &&
      active.getClientRects().length > 0;
    entered.current = true;
    if (!valid) node.focus({ preventScroll: true });
  }, [root, screen]);
}
