import type { KeyboardEvent, ReactNode } from 'react';
import type { SearchFieldProps } from '../ui/search-field';

export type DisplayLevel = 'gu' | 'zone';
export type MapCommand = 'zoom-in' | 'zoom-out' | 'fit';
/** CSS pixels relative to the map slot; adapters can center inside this frame. */
export type MapFrame = { x: number; y: number; width: number; height: number };
export type ShellDetail = {
  id: string;
  title: string;
  location: string;
  summary?: ReactNode;
  expandedSummary?: ReactNode;
  /** Fixed below the scrollable summary when the mobile sheet is collapsed. */
  collapsedSelection?: ReactNode;
  actions?: ReactNode;
  /** Shows [지도에서 보기] in a sheet above a list; the shell goes to the map. */
  onShowOnMap?: () => void;
  listTitle?: ReactNode;
  content: ReactNode;
};
export type ShellSearch = {
  value: string;
  onValueChange: (value: string) => void;
  results?:
    | ReactNode
    | ((context: {
        finishSelection: () => void;
        focusInput: () => void;
      }) => ReactNode);
  onKeyDown?: (
    event: KeyboardEvent<HTMLInputElement>,
    finishSelection: () => void,
  ) => void;
  resultsOpen?: boolean;
  onResultsOpenChange?: (open: boolean) => void;
  inputProps?: Omit<
    SearchFieldProps,
    'value' | 'onValueChange' | 'label' | 'ref'
  >;
};
/** Each rail panel opening gets its own signal; it aborts on close or switch. */
export type RailPanelContext = {
  signal: AbortSignal;
  onZoneSelected: () => void;
};
/** My record draws its own close button and opens no zone. */
export type RecordPanelContext = { onClose: () => void };
export type RailPanelName = 'ranking' | 'report' | 'record';
export type ShellPanelName = 'timeline' | RailPanelName;
export type AppShellProps = {
  desktopMapOverlay?: ReactNode;
  mobileMapOverlay?: ReactNode;
  map: (context: { frame: MapFrame; level: DisplayLevel }) => ReactNode;
  ranking?: (context: RailPanelContext) => ReactNode;
  /** Desktop-only rail panel; the menu is hidden in the compact shell. */
  report?: (context: RailPanelContext) => ReactNode;
  /** Pass it only where its windows fit; its menu comes and goes with it. */
  record?: (context: RecordPanelContext) => ReactNode;
  timeline?: ReactNode;
  timelineHeader?: ReactNode;
  timelineVisible?: boolean;
  onWorldcupStart?: (origin: HTMLElement) => void;
  /** A worldcup that the host draws as the screen of its tab, mobile only. */
  worldcupTab?: { open: boolean; onClose: () => void };
  detail?: ShellDetail;
  onDetailClose?: () => void;
  search: ShellSearch;
  displayLevel?: DisplayLevel;
  sheetExpanded?: boolean;
  onSheetExpandedChange?: (expanded: boolean) => void;
  onLevelChange?: (level: DisplayLevel) => void;
  onMapCommand?: (command: MapCommand) => void;
  /** Only the review route exposes undecided menu placeholders. */
  review?: boolean;
};
