import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapControl, PanelHandle } from '../ui';
import { LevelToggle } from './level-toggle';
import { ShellNavigation } from './shell-navigation';
import { DetailPanel, RailPanel, TimelinePanel } from './shell-panels';
import { ShellSearchRow } from './shell-search';
import { closeTopLayer, useBackLayer } from './back-layer';
import { useLayout, useLayoutChange } from './layout';
import { useMapFrame, useShellViewport } from './use-shell-layout';
import type {
  AppShellProps,
  DisplayLevel,
  RailPanelName,
  ShellPanelName,
} from './types';

const railPanels = {
  ranking: { id: 'shell-ranking', label: '랭킹', className: 'shell-ranking' },
  report: {
    id: 'shell-report',
    label: '리포트 패널',
    className: 'shell-report',
  },
  record: {
    id: 'shell-record',
    label: '내 기록 패널',
    className: 'shell-record',
  },
} as const;

export function AppShell({
  map,
  desktopMapOverlay,
  mobileMapOverlay,
  ranking,
  report,
  record,
  timeline,
  timelineHeader,
  timelineVisible = true,
  onWorldcupStart,
  worldcupTab,
  detail,
  onDetailClose,
  search,
  onLevelChange,
  displayLevel,
  sheetExpanded: controlledSheetExpanded,
  onSheetExpandedChange,
  onMapCommand,
  review = false,
}: AppShellProps) {
  const [timelineOpen, setTimelineOpen] = useState(false);
  // One rail panel (ranking, report or record) is open at a time; each opening
  // owns a controller that aborts on close, switch, breakpoint change or
  // unmount.
  const [railSession, setRailSession] = useState<{
    panel: RailPanelName;
    controller: AbortController;
  } | null>(null);
  const railSlots = { ranking, report, record };
  const activeRail =
    railSession &&
    railSlots[railSession.panel] &&
    !railSession.controller.signal.aborted
      ? railSession
      : null;
  /** The opening of a mobile list that the detail lies on as a sheet. */
  const [detailOn, setDetailOn] = useState<AbortController | null>(null);
  const [lastPanel, setLastPanel] = useState<ShellPanelName>('timeline');
  const railReturnFocus = useRef<{
    panel: RailPanelName;
    target: 'menu' | 'detail';
  } | null>(null);
  const rankingButtonRef = useRef<HTMLButtonElement | null>(null);
  const reportButtonRef = useRef<HTMLButtonElement | null>(null);
  const recordButtonRef = useRef<HTMLButtonElement | null>(null);
  const railButtons = {
    ranking: rankingButtonRef,
    report: reportButtonRef,
    record: recordButtonRef,
  };
  const closeRail = (focus: 'menu' | 'detail' | null = null) => {
    if (!activeRail) return;
    railReturnFocus.current = focus && {
      panel: activeRail.panel,
      target: focus,
    };
    activeRail.controller.abort();
    setRailSession(null);
  };
  useLayoutEffect(() => () => activeRail?.controller.abort(), [activeRail]);
  const [localLevel, setLevel] = useState<DisplayLevel>('zone');
  const [localSheetExpanded, setLocalSheetExpanded] = useState(false);
  const level = displayLevel ?? localLevel;
  const sheetExpanded = controlledSheetExpanded ?? localSheetExpanded;
  const setSheetExpanded = (expanded: boolean) => {
    setLocalSheetExpanded(expanded);
    onSheetExpandedChange?.(expanded);
  };
  const [searchEditing, setSearchEditing] = useState(false);
  const [mobileNotice, setMobileNotice] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mapButtonRef = useRef<HTMLButtonElement | null>(null);
  const handleRef = useRef<HTMLButtonElement | null>(null);
  const detailOrigin = useRef<HTMLElement | null>(null);
  const restoreDetailFocus = useRef(false);
  const previousDetail = useRef<string | undefined>(undefined);
  const interactionOrigin = useRef<HTMLElement | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  // The level toggle is swapped (vertical ↔ horizontal) at the breakpoint.
  const levelFocus = useRef<string | null>(null);
  const compact = useLayout() === 'mobile';
  const mobileRanking = compact && activeRail?.panel === 'ranking';
  const mobileWorldcup = compact && !!worldcupTab?.open;
  // A comparison opened above the ranking ends on the map.
  if (mobileWorldcup && railSession) setRailSession(null);
  const detailAbove =
    mobileRanking && !!detail && detailOn === activeRail.controller;
  // The sheet of the map waits there while another tab is open.
  const covered = mobileWorldcup || (mobileRanking && !detailAbove);
  const shownDetail = covered ? undefined : detail;
  useLayoutChange((layout, previous) => {
    const next = layout === 'mobile';
    // The tablet and the desktop still share one shell.
    if (next === (previous === 'mobile')) return;
    // CSS may hide a list before this runs.
    const active =
      document.activeElement === document.body
        ? lastFocused.current
        : document.activeElement;
    levelFocus.current =
      active
        ?.closest('.shell-level-toggle [data-level]')
        ?.getAttribute('data-level') ?? null;
    // The report and the record have no compact menu, so only pull focus out
    // of them when the user was inside or on their menu; ranking keeps its
    // mobile menu as the return target.
    const desktopMenuFocused =
      next &&
      !!active &&
      (active === reportButtonRef.current ||
        active === recordButtonRef.current);
    const desktopRailFocused =
      !!activeRail &&
      activeRail.panel !== 'ranking' &&
      (desktopMenuFocused ||
        !!rootRef.current
          ?.querySelector(`#${railPanels[activeRail.panel].id}`)
          ?.contains(active) ||
        active === handleRef.current);
    closeRail(
      detailRef.current?.contains(active) && detailAbove
        ? 'detail'
        : activeRail?.panel === 'ranking' || desktopRailFocused
          ? 'menu'
          : null,
    );
    if (
      !activeRail &&
      next &&
      (panelRef.current?.contains(active) ||
        active === handleRef.current ||
        desktopMenuFocused)
    )
      mapButtonRef.current?.focus({ preventScroll: true });
    if (detailRef.current?.contains(active))
      closeRef.current?.focus({ preventScroll: true });
    if (searchEditing) inputRef.current?.focus({ preventScroll: true });
    search.onResultsOpenChange?.(false);
    setSearchEditing(false);
    setMobileNotice(false);
  });
  useLayoutEffect(() => {
    const level = levelFocus.current;
    if (!level) return;
    levelFocus.current = null;
    const button = rootRef.current?.querySelector<HTMLElement>(
      `.shell-level-toggle [data-level="${level}"]`,
    );
    // Hidden while compact search is being edited: fall back to the input.
    (button ?? inputRef.current)?.focus({ preventScroll: true });
  }, [compact]);
  const editing = compact && searchEditing;
  const panelOpen = !compact && (timelineOpen || !!activeRail);
  const activePanel: ShellPanelName | null =
    activeRail?.panel ?? (panelOpen ? 'timeline' : null);
  useLayoutEffect(() => {
    if (activeRail || !railReturnFocus.current) return;
    const { panel, target } = railReturnFocus.current;
    // Only the ranking menu is in the compact shell; fall back to the map.
    const menu =
      {
        ranking: rankingButtonRef,
        report: reportButtonRef,
        record: recordButtonRef,
      }[panel].current ?? mapButtonRef.current;
    railReturnFocus.current = null;
    (target === 'detail' ? (closeRef.current ?? menu) : menu)?.focus({
      preventScroll: true,
    });
  }, [activeRail, detail]);
  // The host takes the record away with the width of its windows, and with it
  // the focus that was in its panel or on its menu.
  const hasRecord = !!record;
  useLayoutEffect(() => {
    if (hasRecord || lastFocused.current?.isConnected !== false) return;
    if (document.activeElement === document.body)
      mapButtonRef.current?.focus({ preventScroll: true });
  }, [hasRecord]);
  useShellViewport(rootRef);
  const frame = useMapFrame(
    rootRef,
    mapRef,
    compact,
    activePanel,
    shownDetail?.id,
    sheetExpanded,
    (search.resultsOpen ?? !!search.value) || editing,
    covered,
  );

  useEffect(() => {
    if (detail && previousDetail.current !== detail.id) {
      if (!previousDetail.current)
        detailOrigin.current =
          interactionOrigin.current ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null);
      closeRef.current?.focus({ preventScroll: true });
    }
    previousDetail.current = detail?.id;
  }, [detail]);
  // The zone may be the one that the map had open.
  useEffect(() => {
    if (detailAbove) closeRef.current?.focus({ preventScroll: true });
  }, [detailAbove]);

  // Restore after selection overlays have been removed from the committed tree.
  useLayoutEffect(() => {
    if (detail || !restoreDetailFocus.current) return;
    restoreDetailFocus.current = false;
    const origin = detailOrigin.current;
    if (
      origin?.isConnected &&
      !origin.closest('[inert], [hidden]') &&
      !hasHiddenAncestor(origin)
    )
      origin.focus({ preventScroll: true });
    else
      (mobileRanking ? rankingButtonRef : mapButtonRef).current?.focus({
        preventScroll: true,
      });
  }, [detail, mobileRanking]);

  useLayoutEffect(() => {
    if (!detail || !compact || sheetExpanded) return;
    const active =
      document.activeElement === document.body
        ? lastFocused.current
        : document.activeElement;
    if (
      active instanceof HTMLElement &&
      detailRef.current?.contains(active) &&
      hasHiddenAncestor(active)
    ) {
      const selection = detailRef.current.querySelector<HTMLElement>(
        '.shell-detail-selection button, .shell-detail-selection a',
      );
      (selection ?? closeRef.current)?.focus({ preventScroll: true });
    }
  }, [detail, compact, sheetExpanded]);

  const closeDetail = (restoreFocus = true) => {
    setSheetExpanded(false);
    restoreDetailFocus.current = restoreFocus;
    setDetailOn(null);
    onDetailClose?.();
  };
  useBackLayer(!!shownDetail, () => closeDetail());
  const changeLevel = (next: DisplayLevel) => {
    setLevel(next);
    if (next === 'gu' && detail) closeDetail(false);
    onLevelChange?.(next);
  };
  const openRail = (panel: RailPanelName) => {
    if (mobileWorldcup) worldcupTab?.onClose();
    if (activeRail?.panel === panel) {
      if (compact) closeTopLayer();
      return;
    }
    // Switching panels cancels the previous panel's in-flight work.
    activeRail?.controller.abort();
    setLastPanel(panel);
    setTimelineOpen(false);
    setMobileNotice(false);
    setRailSession({ panel, controller: new AbortController() });
  };
  /** Only the ranking is in the compact shell. */
  const slotOf = (panel: RailPanelName) =>
    compact && panel !== 'ranking' ? undefined : railSlots[panel];
  const activeContent = activeRail && slotOf(activeRail.panel);
  const restorableRail =
    lastPanel !== 'timeline' && slotOf(lastPanel) ? lastPanel : null;
  const collapse = () => {
    if (activeRail) {
      closeRail('menu');
      return;
    }
    handleRef.current?.focus({ preventScroll: true });
    if (!timelineOpen && restorableRail) openRail(restorableRail);
    else setTimelineOpen((open) => !open);
  };
  const openMap = () => {
    if (mobileWorldcup) worldcupTab?.onClose();
    else if (compact && !activeRail) closeTopLayer();
    if (detailAbove) setSheetExpanded(false);
    closeRail();
    setTimelineOpen(false);
    setMobileNotice(false);
  };
  const worldcup = (origin: HTMLElement) => {
    if (mobileWorldcup) {
      closeTopLayer();
      return;
    }
    closeRail();
    setLastPanel('timeline');
    if (compact && onWorldcupStart) onWorldcupStart(origin);
    else if (compact) setMobileNotice(true);
    else setTimelineOpen(true);
  };

  return (
    <main
      ref={rootRef}
      className="app-shell"
      data-panel-open={panelOpen}
      data-active-panel={activePanel ?? undefined}
      data-detail-open={!!shownDetail}
      data-compact={compact}
      onFocusCapture={(event) => {
        lastFocused.current = event.target;
        if (!shownDetail && event.target instanceof HTMLElement)
          interactionOrigin.current = event.target;
      }}
      onPointerDownCapture={(event) => {
        if (!shownDetail && event.target instanceof Element)
          interactionOrigin.current = event.target.closest('.shell-search-row')
            ? inputRef.current
            : event.target.closest<HTMLElement>('button, a, input, [tabindex]');
      }}
      onKeyDown={(event) => {
        if (
          !detailAbove ||
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        closeDetail();
      }}
    >
      <div
        ref={mapRef}
        className="shell-map-slot"
        inert={editing || mobileRanking || mobileWorldcup}
        data-layout-region
      >
        {map({ frame, level: detail ? 'zone' : level })}
        {compact ? mobileMapOverlay : desktopMapOverlay}
      </div>
      <div inert={editing}>
        <ShellNavigation
          tabs={compact}
          activePanel={mobileWorldcup ? 'timeline' : activePanel}
          onRanking={ranking ? () => openRail('ranking') : undefined}
          rankingButtonRef={rankingButtonRef}
          onReport={slotOf('report') ? () => openRail('report') : undefined}
          reportButtonRef={reportButtonRef}
          onRecord={slotOf('record') ? () => openRail('record') : undefined}
          recordButtonRef={recordButtonRef}
          review={review}
          mapButtonRef={mapButtonRef}
          onMap={openMap}
          onWorldcup={worldcup}
        />
        {activePanel === 'timeline' && (
          <TimelinePanel
            panelRef={panelRef}
            content={timeline}
            header={timelineHeader}
            visible={timelineVisible}
            onStart={onWorldcupStart}
          />
        )}
        {!compact && (
          <PanelHandle
            ref={handleRef}
            className="shell-panel-handle"
            expanded={panelOpen}
            aria-controls={
              activeRail
                ? railPanels[activeRail.panel].id
                : !panelOpen && restorableRail
                  ? railPanels[restorableRail].id
                  : 'shell-timeline'
            }
            onClick={collapse}
          />
        )}
        {detailAbove && (
          <div
            className="shell-dim"
            aria-hidden="true"
            onClick={() => closeDetail()}
          />
        )}
        {shownDetail && (
          <DetailPanel
            key={shownDetail.id}
            panelRef={detailRef}
            detail={shownDetail}
            compact={compact}
            above={detailAbove}
            onShowOnMap={
              detailAbove && shownDetail.onShowOnMap
                ? () => {
                    // The button goes away with the list.
                    closeRef.current?.focus({ preventScroll: true });
                    openMap();
                    shownDetail.onShowOnMap?.();
                  }
                : undefined
            }
            expanded={sheetExpanded}
            onExpandedChange={setSheetExpanded}
            onClose={() => closeDetail()}
            closeRef={closeRef}
          />
        )}
        <div
          className="shell-map-controls"
          inert={mobileRanking || mobileWorldcup}
          data-layout-region
          aria-label="지도 조작"
        >
          {!compact && (
            <LevelToggle
              level={detail ? 'zone' : level}
              onLevelChange={changeLevel}
              orientation="vertical"
            />
          )}
          <div className="shell-zoom-controls">
            <MapControl
              icon="Plus"
              disabled={!onMapCommand}
              onClick={() => onMapCommand?.('zoom-in')}
            />
            <MapControl
              icon="Minus"
              disabled={!onMapCommand}
              onClick={() => onMapCommand?.('zoom-out')}
            />
          </div>
          <MapControl
            icon="Expand"
            disabled={!onMapCommand}
            onClick={() => onMapCommand?.('fit')}
          />
        </div>
        {compact && mobileNotice && (
          <div className="shell-mobile-notice" role="status">
            <p>월드컵을 준비하고 있어요.</p>
            <button onClick={() => setMobileNotice(false)}>안내 닫기</button>
          </div>
        )}
      </div>
      <div inert={mobileRanking || mobileWorldcup}>
        <ShellSearchRow
          search={search}
          compact={compact}
          editing={editing}
          onEditingChange={setSearchEditing}
          onSelection={() => {
            detailOrigin.current = inputRef.current;
            interactionOrigin.current = inputRef.current;
          }}
          level={detail ? 'zone' : level}
          onLevelChange={changeLevel}
          inputRef={inputRef}
        />
      </div>
      {activeRail && activeContent && (
        <RailPanel
          key={activeRail.panel}
          {...railPanels[activeRail.panel]}
          compact={compact}
          inert={detailAbove || mobileWorldcup}
          onClose={() => closeRail('menu')}
          content={activeContent}
          signal={activeRail.controller.signal}
          onZoneSelected={() => {
            if (activeRail.controller.signal.aborted) return;
            if (compact) {
              // Back to the row, which stays in its place under the sheet.
              detailOrigin.current = interactionOrigin.current;
              setDetailOn(activeRail.controller);
              return;
            }
            const menu = railButtons[activeRail.panel].current;
            interactionOrigin.current = menu;
            detailOrigin.current = menu;
            closeRef.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </main>
  );
}

function hasHiddenAncestor(element: HTMLElement) {
  let node: HTMLElement | null = element;
  while (node) {
    if (
      getComputedStyle(node).display === 'none' ||
      getComputedStyle(node).visibility === 'hidden'
    )
      return true;
    node = node.parentElement;
  }
  return false;
}
