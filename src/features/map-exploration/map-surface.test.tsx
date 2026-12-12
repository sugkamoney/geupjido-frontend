import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MapSurface } from './map-surface';
import { FixtureMapAdapter } from './fixture-adapter';
import { fixtures } from './fixtures';
import type { ExplorationData } from './types';
import { toZone } from './api/live-source';
import { parseZones } from './api/validation';
import { zoneRecord } from './api/test-data';

function setup(data: ExplorationData = fixtures) {
  const adapter = new FixtureMapAdapter();
  const frame = { x: 0, y: 0, width: 1000, height: 800 };
  adapter.setViewport({ width: 1000, height: 800 }, frame);
  adapter.center(fixtures.zones[0]!.point, 12.9);
  const onLabel = vi.fn(),
    onApartment = vi.fn();
  const view = render(
    <MapSurface
      adapter={adapter}
      frame={frame}
      data={data}
      onLabel={onLabel}
      onApartment={onApartment}
    />,
  );
  return { adapter, onLabel, ...view };
}
function pointer(
  node: HTMLElement,
  type: string,
  x = 100,
  y = 100,
  pointerType = 'touch',
  id = 1,
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.defineProperties(event, {
    pointerType: { value: pointerType },
    pointerId: { value: id },
  });
  fireEvent(node, event);
}
afterEach(() => vi.useRealTimers());
describe('map hover and input isolation', () => {
  it('uses 100ms entry, immediate hover transfer and 120ms exit, and cancels pending hover on camera movement', () => {
    vi.useFakeTimers();
    const { adapter } = setup();
    const first = screen.getByRole('button', { name: '권역 압구정' }),
      second = screen.getByRole('button', { name: '권역 청담' });
    pointer(first, 'pointerover', 0, 0, 'mouse');
    act(() => vi.advanceTimersByTime(99));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('tooltip')).toHaveTextContent('압구정');
    pointer(first, 'pointerout', 0, 0, 'mouse');
    pointer(second, 'pointerover', 0, 0, 'mouse');
    expect(screen.getByRole('tooltip')).toHaveTextContent('청담');
    pointer(second, 'pointerout', 0, 0, 'mouse');
    act(() => vi.advanceTimersByTime(119));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    pointer(first, 'pointerover', 0, 0, 'mouse');
    act(() => adapter.pan({ x: 10, y: 0 }));
    act(() => vi.advanceTimersByTime(100));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
  it('ignores the retargeted click that lands on another label after a touch selection', () => {
    const { onLabel } = setup(),
      first = screen.getByRole('button', { name: '권역 압구정' }),
      second = screen.getByRole('button', { name: '권역 청담' });
    pointer(first, 'pointerdown');
    pointer(first, 'pointerup');
    // WebKit: the tapped label left the page, so its compatibility click hits a new label.
    fireEvent.click(second, { detail: 1 });
    expect(onLabel).toHaveBeenCalledOnce();
    expect(onLabel.mock.calls[0]![0]).toMatchObject({ name: '압구정' });
  });
  it('allows jittering taps without moving the camera or losing selection', () => {
    const { adapter, onLabel } = setup(),
      label = screen.getByRole('button', { name: '권역 압구정' });
    const before = adapter.getSnapshot();
    pointer(label, 'pointerdown');
    pointer(label, 'pointermove', 102, 102);
    pointer(label, 'pointerup', 102, 102);
    expect(adapter.getSnapshot().center).toEqual(before.center);
    expect(onLabel).toHaveBeenCalledOnce();
  });
  it('double tap zooms once even if a browser emits compatibility dblclick', () => {
    const { adapter } = setup(),
      node = screen.getByRole('region', { name: '검토용 지도' });
    pointer(node, 'pointerdown');
    pointer(node, 'pointerup');
    pointer(node, 'pointerdown');
    pointer(node, 'pointerup');
    fireEvent.doubleClick(node, { clientX: 100, clientY: 100 });
    expect(adapter.getSnapshot().zoom).toBeCloseTo(13.9);
  });
  it('pinch zoom cannot select a label and pointercancel releases the gesture', () => {
    const { adapter, onLabel } = setup(),
      label = screen.getByRole('button', { name: '권역 압구정' });
    pointer(label, 'pointerdown', 100, 100, 'touch', 1);
    pointer(label, 'pointerdown', 200, 100, 'touch', 2);
    pointer(label, 'pointermove', 300, 100, 'touch', 2);
    pointer(label, 'pointerup', 100, 100, 'touch', 1);
    pointer(label, 'pointercancel', 300, 100, 'touch', 2);
    expect(adapter.getSnapshot().zoom).toBeCloseTo(13.9);
    expect(onLabel).not.toHaveBeenCalled();
    pointer(label, 'pointerdown');
    pointer(label, 'pointerup');
    expect(onLabel).toHaveBeenCalledOnce();
  });
  it('cleans hover timers on unmount', () => {
    vi.useFakeTimers();
    const { unmount } = setup();
    pointer(
      screen.getByRole('button', { name: '권역 압구정' }),
      'pointerover',
      0,
      0,
      'mouse',
    );
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

it.each(['pointerup', 'pointercancel', 'lostpointercapture'])(
  'cleans an active pointer when %s is delivered outside the map',
  (type) => {
    const { adapter, onLabel } = setup(),
      root = screen.getByRole('region', { name: '검토용 지도' }),
      label = screen.getByRole('button', { name: '권역 압구정' });
    pointer(label, 'pointerdown', 100, 100, 'mouse');
    pointer(root, 'pointermove', 120, 100, 'mouse');
    pointer(document.body, type, 120, 100, 'mouse');
    const stopped = adapter.getSnapshot();
    pointer(root, 'pointermove', 180, 100, 'mouse');
    expect(adapter.getSnapshot()).toBe(stopped);
    pointer(label, 'pointerdown');
    pointer(label, 'pointerup');
    expect(onLabel).toHaveBeenCalledOnce();
  },
);

it('fixture targets keep pointer capture in drive mode', () => {
  setup();
  const label = screen.getByRole('button', { name: '권역 압구정' });
  const capture = vi.fn();
  label.setPointerCapture = capture;
  pointer(label, 'pointerdown');
  expect(capture).toHaveBeenCalledWith(1);
});

describe('map labels (디자인 1-1 · L1 · 5-3 · 3-4)', () => {
  it('drops the city name from gu labels and widens only long names', () => {
    const [first, second] = fixtures.districts;
    const adapter = new FixtureMapAdapter();
    const frame = { x: 0, y: 0, width: 1000, height: 800 };
    adapter.setViewport({ width: 1000, height: 800 }, frame);
    adapter.center(first!.point, 11);
    render(
      <MapSurface
        adapter={adapter}
        frame={frame}
        data={{
          ...fixtures,
          districts: [
            { ...first!, name: '고양시 일산동구' },
            { ...second!, name: '답십리·청량리·용두·제기' },
          ],
        }}
        onLabel={vi.fn()}
        onApartment={vi.fn()}
      />,
    );
    const short = screen.getByRole('button', { name: '구 고양시 일산동구' });
    expect(short).toHaveTextContent(/일산동구$/);
    expect(short).not.toHaveTextContent('고양시');
    expect(short).toHaveStyle({ width: '108px' });
    const long = screen.queryByRole('button', {
      name: '구 답십리·청량리·용두·제기',
    });
    if (long?.dataset.dot === 'false')
      expect(parseFloat(long.style.width)).toBeGreaterThan(108);
  });

  it('shows a missing tier as the neutral dash chip', () => {
    const [first, ...rest] = fixtures.zones;
    setup({
      ...fixtures,
      zones: [{ ...first!, grade: undefined, value: '—' }, ...rest],
    } as ExplorationData);
    const chip = screen
      .getByRole('button', { name: '권역 압구정' })
      .querySelector('.ui-grade-chip');
    expect(chip).toHaveTextContent(/^—$/);
    expect(chip).not.toHaveAttribute('data-grade');
  });

  it('reads a missing live initial tier as no information', () => {
    const live = toZone(parseZones([{ ...zoneRecord, initialTier: null }])[0]!);
    const [first, ...rest] = fixtures.zones;
    setup({
      ...fixtures,
      zones: [{ ...live, point: first!.point, name: '압구정' }, ...rest],
    } as ExplorationData);
    const label = screen.getByRole('button', { name: '권역 압구정' });
    expect(label.querySelector('.ui-grade-chip')).toHaveTextContent('—');
  });

  it('draws the hover card in the top layer outside the map', () => {
    vi.useFakeTimers();
    const { container } = setup();
    pointer(
      screen.getByRole('button', { name: '권역 압구정' }),
      'pointerover',
      0,
      0,
      'mouse',
    );
    act(() => vi.advanceTimersByTime(100));
    const card = screen.getByRole('tooltip');
    expect(container.querySelector('.exploration-map')).not.toContainElement(
      card,
    );
    expect(card.parentElement).toBe(document.body);
    expect(card).toHaveClass('exploration-hover-card');
  });
});
