import {
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
} from 'react';
import { Button, CloseButton } from '../ui';
import type {
  RailPanelContext,
  RecordPanelContext,
  ShellDetail,
} from './types';

export function TimelinePanel({
  content,
  panelRef,
  header,
  visible = true,
  onStart,
}: {
  header?: ReactNode;
  visible?: boolean;
  onStart?: (origin: HTMLElement) => void;
  content?: ReactNode;
  panelRef: RefObject<HTMLElement | null>;
}) {
  const [scrolled, setScrolled] = useState(false);
  return (
    <section
      ref={panelRef}
      id="shell-timeline"
      className="shell-left-panel"
      aria-label="월드컵 타임라인 패널"
      data-layout-region
      data-timeline-scrolled={scrolled}
    >
      <header className="shell-timeline-intro">
        <h2>아파트 고르기</h2>
        <p>
          더 살고 싶은 곳을 골라 보세요.
          <br />내 선택이 모여 민심급지도가 만들어집니다!
        </p>
        {/* The file's size, so its space is held before it loads. */}
        <img
          src="/assets/images/worldcup-intro.png"
          width={2172}
          height={724}
          alt=""
        />
        <Button
          variant="Gradient"
          className="w-full"
          disabled={!onStart}
          onClick={(event) => onStart?.(event.currentTarget)}
        >
          월드컵 시작
        </Button>
      </header>
      {visible && (
        <>
          <header className="shell-list-title shell-timeline-title">
            <h3>월드컵 타임라인</h3>
            <p>다른 사람들은 어떤 지역을 골랐는지 확인해 보세요.</p>
            {header}
          </header>
          <div
            className="shell-panel-list"
            tabIndex={0}
            aria-label="타임라인 목록"
            onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
          >
            {content ?? (
              <p className="shell-empty">월드컵을 준비하고 있어요.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export function DetailPanel({
  detail,
  compact,
  above = false,
  expanded,
  onExpandedChange,
  onShowOnMap,
  onClose,
  closeRef,
  panelRef,
}: {
  detail: ShellDetail;
  compact: boolean;
  /** Over a list, which stays in its place under the dim. */
  above?: boolean;
  onShowOnMap?: () => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onClose: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  panelRef: RefObject<HTMLElement | null>;
}) {
  const pointerInput = useRef(false);
  const drag = useRef<{ id: number; y: number } | null>(null);
  return (
    <section
      ref={panelRef}
      className="shell-detail"
      aria-labelledby="shell-detail-title"
      data-expanded={expanded}
      data-above={above || undefined}
      data-layout-region
    >
      {compact && (
        <button
          className="shell-sheet-handle"
          aria-label={expanded ? '상세 접기' : '상세 펼치기'}
          aria-expanded={expanded}
          aria-controls="shell-detail-body"
          onClick={(event) => {
            const native = event.nativeEvent;
            const pointerType =
              'pointerType' in native ? native.pointerType : undefined;
            // Touch/pen activate on release; their compatibility click may be absent.
            // detail=0 preserves keyboard and assistive-technology activation.
            if (
              event.detail !== 0 &&
              (pointerType === 'touch' ||
                pointerType === 'pen' ||
                (pointerType === undefined && pointerInput.current))
            )
              return;
            onExpandedChange(!expanded);
          }}
          onPointerDown={(event) => {
            pointerInput.current = event.pointerType !== 'mouse';
            if (event.pointerType === 'mouse') return;
            drag.current = { id: event.pointerId, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            const start = drag.current;
            drag.current = null;
            if (!start || start.id !== event.pointerId) return;
            const delta = event.clientY - start.y;
            if (Math.abs(delta) > 24) {
              onExpandedChange(delta < 0);
            } else {
              onExpandedChange(!expanded);
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <span />
        </button>
      )}
      <header className="shell-detail-header">
        <div>
          <h2 id="shell-detail-title">{detail.title}</h2>
          <p>{detail.location}</p>
        </div>
        <CloseButton ref={closeRef} label="권역 상세 닫기" onClick={onClose} />
      </header>
      <div className="shell-detail-body" id="shell-detail-body">
        <div className="shell-detail-summary">
          {detail.summary ?? (
            <p className="shell-empty">권역 정보를 준비하고 있어요.</p>
          )}
          {(!compact || expanded) && detail.expandedSummary}
          {detail.actions}
          {onShowOnMap && (
            <Button variant="Outline" className="w-full" onClick={onShowOnMap}>
              지도에서 보기
            </Button>
          )}
        </div>
        {compact && !expanded && detail.collapsedSelection && (
          <div className="shell-detail-selection">
            {detail.collapsedSelection}
          </div>
        )}
        <header className="shell-list-title">
          {detail.listTitle ?? (
            <>
              <h3>권역 안 단지 순위</h3>
              <p>단지 정보를 준비하고 있어요.</p>
            </>
          )}
        </header>
        <div
          className="shell-panel-list"
          tabIndex={0}
          aria-label="권역 단지 목록"
        >
          {detail.content}
        </div>
      </div>
    </section>
  );
}

export function RailPanel({
  id,
  label,
  className,
  content,
  signal,
  onZoneSelected,
  compact,
  inert,
  onClose,
}: {
  id: string;
  label: string;
  className: string;
  content: (context: RailPanelContext & RecordPanelContext) => ReactNode;
  signal: AbortSignal;
  onZoneSelected: () => void;
  /** The screen of a tab: another tab replaces it, nothing closes it. */
  compact: boolean;
  /** Under a sheet. */
  inert: boolean;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (!compact) {
      panel.focus({ preventScroll: true });
      return;
    }
    // Async slot content can remove a focused control without dispatching blur.
    let last: Element | null = null;
    const remember = (event: FocusEvent) => {
      last = event.target as Element;
    };
    const observer = new MutationObserver(() => {
      if (!last || last.isConnected) return;
      last = null;
      if (document.activeElement === document.body)
        panel.focus({ preventScroll: true });
    });
    panel.addEventListener('focusin', remember);
    observer.observe(panel, { childList: true, subtree: true });
    return () => {
      panel.removeEventListener('focusin', remember);
      observer.disconnect();
    };
  }, [compact]);

  return (
    <section
      ref={panelRef}
      id={id}
      tabIndex={-1}
      className={`shell-left-panel ${className}`}
      aria-label={label}
      inert={inert}
      data-layout-region
      onKeyDown={(event) => {
        if (
          compact ||
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229
        )
          return;
        event.preventDefault();
        onClose();
      }}
    >
      {content({ signal, onZoneSelected, onClose })}
    </section>
  );
}
