import { describe, expect, it } from 'vitest';
import { FixtureMapAdapter } from './fixture-adapter';
import { fixtures } from './fixtures';
import {
  LABEL_MIN_WIDTH,
  labelHousePath,
  labelName,
  labelWidth,
  layoutOverlays,
  polygonOpacity,
  visibleApartments,
  visibleLabels,
} from './model';

const data = fixtures;
describe('map visibility and collision policy', () => {
  it('switches at fractional boundaries and keeps selected overlays exactly once', () => {
    expect(visibleLabels(data, 12.49).every((x) => x.kind === 'gu')).toBe(true);
    expect(visibleLabels(data, 12.5).every((x) => x.kind === 'zone')).toBe(
      true,
    );
    expect(
      visibleLabels(data, 12.49, 'apgujeong').filter(
        (x) => x.id === 'apgujeong',
      ),
    ).toHaveLength(1);
    expect(
      visibleLabels(data, 12.5, 'apgujeong').filter(
        (x) => x.id === 'apgujeong',
      ),
    ).toHaveLength(1);
    expect(visibleApartments(data, 14.49)).toHaveLength(0);
    expect(visibleApartments(data, 14.49, 'apt-1').map((x) => x.id)).toEqual([
      'apt-1',
    ]);
    expect(visibleApartments(data, 14.5, 'apt-1')).toHaveLength(
      data.apartments.length,
    );
  });
  it('interpolates only the selected area opacity', () => {
    expect(polygonOpacity(12.49)).toBe(0);
    expect(polygonOpacity(13.5)).toBeCloseTo(0.3);
    expect(polygonOpacity(14)).toBeCloseTo(0.2);
    expect(polygonOpacity(14.5)).toBeCloseTo(0.1);
    expect(polygonOpacity(17)).toBeCloseTo(0.1);
  });
  it('prioritizes selected and larger areas, and apartment names by household count', () => {
    const project = () => ({ x: 100, y: 100 });
    const labels = layoutOverlays(
      data.zones,
      [],
      project,
      { width: 600, height: 400 },
      'cheongdam',
    );
    expect(
      labels.labels.find((x) => x.item.id === 'cheongdam')?.showLabel,
    ).toBe(true);
    expect(labels.labels.filter((x) => x.showLabel)).toHaveLength(1);
    const pins = layoutOverlays([], data.apartments.slice(0, 2), project, {
      width: 600,
      height: 400,
    });
    expect(pins.pins.filter((x) => x.showName).map((x) => x.item.id)).toEqual([
      'apt-1',
    ]); // bodies end below the name; larger household count wins name collision
  });
  it('reserves selected label before overlapping district labels', () => {
    const placed = layoutOverlays(
      [...data.districts, data.zones[0]!],
      [],
      () => ({ x: 100, y: 100 }),
      { width: 400, height: 400 },
      'apgujeong',
    );
    expect(
      placed.labels.find((x) => x.item.id === 'apgujeong')?.showLabel,
    ).toBe(true);
    expect(placed.labels.filter((x) => x.showLabel)).toHaveLength(1);
  });
});
describe('label name and width (디자인 1-1)', () => {
  const gu = (name: string) => ({ ...data.districts[0]!, name });
  it('drops the city name from gu labels only', () => {
    expect(labelName(gu('고양시 일산동구'))).toBe('일산동구');
    expect(labelName(gu('부천시 원미구'))).toBe('원미구');
    expect(labelName(gu('강남구'))).toBe('강남구');
    expect(labelName({ ...data.zones[0]!, name: '서빙고·한강로' })).toBe(
      '서빙고·한강로',
    );
  });
  it('fits four characters at the minimum and grows only for longer names', () => {
    // padding 8 + chip 40 + gap 4 + name + padding 8, 한글 한 자 12px로 넉넉히 잡는다.
    expect(LABEL_MIN_WIDTH).toBe(108);
    expect(labelWidth('압구정')).toBe(108);
    expect(labelWidth('일산동구')).toBe(108);
    expect(labelWidth('서빙고·한강로')).toBeGreaterThan(108);
    expect(labelWidth('답십리·청량리·용두·제기')).toBeGreaterThan(
      labelWidth('서빙고·한강로'),
    );
  });
  it('reserves the actual label width when hiding colliding labels', () => {
    const [a, b] = data.zones;
    const at = (x: number) => ({ x, y: 100 });
    const placed = (name: string) =>
      layoutOverlays(
        [
          { ...a!, name, area: 2 },
          { ...b!, name: '청담', area: 1 },
        ],
        [],
        (p) => at(p === a!.point ? 100 : 230),
        { width: 600, height: 400 },
      ).labels.filter((x) => x.showLabel);
    expect(placed('압구정')).toHaveLength(2);
    expect(placed('답십리·청량리·용두·제기')).toHaveLength(1);
  });
});
describe('selected apartment name (디자인 5-3)', () => {
  const zone = data.zones[0]!;
  const apartment = { ...data.apartments[0]!, zoneId: zone.id };
  it('keeps the name above the pin when it is clear', () => {
    const { pins } = layoutOverlays(
      [zone],
      [apartment],
      (p) => (p === zone.point ? { x: 100, y: 100 } : { x: 400, y: 300 }),
      { width: 600, height: 400 },
      zone.id,
      apartment.id,
    );
    expect(pins[0]).toMatchObject({ showName: true, namePlacement: 'above' });
  });
  it('moves the name below the pin when it would cover a label', () => {
    const { pins } = layoutOverlays(
      [zone],
      [apartment],
      (p) => (p === zone.point ? { x: 100, y: 100 } : { x: 110, y: 150 }),
      { width: 600, height: 400 },
      zone.id,
      apartment.id,
    );
    expect(pins[0]).toMatchObject({ showName: true, namePlacement: 'below' });
  });
});
describe('substitutable fixture camera', () => {
  it('centers in unobscured frame and refits after resize without invalid zero frames', () => {
    const spot = { lat: 37.5, lng: 127.01 };
    const map = new FixtureMapAdapter();
    map.setViewport(
      { width: 1200, height: 800 },
      { x: 400, y: 80, width: 700, height: 620 },
    );
    map.center(spot, 12.9);
    expect(map.project(spot).x).toBeCloseTo(750, 6);
    expect(map.project(spot).y).toBeCloseTo(390, 6);
    map.setViewport(
      { width: 1200, height: 800 },
      { x: 800, y: 80, width: 300, height: 620 },
    );
    expect(map.project(spot).x).toBeCloseTo(950, 6);
    expect(map.project(spot).y).toBeCloseTo(390, 6);
    map.setViewport(
      { width: 320, height: 200 },
      { x: 0, y: 0, width: 0, height: 0 },
    );
    expect(Number.isFinite(map.getSnapshot().center.lat)).toBe(true);
    expect(Number.isFinite(map.getSnapshot().center.lng)).toBe(true);
  });
  it('preserves camera for pin selections, clamps zoom and uses district fit limits', () => {
    const map = new FixtureMapAdapter();
    map.setViewport(
      { width: 1000, height: 800 },
      { x: 0, y: 0, width: 1000, height: 800 },
    );
    map.center({ lat: 37.5, lng: 127.02 }, 15);
    map.releaseAnchor();
    const before = map.getSnapshot();
    map.setViewport(
      { width: 1000, height: 800 },
      { x: 400, y: 0, width: 600, height: 800 },
    );
    expect(map.getSnapshot().center).toEqual(before.center);
    map.zoom(100);
    expect(map.getSnapshot().zoom).toBe(17);
    map.zoom(-100);
    expect(map.getSnapshot().zoom).toBe(9.5);
    map.fit(data.districts[0]!.bounds, 48, [12.55, 13.5]);
    expect(map.getSnapshot().zoom).toBeGreaterThanOrEqual(12.55);
    expect(map.getSnapshot().zoom).toBeLessThanOrEqual(13.5);
  });
  it('cleans subscribers and ignores later mutations after destroy', () => {
    const map = new FixtureMapAdapter();
    let count = 0;
    const off = map.subscribe(() => count++);
    map.zoom(1);
    expect(count).toBe(1);
    off();
    map.zoom(1);
    expect(count).toBe(1);
    map.destroy();
    const final = map.getSnapshot();
    map.zoom(-1);
    expect(map.getSnapshot()).toBe(final);
  });
});

it('reserves the complete selected apartment name before placing neighboring names', () => {
  const selected = {
    ...fixtures.apartments[0]!,
    id: 'long',
    name: '아주 긴 이름을 가진 압구정 재건축 검토 단지 이름',
    point: { lat: 250, lng: 250 },
  };
  const other = {
    ...fixtures.apartments[1]!,
    id: 'other',
    name: '다른 단지',
    point: { lat: 250, lng: 395 },
  };
  const placed = layoutOverlays(
    [],
    [selected, other],
    (point) => ({ x: point.lng, y: point.lat }),
    { width: 600, height: 400 },
    undefined,
    'long',
  );
  expect(placed.pins.find((x) => x.item.id === 'long')?.showName).toBe(true);
  expect(placed.pins.find((x) => x.item.id === 'other')?.showName).toBe(false);
});
describe('label house shape', () => {
  it('matches the Figma 86px shape and stretches only between the corners', () => {
    expect(labelHousePath(86)).toBe(
      'M0 13.2126C0 12.3151 0.5979 11.5275 1.4624 11.2862L40.8496 0.2944C42.2563 -0.0981 43.7437 -0.0981 45.1504 0.2944L84.5376 11.2862C85.4021 11.5275 86 12.3151 86 13.2126V34.6943C86 38.008 83.3137 40.6943 80 40.6943H6C2.6863 40.6943 0 38.008 0 34.6943V13.2126Z',
    );
    expect(labelHousePath(108)).toContain('L51.8496 0.2944');
    expect(labelHousePath(108)).toContain('V34.6943C108 38.008 105.3137');
  });
});

describe('formatArea', () => {
  it('rounds to whole square meters with the m² unit used across the app', async () => {
    const { formatArea } = await import('./model');
    expect(formatArea(84.96)).toBe('85m²');
    expect(formatArea(null)).toBe('—');
  });
});
