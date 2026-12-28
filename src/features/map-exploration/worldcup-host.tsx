import { useEffect, useState, type ReactNode } from 'react';
import type { AppShellProps } from '../../components/app-shell/types';
import {
  RecordDialog,
  type RecordView,
} from '../worldcup/my-record/record-dialog';
import { RecordScreen } from '../worldcup/mobile/record-screens';
import { RecordPanel } from '../worldcup/my-record/record-panel';
import type { Choice, Match, WorldcupSource } from '../worldcup/source';
import {
  currentWorldcupSurface,
  useWorldcupSurface,
} from '../worldcup/use-media';
import { WorldcupDialog } from '../worldcup/worldcup-dialog';
import type { Zone, ZoneDetail } from './types';

/** Owns the worldcup and my record of the map page, and their windows. */
export function useWorldcupHost({
  source,
  live,
  detail,
  startOpen,
  onStarted,
  onOpen,
  onPick,
}: {
  source: WorldcupSource;
  live: boolean;
  /** The open zone, once loaded: a single complex has nothing to compare. */
  detail?: ZoneDetail;
  /** Opens the worldcup with the page, for a shared link. */
  startOpen: boolean;
  onStarted?: () => void;
  onOpen: () => void;
  /** A pick that was saved. */
  onPick: (match: Match, choice: Exclude<Choice, 'skip'>) => void;
}): {
  open: (origin: HTMLElement, zone?: Zone) => void;
  /** On a phone the worldcup is the screen of a tab, not a window. */
  worldcupTab: AppShellProps['worldcupTab'];
  record?: AppShellProps['record'];
  /** Grows whenever the visitor's own numbers may have changed. */
  revision: number;
  screens: ReactNode;
} {
  const [revision, setRevision] = useState(0);
  const [worldcup, setWorldcup] = useState<{
    zone?: Zone;
    origin: HTMLElement | null;
  } | null>(startOpen ? { origin: null } : null);
  useEffect(() => {
    if (startOpen) onStarted?.();
  }, [startOpen, onStarted]);
  /** Counts the presses on a comparison that has a single complex; 0 hides. */
  const [alone, setAlone] = useState(0);
  useEffect(() => {
    if (!alone) return;
    const timer = setTimeout(() => setAlone(0), 2200);
    return () => clearTimeout(timer);
  }, [alone]);
  const [picks, setPicks] = useState(0);
  const open = (origin: HTMLElement, zone?: Zone) => {
    if (
      currentWorldcupSurface() !== 'legacy' &&
      zone &&
      detail?.zone.id === zone.id &&
      detail.apartments.length === 1
    ) {
      setAlone((n) => n + 1);
      return;
    }
    onOpen();
    setWorldcup({ zone, origin });
  };
  const close = () => {
    setWorldcup(null);
    setRevision((n) => n + 1);
  };
  /** A tab on a phone and a panel on a desktop; the tablet has none yet. */
  const surface = useWorldcupSurface();
  const [recordWindow, setRecordWindow] = useState<{
    view: RecordView;
    origin: HTMLElement;
  } | null>(null);
  // Growing the browser again must not bring the window back.
  if (recordWindow && surface !== 'window') setRecordWindow(null);
  const note = live ? undefined : source.label;
  const onGone = () => {
    setRecordWindow(null);
    setRevision((n) => n + 1);
  };
  const screen: AppShellProps['record'] = () => (
    <RecordScreen
      source={source}
      revision={revision}
      note={note}
      onContinue={(origin) => open(origin)}
      onGone={onGone}
    />
  );
  const panel: AppShellProps['record'] = ({ onClose }) => (
    <RecordPanel
      api={source.api}
      revision={revision}
      onClose={onClose}
      onContinue={(origin) => open(origin)}
      onResult={(origin) => setRecordWindow({ view: 'result', origin })}
      onMap={(origin) => setRecordWindow({ view: 'map', origin })}
    />
  );
  return {
    open,
    worldcupTab: { open: !!worldcup, onClose: close },
    record: { screen, window: panel, legacy: undefined }[surface],
    revision,
    screens: (
      <>
        {alone > 0 && (
          <p key={alone} className="worldcup-say" data-page role="alert">
            <span>아직 이 권역에는 비교할 단지가 한 곳뿐이에요</span>
          </p>
        )}
        {worldcup && (
          <WorldcupDialog
            source={source}
            screenNote={note}
            revision={revision}
            onRefresh={() => setRevision((n) => n + 1)}
            zone={worldcup.zone}
            count={picks}
            origin={worldcup.origin}
            onClose={close}
            onSuccess={(match, choice) => {
              if (choice === 'skip') return;
              setPicks((n) => n + 1);
              onPick(match, choice);
            }}
          />
        )}
        {recordWindow && (
          <RecordDialog
            view={recordWindow.view}
            source={source}
            note={note}
            origin={recordWindow.origin}
            onClose={() => setRecordWindow(null)}
            onGone={onGone}
          />
        )}
      </>
    ),
  };
}
