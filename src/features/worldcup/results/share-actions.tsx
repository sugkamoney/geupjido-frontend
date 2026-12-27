import { useRef } from 'react';
import type { SixtyResult } from '../api/contracts';
import { worldcupStartUrl } from '../start-link';
import { drawShareImage } from './share-image';

export const FILE_NAME = 'minsim-60-result.png';

function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  // The browser may still be reading it right after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** Beside the description of the sixty-round result. */
export function ShareActions({
  result,
  say,
}: {
  result: SixtyResult;
  /** Shows a short notice in the window. */
  say: (text: string) => void;
}) {
  const saving = useRef(false);
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      download(await drawShareImage(result));
      say('이미지를 저장했어요');
    } catch {
      say('이미지를 저장하지 못했어요. 다시 눌러 주세요');
    } finally {
      saving.current = false;
    }
  };
  const copy = async () => {
    try {
      // Missing on an insecure origin, refused in some embedded pages.
      await navigator.clipboard.writeText(worldcupStartUrl(location.origin));
      say('링크를 복사했어요');
    } catch {
      say('이 화면에서는 복사가 막혀 있어요');
    }
  };
  return (
    <div className="wcr-share">
      {result.shareImageAvailable && (
        <button type="button" onClick={() => void save()}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M9 3 V11 M5.6 8 L9 11.4 L12.4 8 M3.6 14.6 H14.4" />
          </svg>
          이미지 저장
        </button>
      )}
      <button type="button" onClick={() => void copy()}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M7.6 10.4 A3 3 0 0 0 11.9 10.4 L14 8.3 A3 3 0 0 0 9.7 4 L8.9 4.8 M10.4 7.6 A3 3 0 0 0 6.1 7.6 L4 9.7 A3 3 0 0 0 8.3 14 L9.1 13.2" />
        </svg>
        링크 복사
      </button>
    </div>
  );
}
