import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet } from '../../../components/app-shell/bottom-sheet';
import { useLayout } from '../../../components/app-shell/layout';
import type { SixtyResult } from '../api/contracts';
import { worldcupStartUrl } from '../start-link';
import { WindowButton } from '../window/window-button';
import { ShareActions, ShareChoices } from './share-actions';
import { drawShareImage } from './share-image';
import { FILE_NAME, useShareActions } from './use-share-actions';

/**
 * Opens the share sheet of a phone or a tablet with the image and the start
 * link. A browser without one offers to save the image or to copy the link.
 * `link` stands beside the description instead of below the card.
 */
export function ShareButton({
  result,
  say,
  link: beside = false,
}: {
  result: SixtyResult;
  /** Shows a short notice on the screen. */
  say: (text: string) => void;
  link?: boolean;
}) {
  const image = useRef<File>(undefined);
  const sharing = useRef(false);
  const { save, copy } = useShareActions(result, say);
  const [choosing, setChoosing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    image.current = undefined;
    if (!result.shareImageAvailable) return;
    let current = true;
    // Safari opens the sheet only right after the press, so drawing the image
    // cannot wait for it.
    drawShareImage(result).then(
      (blob) => {
        if (current)
          image.current = new File([blob], FILE_NAME, { type: 'image/png' });
      },
      // The link alone is shared then.
      () => {},
    );
    return () => {
      current = false;
    };
  }, [result]);
  const menuOpen = beside && choosing;
  const hasMenu = choosing || (!navigator.share && result.shareImageAvailable);
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!event.composedPath().includes(root.current!)) setChoosing(false);
    };
    // Before the window hears of it, which would close as well.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229)
        return;
      event.preventDefault();
      event.stopPropagation();
      setChoosing(false);
      trigger.current!.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen]);
  const offer = () => {
    if (!result.shareImageAvailable) return void copy();
    // Safari does not focus what is pressed, and the focus comes back here.
    trigger.current?.focus({ preventScroll: true });
    setChoosing(true);
  };
  const choose = (action: () => Promise<void>) => {
    void action();
    setChoosing(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const share = async () => {
    if (choosing) return setChoosing(false);
    if (!navigator.share) return offer();
    // A second sheet would be refused as a failure.
    if (sharing.current) return;
    sharing.current = true;
    const link = {
      title: '민심급지도',
      url: worldcupStartUrl(location.origin),
    };
    const full = image.current && { ...link, files: [image.current] };
    try {
      await navigator.share(full && navigator.canShare?.(full) ? full : link);
    } catch (error) {
      // Otherwise the visitor closed the sheet.
      if ((error as Error | undefined)?.name !== 'AbortError') offer();
    } finally {
      sharing.current = false;
    }
  };
  const size = beside ? 18 : 20;
  const content = (
    <>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 15V4M8 7.5 12 3.5l4 4M7 11H5.5A1.5 1.5 0 0 0 4 12.5v6A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H17" />
      </svg>
      공유하기
    </>
  );
  const choices = (
    <ShareChoices
      size={20}
      onSave={() => choose(save)}
      onCopy={() => choose(copy)}
    />
  );
  return beside ? (
    <div ref={root} className="wcr-share">
      <button
        ref={trigger}
        type="button"
        aria-expanded={hasMenu ? choosing : undefined}
        onClick={() => void share()}
      >
        {content}
      </button>
      {choosing && <div className="wcr-share-menu">{choices}</div>}
    </div>
  ) : (
    <>
      <WindowButton
        ref={trigger}
        tone="primary"
        arrow={false}
        onClick={() => void share()}
      >
        {content}
      </WindowButton>
      {choosing && (
        <BottomSheet label="공유하기" onClose={() => setChoosing(false)}>
          <div className="wcr-share-sheet">
            <h2>공유하기</h2>
            {choices}
          </div>
        </BottomSheet>
      )}
    </>
  );
}
/** Beside the description in a window: a tablet has the share sheet. */
export function ShareLinks(props: {
  result: SixtyResult;
  say: (text: string) => void;
}) {
  const tablet = useLayout() === 'tablet';
  const root = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  // A large tablet is a desktop on its side, so turning it changes the buttons
  // under the focus.
  useLayoutEffect(() => {
    if (focused.current && document.activeElement === document.body)
      root.current!.querySelector('button')!.focus({ preventScroll: true });
  }, [tablet]);
  return (
    <div
      ref={root}
      className="wcr-share-links"
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
      }}
    >
      {tablet ? <ShareButton {...props} link /> : <ShareActions {...props} />}
    </div>
  );
}
