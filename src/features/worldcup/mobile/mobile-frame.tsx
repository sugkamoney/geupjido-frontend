import { useEffect, type ReactNode, type RefObject } from 'react';

/** The place of the worldcup on a phone: all of the page above the tab bar. */
export function MobileFrame({
  origin,
  leaving,
  children,
}: {
  /** What opened the worldcup. The selected tab takes the focus when it is gone. */
  origin: HTMLElement | null;
  /** Its own button closes it. A visitor who pressed a tab stays on the tab. */
  leaving: RefObject<boolean>;
  children: ReactNode;
}) {
  useEffect(
    () => () => {
      if (!leaving.current) return;
      const target =
        origin?.isConnected &&
        origin.getClientRects().length &&
        !origin.closest('[inert]')
          ? origin
          : document.querySelector<HTMLElement>(
              '.shell-nav-item[aria-current="page"]',
            );
      target?.focus({ preventScroll: true });
    },
    [origin, leaving],
  );
  return <div className="wcm">{children}</div>;
}
