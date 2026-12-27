import { useEffect, useRef, useState } from 'react';
import type { SixtyResult } from '../api/contracts';
import { worldcupStartUrl } from '../start-link';
import { WindowButton } from '../window/window-button';
import { FILE_NAME, ShareActions } from './share-actions';
import { drawShareImage } from './share-image';

/** Opens the share sheet of the phone with the image and the start link. */
export function ShareButton({
  result,
  say,
}: {
  result: SixtyResult;
  /** Shows a short notice on the screen. */
  say: (text: string) => void;
}) {
  const image = useRef<File>(undefined);
  const sharing = useRef(false);
  const [failed, setFailed] = useState(false);
  const fallback = useRef<HTMLDivElement>(null);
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
  useEffect(() => {
    if (failed) fallback.current!.querySelector('button')!.focus();
  }, [failed]);
  if (failed || !navigator.share)
    return (
      <div ref={fallback} className="wcr-share-fallback">
        <ShareActions result={result} say={say} />
      </div>
    );
  const share = async () => {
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
      // The visitor closed the sheet.
      if ((error as Error | undefined)?.name !== 'AbortError') setFailed(true);
    } finally {
      sharing.current = false;
    }
  };
  return (
    <WindowButton tone="primary" arrow={false} onClick={() => void share()}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 15V4M8 7.5 12 3.5l4 4M7 11H5.5A1.5 1.5 0 0 0 4 12.5v6A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H17" />
      </svg>
      공유하기
    </WindowButton>
  );
}
