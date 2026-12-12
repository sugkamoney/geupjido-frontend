import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ZoneGradeCard } from './zone-detail-basis';
import { toZone } from './api/live-source';
import { parseZones } from './api/validation';
import { zoneRecord } from './api/test-data';

it('keeps the 정보 없음 text on the detail card while the chip uses —', () => {
  const zone = toZone(parseZones([{ ...zoneRecord, initialTier: null }])[0]!);
  render(<ZoneGradeCard zone={zone} />);
  expect(screen.getByText('정보 없음', { exact: true })).toBeInTheDocument();
  expect(screen.queryByText('—')).not.toBeInTheDocument();
});
