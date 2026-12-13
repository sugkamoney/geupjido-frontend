import type { DisplayLevel } from './types';

/**
 * 구/권역 display unit. Desktop: vertical 40×80 above the zoom controls
 * (Figma `Level Toggle/Vertical`). Compact: horizontal under the search.
 */
export function LevelToggle({
  level,
  onLevelChange,
  orientation,
}: {
  level: DisplayLevel;
  onLevelChange: (level: DisplayLevel) => void;
  orientation: 'vertical' | 'horizontal';
}) {
  return (
    <div
      className="shell-level-toggle"
      data-orientation={orientation}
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
