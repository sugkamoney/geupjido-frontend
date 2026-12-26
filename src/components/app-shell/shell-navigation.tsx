import type { RefObject } from 'react';
import type { ShellPanelName } from './types';

export function ShellNavigation({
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
}: {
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
}) {
  return (
    <nav className="shell-navigation" aria-label="주 메뉴" data-layout-region>
      <div className="shell-logo">
        <img src="/assets/images/shell-symbol.svg" alt="급지도" />
      </div>
      <div className="shell-menu-items">
        <button
          ref={mapButtonRef}
          className="shell-nav-item"
          aria-pressed={activePanel === null}
          onClick={onMap}
        >
          <span className="shell-nav-icon shell-nav-map" aria-hidden="true" />
          <span>지도</span>
        </button>
        <button
          className="shell-nav-item"
          aria-pressed={activePanel === 'timeline'}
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
            aria-pressed={onRanking ? activePanel === 'ranking' : undefined}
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
            aria-pressed={activePanel === 'report'}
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
            aria-pressed={activePanel === 'record'}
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
