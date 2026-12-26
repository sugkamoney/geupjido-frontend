import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SelectionBand, ZoneSelection } from '../api/contracts';
import type { ZoneOutlines } from './outlines';
import { ZoneMap, type MapZone } from './zone-map';

const box = (x: number, y: number, size: number) =>
  `M${x},${y} ${x + size},${y} ${x + size},${y + size} ${x},${y + size}z`;
/** 200 × 340 on screen, so 142px stay empty on both sides of 484. */
const outlines: ZoneOutlines = {
  width: 2000,
  height: 3400,
  zones: {
    nonhyeon: { name: '논현', d: box(0, 0, 500), center: [250, 250] },
    jongam: { name: '종암', d: box(1000, 0, 30), center: [1015, 15] },
    banpo: { name: '반포', d: box(1040, 0, 500), center: [1290, 250] },
    sinchon: { name: '신천', d: box(0, 1000, 500), center: [250, 1250] },
    wolgok: { name: '월곡', d: box(1000, 1000, 500), center: [1250, 1250] },
    jamsil: { name: '잠실', d: box(0, 2000, 500), center: [250, 2250] },
  },
};
const selection = (
  zoneId: string,
  comparisonCount: number,
  selectionCount: number,
  band: SelectionBand,
): ZoneSelection => ({
  zoneId,
  comparisonCount,
  selectionCount,
  selectionRatePercent: comparisonCount
    ? (selectionCount / comparisonCount) * 100
    : null,
  band,
  hasSelection: selectionCount > 0,
});
const selections = [
  selection('wolgok', 10, 1, 'BELOW_30'),
  selection('nonhyeon', 8, 6, 'AT_LEAST_70'),
  // Not in the outline file: a zone the service added later.
  selection('new-zone', 9, 3, 'FROM_30_TO_BELOW_70'),
  selection('jongam', 3, 3, 'LOW_SAMPLE'),
  selection('banpo', 0, 0, 'NO_COMPARISON'),
  selection('sinchon', 6, 2, 'FROM_30_TO_BELOW_70'),
];
const onSelect = vi.fn<(zone: MapZone) => void>();
function Subject({
  first,
  values = selections,
}: {
  first?: MapZone;
  values?: ZoneSelection[];
}) {
  const [selected, setSelected] = useState(first);
  return (
    <ZoneMap
      outlines={outlines}
      selections={values}
      selected={selected}
      onSelect={(zone) => {
        onSelect(zone);
        setSelected(zone);
      }}
    />
  );
}
let width = 484;
beforeEach(() => {
  width = 484;
  onSelect.mockClear();
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(100, 50, width, (width * 340) / 484),
  );
});
afterEach(cleanup);
const map = () =>
  screen.getByRole('group', {
    name: '권역마다 지금까지 고른 비율을 칠한 지도',
  });
const zone = (name: RegExp) => screen.getByRole('button', { name });
const bandOf = (id: string) =>
  map().querySelector(`[data-zone="${id}"]`)?.getAttribute('data-band');
/** A click at a point of the outlines, on whatever the browser finds there. */
const clickAt = (x: number, y: number, target: Element = map()) => {
  const scale = width / 4840;
  fireEvent.click(target, {
    clientX: 100 + (x + 1420) * scale,
    clientY: 50 + y * scale,
  });
};

it('colours every zone by the band of the server', () => {
  render(<Subject />);
  expect(bandOf('banpo')).toBe('NO_COMPARISON');
  expect(bandOf('jongam')).toBe('LOW_SAMPLE');
  expect(bandOf('wolgok')).toBe('BELOW_30');
  expect(bandOf('sinchon')).toBe('FROM_30_TO_BELOW_70');
  expect(bandOf('nonhyeon')).toBe('AT_LEAST_70');
  // In the file but not in the answer: drawn, and not one of the five colours.
  expect(bandOf('jamsil')).toBe('NO_COMPARISON');
});
it('skips a zone without an outline but still counts it in the bubble', () => {
  render(<Subject first={{ id: 'new-zone', name: '새권역' }} />);
  expect(map().querySelector('[data-zone="new-zone"]')).toBeNull();
  expect(map().querySelector('.wcs-selected')).toBeNull();
  expect(screen.getByText('새권역').parentElement).toHaveTextContent(
    '새권역비교 9판 중 3판 선택33%',
  );
});
it('outlines the open zone and says how often it was picked', () => {
  render(<Subject first={{ id: 'nonhyeon', name: '논현' }} />);
  expect(map().querySelector('.wcs-selected')).toHaveAttribute(
    'd',
    outlines.zones.nonhyeon!.d,
  );
  expect(screen.getByText('논현').parentElement).toHaveTextContent(
    '논현비교 8판 중 6판 선택75%',
  );
  expect(zone(/^논현/)).toHaveAttribute('aria-current', 'true');
  expect(zone(/^월곡/)).not.toHaveAttribute('aria-current');
});
it('has no bubble before a zone is open', () => {
  render(<Subject />);
  expect(screen.queryByText(/비교 \d+판 중 \d+판 선택$/)).toBeNull();
});
it('explains the six marks of the legend in the order of the design', () => {
  render(<Subject />);
  expect(
    screen.getAllByRole('listitem').map((item) => item.textContent),
  ).toEqual([
    '비교 없음',
    '1~4판',
    '지금 보는 권역',
    '30% 미만',
    '30% 이상',
    '70% 이상',
  ]);
});
it('explains the colours, or how to get the first one', () => {
  const { rerender } = render(<Subject />);
  expect(
    screen.getByText(
      '지금까지 고른 비율이에요. 날짜와 상관없이 다른 권역끼리 비교한 판만 모아요.',
    ),
  ).toBeVisible();
  rerender(<Subject values={[selection('nonhyeon', 0, 0, 'NO_COMPARISON')]} />);
  expect(
    screen.getByText(
      '다른 권역 단지끼리 붙었을 때 한 곳을 고르면 색이 채워져요.',
    ),
  ).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
});

it('opens the compared zone under the pointer', () => {
  render(<Subject />);
  clickAt(100, 100, zone(/^논현/));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({
    id: 'nonhyeon',
    name: '논현',
  });
});
it('trusts the browser over the whole pixels of a click', () => {
  render(
    <Subject
      values={[
        selection('jongam', 3, 3, 'LOW_SAMPLE'),
        selection('banpo', 8, 6, 'AT_LEAST_70'),
      ]}
    />,
  );
  // Rounded, the point is already in 반포, 1px beside 종암.
  clickAt(1045, 15, zone(/^종암/));
  expect(onSelect).toHaveBeenLastCalledWith({ id: 'jongam', name: '종암' });
});
it('takes the nearest compared zone within 12px of a miss', () => {
  render(<Subject />);
  // 11px into 반포, which has no comparison, beside the 3px of 종암.
  clickAt(1140, 15, map().querySelector('[data-zone="banpo"]')!);
  expect(onSelect).toHaveBeenLastCalledWith({ id: 'jongam', name: '종암' });
  onSelect.mockClear();
  clickAt(1160, 15, map().querySelector('[data-zone="banpo"]')!);
  clickAt(700, 700);
  expect(onSelect).not.toHaveBeenCalled();
});
it('keeps the 12px of the screen when the map is drawn smaller', () => {
  width = 242;
  render(<Subject />);
  // 20 units of 0.1px are 1px here, so 12px reach 240 units.
  clickAt(1260, 15, map().querySelector('[data-zone="banpo"]')!);
  expect(onSelect).toHaveBeenLastCalledWith({ id: 'jongam', name: '종암' });
  onSelect.mockClear();
  clickAt(1280, 15, map().querySelector('[data-zone="banpo"]')!);
  expect(onSelect).not.toHaveBeenCalled();
});
it('names under the pointer what a click would open', () => {
  render(<Subject />);
  const move = (x: number, y: number, target: Element = map()) =>
    fireEvent.pointerMove(target, {
      clientX: 100 + (x + 1420) / 10,
      clientY: 50 + y / 10,
    });
  move(100, 100, zone(/^논현/));
  expect(screen.getByTitle('논현, 비교 8판 중 6판 선택')).toBeVisible();
  move(1100, 15, map().querySelector('[data-zone="banpo"]')!);
  expect(screen.getByTitle('종암, 비교 3판 중 3판 선택')).toBeVisible();
  move(1400, 300, map().querySelector('[data-zone="banpo"]')!);
  expect(screen.getByTitle('반포, 비교 없음')).toBeVisible();
  move(700, 700);
  expect(screen.queryByTitle(/비교/)).toBeNull();
  move(100, 100, zone(/^논현/));
  fireEvent.pointerLeave(map());
  expect(screen.queryByTitle(/비교/)).toBeNull();
});

const stops = () => map().querySelectorAll('[tabindex="0"]');
const press = (key: string, repeat = false) =>
  fireEvent.keyDown(document.activeElement!, { key, repeat });
it('stops Tab once and walks the compared zones in the order of the server', () => {
  render(<Subject />);
  expect(stops()).toHaveLength(1);
  (stops()[0] as SVGElement).focus();
  expect(zone(/^월곡, 비교 10판 중 1판 선택$/)).toHaveFocus();
  press('ArrowRight');
  expect(zone(/^논현, 비교 8판 중 6판 선택$/)).toHaveFocus();
  // The zone without an outline and the one never compared are passed over.
  press('ArrowDown');
  expect(zone(/^종암, 비교 3판 중 3판 선택$/)).toHaveFocus();
  press('ArrowRight');
  expect(zone(/^신천/)).toHaveFocus();
  press('ArrowRight');
  expect(zone(/^월곡/)).toHaveFocus();
  press('ArrowLeft');
  press('ArrowUp');
  expect(zone(/^종암/)).toHaveFocus();
  expect(stops()).toHaveLength(1);
  expect(stops()[0]).toBe(document.activeElement);
  expect(onSelect).not.toHaveBeenCalled();
});
it('opens the focused zone with Enter and Space, not with a held key', () => {
  render(<Subject />);
  (stops()[0] as SVGElement).focus();
  press('Enter', true);
  press(' ', true);
  expect(onSelect).not.toHaveBeenCalled();
  press('Enter');
  expect(onSelect).toHaveBeenLastCalledWith({ id: 'wolgok', name: '월곡' });
  press('ArrowRight');
  press(' ');
  expect(onSelect).toHaveBeenLastCalledWith({ id: 'nonhyeon', name: '논현' });
});
it('starts the keyboard at the open zone, also after the arrow keys', () => {
  const props = { outlines, selections, onSelect };
  const { rerender } = render(
    <ZoneMap {...props} selected={{ id: 'sinchon', name: '신천' }} />,
  );
  expect(stops()).toHaveLength(1);
  expect(stops()[0]).toBe(zone(/^신천/));
  (stops()[0] as SVGElement).focus();
  press('ArrowRight');
  expect(stops()[0]).toBe(zone(/^월곡/));
  // A record on the left opened another zone.
  rerender(<ZoneMap {...props} selected={{ id: 'jongam', name: '종암' }} />);
  expect(stops()).toHaveLength(1);
  expect(stops()[0]).toBe(zone(/^종암/));
});
