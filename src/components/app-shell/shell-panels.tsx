import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent,
  type UIEvent,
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
  covered,
  onStart,
}: {
  /** A tablet shows a zone in its place. */
  covered: boolean;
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
      inert={covered}
      data-covered={covered || undefined}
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
          src="/assets/images/worldcup-intro.webp"
          width={1152}
          height={384}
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

/** A drag of the sheet of a phone, and a pull of its content from the top. */
const DRAG = 30;
const PULL = 60;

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
  const bodyRef = useRef<HTMLDivElement>(null);
  const [scrolledId, setScrolledId] = useState<string>();
  const drag = useRef<{ id: number; y: number } | null>(null);
  const touched = useRef(false);
  const dragged = useRef(false);
  const pull = useRef<number | null>(null);
  const wasExpanded = useRef(expanded);
  // The first height shows the grade again, as in the handoff, whatever lowers
  // the sheet. A sheet that opens at that height keeps the row it centered.
  useLayoutEffect(() => {
    if (wasExpanded.current && !expanded && bodyRef.current)
      bodyRef.current.scrollTop = 0;
    wasExpanded.current = expanded;
  }, [expanded]);
  // The grabber and the header move the sheet; only the grabber is pressed.
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    dragged.current = false;
    touched.current = event.pointerType !== 'mouse';
    const pressed = (event.target as Element).closest('button');
    if (pressed && pressed !== event.currentTarget) return;
    drag.current = { id: event.pointerId, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    drag.current = null;
    if (start?.id !== event.pointerId) return;
    const delta = event.clientY - start.y;
    dragged.current = Math.abs(delta) > DRAG;
    if (delta < -DRAG) onExpandedChange(true);
    else if (delta > DRAG && expanded) onExpandedChange(false);
    else if (delta > DRAG) onClose();
    // A mouse ends with a click, a finger may not.
    else if (touched.current && event.currentTarget.tagName === 'BUTTON')
      onExpandedChange(!expanded);
  };
  const onPointerCancel = () => {
    drag.current = null;
  };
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
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          // The sheet has moved: the click would press what is there now.
          onTouchEnd={(event) => event.preventDefault()}
          onClick={(event) => {
            // A finger has been handled on its release (Safari calls its click
            // a mouse's), and a mouse may have dragged. detail=0 is a keyboard
            // or assistive technology.
            if (event.detail === 0 || !(touched.current || dragged.current))
              onExpandedChange(!expanded);
          }}
        >
          <span />
        </button>
      )}
      <header
        className="shell-detail-header"
        data-scrolled={(compact && scrolledId === detail.id) || undefined}
        {...(compact && { onPointerDown, onPointerUp, onPointerCancel })}
      >
        <div>
          <h2 id="shell-detail-title">{detail.title}</h2>
          <p>{detail.location}</p>
        </div>
        <CloseButton ref={closeRef} label="권역 상세 닫기" onClick={onClose} />
      </header>
      {/* A new zone starts at its top. On a phone the whole body scrolls, on
          a desktop only the list. */}
      <div
        key={detail.id}
        ref={bodyRef}
        className="shell-detail-body"
        id="shell-detail-body"
        {...(compact && {
          tabIndex: 0,
          'aria-label': '권역 상세 내용',
          onScroll: (event: UIEvent<HTMLElement>) =>
            setScrolledId(
              event.currentTarget.scrollTop > 0 ? detail.id : undefined,
            ),
          onTouchStart: (event: TouchEvent<HTMLElement>) => {
            pull.current =
              expanded &&
              event.touches.length === 1 &&
              event.currentTarget.scrollTop <= 0
                ? event.touches[0]!.clientY
                : null;
          },
          onTouchEnd: (event: TouchEvent<HTMLElement>) => {
            const start = pull.current;
            pull.current = null;
            if (
              start !== null &&
              event.currentTarget.scrollTop <= 0 &&
              event.changedTouches[0]!.clientY - start > PULL
            )
              onExpandedChange(false);
          },
          onTouchCancel: () => {
            pull.current = null;
          },
        })}
      >
        <div className="shell-detail-summary">
          {onShowOnMap && (
            <button
              type="button"
              className="shell-show-on-map"
              onClick={onShowOnMap}
            >
              지도에서 보기
            </button>
          )}
          {detail.summary ?? (
            <p className="shell-empty">권역 정보를 준비하고 있어요.</p>
          )}
          {detail.actions}
        </div>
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
          {...(!compact && { tabIndex: 0, 'aria-label': '권역 단지 목록' })}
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
  covered,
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
  /** A tablet shows a zone in its place, and then this as it was. */
  covered: boolean;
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
      inert={inert || covered}
      data-covered={covered || undefined}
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
