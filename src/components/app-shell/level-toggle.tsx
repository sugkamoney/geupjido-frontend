import type { DisplayLevel } from './types';

/**
 * 구/권역 display unit: 40×80 above the other map controls (Figma
 * `Level Toggle/Vertical`).
 */
export function LevelToggle({
  level,
  onLevelChange,
}: {
  level: DisplayLevel;
  onLevelChange: (level: DisplayLevel) => void;
}) {
  return (
    <div
      className="shell-level-toggle"
      role="group"
      aria-label="지도 표시 단위"
    >
      <button
        data-level="gu"
        aria-pressed={level === 'gu'}
        onClick={() => onLevelChange('gu')}
      >
        구
      </button>
      <button
        data-level="zone"
        aria-pressed={level === 'zone'}
        onClick={() => onLevelChange('zone')}
      >
        권역
      </button>
    </div>
  );
}
