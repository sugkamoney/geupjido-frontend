import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MAP_BASES, basisLabel, basisShortLabel, type MapBasis } from './model';
import swapIcon from './assets/basis-swap.svg';
import './basis-switch.css';

export const BASIS_TOAST_MS = 2400;

/** Radio group: one tab stop, arrows move and select, like native radios. */
export function MapBasisSwitch({
  basis,
  onChange,
}: {
  basis: MapBasis;
  onChange: (basis: MapBasis) => void;
}) {
  const buttons = useRef(new Map<MapBasis, HTMLButtonElement>());
  const select = (next: MapBasis, focus = false) => {
    if (focus) buttons.current.get(next)?.focus();
    if (next !== basis) onChange(next);
  };
  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    focused: MapBasis,
  ) => {
    // Leave browser shortcuts such as Alt+← (back) alone.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = MAP_BASES.indexOf(focused);
    const last = MAP_BASES.length - 1;
    const target = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowUp: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      ArrowDown: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(MAP_BASES[target]!, true);
  };
  return (
    <div className="map-basis-switch" role="radiogroup" aria-label="급지 기준">
      {MAP_BASES.map((value) => (
        <button
          key={value}
          ref={(node) => {
            if (node) buttons.current.set(value, node);
            else buttons.current.delete(value);
          }}
          type="button"
          role="radio"
          aria-checked={value === basis}
          aria-label={basisLabel[value]}
          tabIndex={value === basis ? 0 : -1}
          className="map-basis-option"
          data-basis={value}
          onClick={() => select(value)}
          onKeyDown={(event) => onKeyDown(event, value)}
        >
          <span className="map-basis-icon" aria-hidden="true" />
          {basisShortLabel[value]}
        </button>
      ))}
    </div>
  );
}

/**
 * Shows which basis is on screen for 2.4s after each change. The status
 * region stays mounted so screen readers announce the new text.
 */
export function MapBasisToast({
  basis,
  revision,
}: {
  basis: MapBasis;
  /** Increment on every user change; 0 means nothing to announce yet. */
  revision: number;
}) {
  const [expiredRevision, setExpiredRevision] = useState(0);
  useEffect(() => {
    if (!revision) return;
    const timer = setTimeout(
      () => setExpiredRevision(revision),
      BASIS_TOAST_MS,
    );
    return () => clearTimeout(timer);
  }, [revision]);
  const visible = !!revision && expiredRevision !== revision;
  return (
    <div className="map-basis-toast-region" role="status">
      {visible && (
        <div key={revision} className="map-basis-toast" data-basis={basis}>
          <img src={swapIcon} alt="" />
          <span>{basisLabel[basis]}를 보고 있어요</span>
          {basis === 'vote' && (
            <span className="map-basis-toast-note">회색은 모으는 중이에요</span>
          )}
        </div>
      )}
    </div>
  );
}
