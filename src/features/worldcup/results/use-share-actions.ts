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
/** The two ways to share without the share sheet of the device. */
export function useShareActions(
  result: SixtyResult,
  /** Shows a short notice on the screen. */
  say: (text: string) => void,
) {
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
  return { save, copy };
}
