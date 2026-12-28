import { usePortraitTablet } from '../../../components/app-shell/layout';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { WindowDialog } from '../window/window-dialog';
import { WindowFrame } from '../window/window-frame';
import { LastResult, Notice } from './last-result';
import { useNotice } from './use-notice';
import './record-dialog.css';

export type RecordView = 'result' | 'map';
/** The windows that my record opens over the map. */
export function RecordDialog({
  view,
  source,
  note,
  origin,
  onClose,
  onGone,
}: {
  view: RecordView;
  source: WorldcupSource;
  /** Below the window. The example routes say there that nothing is real. */
  note?: string;
  origin: HTMLElement | null;
  onClose: () => void;
  /** The server no longer has what the panel offered. */
  onGone: () => void;
}) {
  const { notice, say } = useNotice();
  const layout = usePortraitTablet() ? 'tall' : 'split';
  return (
    <WindowDialog origin={origin} onClose={onClose}>
      <div className="wcw-stage record-window" data-view={view}>
        <WindowFrame
          aria-labelledby="worldcup-title"
          closeLabel="내 기록 창 닫기"
          onClose={onClose}
        >
          {view === 'map' ? (
            // The play is not behind this window, so there is no way back to it.
            <SelectionMap source={source} layout={layout} canContinue={false} />
          ) : (
            <LastResult source={source} say={say} onGone={onGone} />
          )}
          <Notice notice={notice} />
        </WindowFrame>
        {note && <small className="worldcup-fixture-note">{note}</small>}
      </div>
    </WindowDialog>
  );
}
