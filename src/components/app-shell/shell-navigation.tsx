import type { RefObject } from 'react';
import type { ShellPanelName } from './types';

export function ShellNavigation({
  tabs,
  activePanel,
  onRanking,
  rankingButtonRef,
  onReport,
  reportButtonRef,
  onRecord,
  recordButtonRef,
  review,
  onMap,
  onWorldcup,
  mapButtonRef,
  worldcupButtonRef,
}: {
  /** The mobile tab bar: each item is a screen, not a panel to press open. */
  tabs: boolean;
  activePanel: ShellPanelName | null;
  onRanking?: () => void;
  rankingButtonRef: RefObject<HTMLButtonElement | null>;
  onReport?: () => void;
  reportButtonRef: RefObject<HTMLButtonElement | null>;
  onRecord?: () => void;
  recordButtonRef: RefObject<HTMLButtonElement | null>;
  review: boolean;
  onMap: () => void;
  onWorldcup: (origin: HTMLElement) => void;
  mapButtonRef: RefObject<HTMLButtonElement | null>;
  worldcupButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const state = (selected: boolean) =>
    tabs
      ? { 'aria-current': selected ? ('page' as const) : undefined }
      : { 'aria-pressed': selected };
  return (
    <nav className="shell-navigation" aria-label="주 메뉴" data-layout-region>
      <div className="shell-logo">
        <img src="/assets/images/shell-symbol.svg" alt="급지도" />
      </div>
      <div className="shell-menu-items">
        <button
          ref={mapButtonRef}
          className="shell-nav-item"
          {...state(activePanel === null)}
          onClick={onMap}
        >
          <span className="shell-nav-icon shell-nav-map" aria-hidden="true" />
          <span>지도</span>
        </button>
        <button
          ref={worldcupButtonRef}
          className="shell-nav-item"
          {...state(activePanel === 'timeline')}
          onClick={(event) => onWorldcup(event.currentTarget)}
        >
          <span
            className="shell-nav-icon shell-nav-versus"
            aria-hidden="true"
          />
          <span>월드컵</span>
        </button>
        {(onRanking || review) && (
          <button
            ref={rankingButtonRef}
            className="shell-nav-item"
            disabled={!onRanking}
            aria-label={onRanking ? undefined : '랭킹 · 노출 미정'}
            {...(onRanking ? state(activePanel === 'ranking') : {})}
            onClick={onRanking}
          >
            <span
              className="shell-nav-icon shell-nav-ranking"
              aria-hidden="true"
            />
            <span>랭킹</span>
          </button>
        )}
        {onReport ? (
          <button
            ref={reportButtonRef}
            className="shell-nav-item"
            {...state(activePanel === 'report')}
            onClick={onReport}
          >
            <span
              className="shell-nav-icon shell-nav-report"
              aria-hidden="true"
            />
            <span>리포트</span>
          </button>
        ) : (
          review && (
            <button
              className="shell-nav-item"
              disabled
              aria-label="리포트 · 노출 미정"
            >
              <span
                className="shell-nav-icon shell-nav-report"
                aria-hidden="true"
              />
              <span>리포트</span>
            </button>
          )
        )}
        {onRecord && (
          <button
            ref={recordButtonRef}
            className="shell-nav-item"
            {...state(activePanel === 'record')}
            onClick={onRecord}
          >
            <span
              className="shell-nav-icon shell-nav-record"
              aria-hidden="true"
            />
            <span>내 기록</span>
          </button>
        )}
      </div>
      {/* My record shows who the visitor is, so its menu replaces this. */}
      {!onRecord && (
        <span className="shell-avatar" aria-label="익명 사용자">
          익
        </span>
      )}
    </nav>
  );
}
