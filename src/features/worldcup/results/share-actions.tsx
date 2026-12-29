import type { SixtyResult } from '../api/contracts';
import { useShareActions } from './use-share-actions';

/** The two buttons: beside the description on a desktop, or as rows. */
export function ShareChoices({
  image = true,
  size = 18,
  onSave,
  onCopy,
}: {
  /** Without a type there is no image. */
  image?: boolean;
  /** Of the icons. */
  size?: number;
  onSave: () => void;
  onCopy: () => void;
}) {
  return (
    <>
      {image && (
        <button type="button" onClick={onSave}>
          <svg
            width={size}
            height={size}
            viewBox="0 0 18 18"
            aria-hidden="true"
          >
            <path d="M9 3 V11 M5.6 8 L9 11.4 L12.4 8 M3.6 14.6 H14.4" />
          </svg>
          이미지 저장
        </button>
      )}
      <button type="button" onClick={onCopy}>
        <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
          <path d="M7.6 10.4 A3 3 0 0 0 11.9 10.4 L14 8.3 A3 3 0 0 0 9.7 4 L8.9 4.8 M10.4 7.6 A3 3 0 0 0 6.1 7.6 L4 9.7 A3 3 0 0 0 8.3 14 L9.1 13.2" />
        </svg>
        링크 복사
      </button>
    </>
  );
}
/** Beside the description of the sixty-round result. */
export function ShareActions({
  result,
  say,
}: {
  result: SixtyResult;
  say: (text: string) => void;
}) {
  const { save, copy } = useShareActions(result, say);
  return (
    <div className="wcr-share">
      <ShareChoices
        image={result.shareImageAvailable}
        onSave={() => void save()}
        onCopy={() => void copy()}
      />
    </div>
  );
}
