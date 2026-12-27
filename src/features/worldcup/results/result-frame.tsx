import { useRef, type ReactNode } from 'react';
import { Button, useDelayedFlag } from '../../../components/ui';
import { useFromTop, useHeadingFocus } from '../use-heading-focus';
import type { ResultRead } from './use-result';

/** The heading of a result, and what stands in for its card until it is read. */
export function ResultFrame({
  title,
  description,
  status,
  onRetry,
  children,
}: {
  title: string;
  description: ReactNode;
  status: ResultRead<unknown>['status'];
  onRetry: () => void;
  children?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useHeadingFocus(root, status);
  useFromTop();
  const slow = useDelayedFlag(status === 'loading');
  return (
    <div ref={root} className="wcw-main">
      <h2 id="worldcup-title" tabIndex={-1}>
        {title}
      </h2>
      <p className="wcw-sub wcr-sub">{description}</p>
      {status === 'loading' && (
        <div className="wcw-message">
          <p role="status">{slow && '결과를 불러오고 있어요.'}</p>
        </div>
      )}
      {status === 'failed' && (
        <div className="wcw-message">
          <p role="alert">결과를 불러오지 못했어요.</p>
          <Button variant="Subtle" onClick={onRetry}>
            다시 시도
          </Button>
        </div>
      )}
      {children}
    </div>
  );
}
