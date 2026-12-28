import { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '../../../components/app-shell/bottom-sheet';
import { useBackLayer } from '../../../components/app-shell/back-layer';
import { CloseButton } from '../../../components/ui';
import { LastResult, Notice } from '../my-record/last-result';
import { RecordPanel } from '../my-record/record-panel';
import { useNotice } from '../my-record/use-notice';
import { ShareButton } from '../results/share-button';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';

/**
 * My record as the screen of its tab. What it opens lives and ends with it, so
 * another tab or a wider window leaves nothing open.
 */
export function RecordScreen({
  source,
  revision,
  note,
  onContinue,
  onGone,
}: {
  source: WorldcupSource;
  /** Changes when a worldcup may have added rounds. */
  revision: number;
  /** Says that the data are examples. The live screen has no line. */
  note?: string;
  onContinue: (origin: HTMLElement) => void;
  /** The server no longer has the result that the record offered. */
  onGone: () => void;
}) {
  const [view, setView] = useState<'result' | 'map' | null>(null);
  const close = () => setView(null);
  const mapOpen = view === 'map';
  useBackLayer(mapOpen, close);
  /** The tile of the map, until the focus is back on it. */
  const tile = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mapOpen) return;
    // A visitor who pressed the tab stays on the tab.
    if (document.activeElement === document.body)
      tile.current?.focus({ preventScroll: true });
    tile.current = null;
  }, [mapOpen]);
  return (
    <div className="record-screen">
      {note && <small className="worldcup-fixture-note">{note}</small>}
      {/* It stays behind the map, so the way back shows what was there. */}
      <div className="record-page" hidden={mapOpen}>
        <RecordPanel
          api={source.api}
          revision={revision}
          onContinue={onContinue}
          onResult={() => setView('result')}
          onMap={(origin) => {
            tile.current = origin;
            setView('map');
          }}
        />
      </div>
      {mapOpen && (
        // The play is not behind this screen, so there is no way on to it.
        <SelectionMap
          layout="stack"
          source={source}
          canContinue={false}
          onBack={close}
        />
      )}
      {view === 'result' && (
        <ResultSheet
          source={source}
          onClose={close}
          onGone={() => {
            close();
            onGone();
          }}
        />
      )}
    </div>
  );
}
function ResultSheet({
  source,
  onClose,
  onGone,
}: {
  source: WorldcupSource;
  onClose: () => void;
  onGone: () => void;
}) {
  const { notice, say } = useNotice();
  return (
    <BottomSheet label="내 급지 감각" onClose={onClose}>
      <div className="wcm-sheet">
        <CloseButton label="60판 결과 닫기" onClick={onClose} />
        <LastResult
          source={source}
          say={say}
          onGone={onGone}
          Share={ShareButton}
        />
      </div>
      <Notice notice={notice} />
    </BottomSheet>
  );
}
