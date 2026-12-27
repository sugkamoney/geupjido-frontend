import { useState, type ComponentType } from 'react';
import { MapBasisSwitch, MapBasisToast } from '../map-basis/basis-switch';
import type { MapBasis } from '../map-basis/model';
import type { MapStatusCardProps } from './map-status-slot';
import { useMapStatus } from './use-map-status';
import './mobile-map-bar.css';

/**
 * The basis switch beside the search and the status chip above the tab bar.
 * A phone has the same places for them at all times, so CSS alone sets them.
 */
export function MobileMapBar({
  basis,
  onBasisChange,
  statusRenderer: StatusRenderer,
}: {
  basis: MapBasis;
  onBasisChange: (basis: MapBasis) => void;
  statusRenderer?: ComponentType<MapStatusCardProps>;
}) {
  const [revision, setRevision] = useState(0);
  return (
    <div className="exploration-mobile-bar">
      <MapBasisSwitch
        basis={basis}
        onChange={(next) => {
          setRevision((value) => value + 1);
          onBasisChange(next);
        }}
      />
      <MapBasisToast basis={basis} revision={revision} />
      {StatusRenderer && <Status basis={basis} renderer={StatusRenderer} />}
    </div>
  );
}

function Status({
  basis,
  renderer: Renderer,
}: {
  basis: MapBasis;
  renderer: ComponentType<MapStatusCardProps>;
}) {
  return <Renderer basis={basis} sheet {...useMapStatus()} />;
}
