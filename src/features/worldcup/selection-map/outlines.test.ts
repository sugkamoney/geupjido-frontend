import { expect, it } from 'vitest';
import { fixtures } from '../../map-exploration/fixtures';
import { createWorldcupApi } from '../api/client';
import { createLiveWorldcupSource } from '../live-source';
import { createFixtureWorldcupSource } from '../source';
import { nearestZone, outlineRings, type ZoneOutlines } from './outlines';

const box = (x: number, y: number, size: number) =>
  `M${x},${y} ${x + size},${y} ${x + size},${y + size} ${x},${y + size}z`;
const outlines: ZoneOutlines = {
  width: 1000,
  height: 1000,
  zones: {
    left: { name: '왼쪽', d: box(0, 0, 100), center: [50, 50] },
    // A ring around `inner`, plus a piece far away.
    ring: {
      name: '고리',
      d: box(200, 0, 100) + box(230, 30, 40) + box(800, 800, 50),
      center: [250, 50],
    },
    inner: { name: '안쪽', d: box(230, 30, 40), center: [250, 50] },
  },
};
const all = Object.keys(outlines.zones);

it('finds the zone under the point, through the hole of another', () => {
  expect(nearestZone(outlines, all, [210, 10], 0)).toBe('ring');
  expect(nearestZone(outlines, all, [250, 50], 0)).toBe('inner');
  expect(nearestZone(outlines, all, [820, 820], 0)).toBe('ring');
});
it('takes the nearest edge within reach and nothing beyond it', () => {
  expect(nearestZone(outlines, all, [130, 50], 30)).toBe('left');
  expect(nearestZone(outlines, all, [170, 50], 30)).toBe('ring');
  expect(nearestZone(outlines, all, [130, 50], 29)).toBeUndefined();
});
it('chooses only among the given zones', () => {
  expect(nearestZone(outlines, ['ring'], [90, 50], 120)).toBe('ring');
  expect(nearestZone(outlines, ['ring'], [90, 50], 100)).toBeUndefined();
  expect(nearestZone(outlines, [], [50, 50], 100)).toBeUndefined();
  expect(nearestZone(outlines, ['new-zone', 'left'], [50, 50], 0)).toBe('left');
});
it('draws the example zones in the shape of the real file', async () => {
  const example = await createFixtureWorldcupSource().outlines();
  expect(Object.keys(example.zones).sort()).toEqual(
    fixtures.zones.map((zone) => zone.id).sort(),
  );
  expect(Math.max(example.width / 4840, example.height / 3400)).toBe(1);
  expect(example.zones.apgujeong).toMatchObject({ name: '압구정' });
});
it('reads the real outlines from the generated file', async () => {
  const real = await createLiveWorldcupSource(createWorldcupApi()).outlines();
  const zones = Object.values(real.zones);
  expect(zones).toHaveLength(282);
  expect(real.height).toBe(3400);
  for (const { name, d, center } of zones) {
    expect(name).not.toBe('');
    expect(center.every(Number.isInteger)).toBe(true);
    const rings = outlineRings(d);
    expect(rings.length).toBeGreaterThan(0);
    for (const [x, y] of rings.flat()) {
      expect(x >= 0 && x <= real.width).toBe(true);
      expect(y >= 0 && y <= real.height).toBe(true);
    }
  }
});
