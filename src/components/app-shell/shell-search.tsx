import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { SearchField } from '../ui';
import { useBackLayer } from './back-layer';
import { useStatusChip } from './layout';
import type { ShellSearch } from './types';

/**
 * A narrow field shortens its placeholder: under 200 (Figma 1209:8989), on a
 * phone under 170.
 */
function useShortField(
  input: RefObject<HTMLInputElement | null>,
  compact: boolean,
) {
  const narrow = useStatusChip() || compact;
  const [short, setShort] = useState(false);
  useLayoutEffect(() => {
    const field = input.current?.closest('.ui-search-field');
    if (!narrow || !field || !window.ResizeObserver) return;
    const limit = compact ? 170 : 200;
    const measure = () => setShort(field.getBoundingClientRect().width < limit);
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    measure();
    return () => observer.disconnect();
  }, [input, narrow, compact]);
  return narrow && short;
}

export function ShellSearchRow({
  search,
  compact,
  editing,
  onEditingChange,
  onSelection,
  inputRef,
}: {
  search: ShellSearch;
  compact: boolean;
  editing: boolean;
  onEditingChange: (open: boolean) => void;
  onSelection: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const suppressOpen = useRef(false);
  const shortField = useShortField(inputRef, compact);
  const close = () => {
    onEditingChange(false);
    search.onResultsOpenChange?.(false);
    suppressOpen.current = true;
    inputRef.current?.focus({ preventScroll: true });
    queueMicrotask(() => {
      suppressOpen.current = false;
    });
  };
  useBackLayer(editing, close);
  /**
   * On a phone the click opens the search, not the pointer going down: the
   * back button comes in under the finger and would take the same press.
   */
  const press = (event: MouseEvent<HTMLDivElement>) => {
    const input = inputRef.current;
    if (!compact || editing || !input) return;
    if ((event.target as Element).closest('button')) return;
    search.onResultsOpenChange?.(true);
    onEditingChange(true);
    input.focus({ preventScroll: true });
    // The press chose no place in a field that moves.
    input.setSelectionRange(search.value.length, search.value.length);
  };
  const finishSelection = () => {
    onSelection();
    close();
  };
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
      return;
    if (event.key === 'Escape') {
      if (editing) {
        event.preventDefault();
        close();
      }
      return;
    }
    if (event.defaultPrevented || !editing || event.key !== 'Tab') return;
    const controls = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        'input, button:not(:disabled), [tabindex="0"]',
      ),
    ].filter((element) => element.getClientRects().length > 0);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };
  return (
    <div
      className="shell-search-row"
      data-editing={editing}
      data-layout-region
      role={editing ? 'dialog' : undefined}
      aria-modal={editing || undefined}
      aria-label={editing ? '지역 검색' : undefined}
      onKeyDown={keyboard}
      data-search-feature={search.resultsOpen !== undefined || undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          search.onResultsOpenChange?.(false);
      }}
    >
      <div className="shell-search-input-row" onClick={press}>
        {editing && (
          <button
            type="button"
            className="ui-control shell-search-back"
            aria-label="검색 닫기"
            onClick={close}
          >
            <img src="/assets/icons/back.svg" width={24} height={24} alt="" />
          </button>
        )}
        <SearchField
          placeholder={shortField ? '권역, 단지 검색' : undefined}
          {...search.inputProps}
          ref={inputRef}
          label="지역 검색"
          onKeyDown={(event) => {
            search.inputProps?.onKeyDown?.(event);
            search.onKeyDown?.(event, finishSelection);
            if (
              compact &&
              event.defaultPrevented &&
              !event.isPropagationStopped() &&
              (event.key === 'ArrowDown' || event.key === 'ArrowUp')
            )
              onEditingChange(true);
          }}
          value={search.value}
          onValueChange={(value) => {
            search.onValueChange(value);
            if (compact) onEditingChange(true);
          }}
          onFocus={() => {
            // On a phone a press or a key opens the search: the focus alone
            // may only be back from a closed sheet or another app.
            if (!suppressOpen.current && (!compact || editing))
              search.onResultsOpenChange?.(true);
          }}
          onPointerDown={() => {
            if (!compact || editing) search.onResultsOpenChange?.(true);
          }}
        />
      </div>
      {(search.resultsOpen ?? (editing || !!search.value)) && (
        <div
          className="shell-search-results"
          data-layout-region
          aria-label="검색 콘텐츠"
        >
          <SearchContent
            results={search.results}
            finishSelection={finishSelection}
            focusInput={() => inputRef.current?.focus({ preventScroll: true })}
          />
        </div>
      )}
    </div>
  );
}

function SearchContent({
  results,
  finishSelection,
  focusInput,
}: {
  results: ShellSearch['results'];
  finishSelection: () => void;
  focusInput: () => void;
}) {
  return typeof results === 'function'
    ? results({ finishSelection, focusInput })
    : (results ?? <p>검색을 준비하고 있어요.</p>);
}
