import { expect, it } from 'vitest';
import { buildOutlines, type ZoneShape } from './build-outlines';
import { outlineRings } from './outlines';

type Ring = [number, number][];
const square = (x: number, y: number, size: number): Ring => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
  [x, y],
];
const zone = (id: string, ...polygons: Ring[][]): ZoneShape => ({
  id,
  name: `${id} 권역`,
  center: polygons[0]![0]![0]!,
  polygons,
});
const ringsOf = (shape: ZoneShape, ...others: ZoneShape[]) =>
  outlineRings(buildOutlines([shape, ...others]).zones[shape.id]!.d);

it('fits a tall map to 340px high and a wide one to 484px wide', () => {
  const tall = buildOutlines([zone('a', [square(0, 0, 1)], [square(0, 9, 1)])]);
  expect(tall.height).toBe(3400);
  expect(tall.width).toBeGreaterThan(330);
  expect(tall.width).toBeLessThan(345);
  const wide = buildOutlines([zone('a', [square(0, 0, 1)], [square(9, 0, 1)])]);
  expect(wide.width).toBe(4840);
  expect(wide.height).toBeGreaterThan(480);
  expect(wide.height).toBeLessThan(488);
});
it('places latitudes as Web Mercator does, with north at the top', () => {
  const { zones, height } = buildOutlines([
    {
      ...zone('a', [
        [
          [0, 0],
          [1, 0],
          [1, 60],
          [0, 60],
          [0, 0],
        ],
      ]),
      center: [0, 30],
    },
  ]);
  expect(height).toBe(3400);
  // ln(tan 75°) = 1.31696 at the top and ln(tan 60°) = 0.54931 at 30°.
  expect(zones.a!.center).toEqual([0, 1982]);
});
it('drops the points a straight side does not need, wherever the ring starts', () => {
  const ring: Ring = [
    [5, 0],
    [10, 0],
    [10, 4],
    [10, 10],
    [3, 10],
    [0, 10],
    [0, 5],
    [0, 0],
    [5, 0],
  ];
  const [outline, ...rest] = ringsOf(zone('a', [ring]));
  expect(rest).toEqual([]);
  expect(outline).toHaveLength(4);
});
it('keeps holes and separate pieces', () => {
  const rings = ringsOf(
    zone('a', [square(0, 0, 10), square(4, 4, 2)], [square(20, 0, 5)]),
  );
  expect(rings.map((ring) => ring.length)).toEqual([4, 4, 4]);
});
it('drops specks but never the largest piece of a small zone', () => {
  // 340px for 60 degrees: near the equator 0.1 is about 0.45px, 0.2 about 0.9px.
  const map = zone('map', [square(0, 0, 60)]);
  const speck = [square(20, 1, 0.1)];
  expect(ringsOf(zone('large', [square(0, 0, 9)], speck), map)).toHaveLength(1);
  expect(ringsOf(zone('small', speck), map)).toHaveLength(1);
  const [kept, ...rest] = ringsOf(
    zone('small', speck, [square(30, 1, 0.09)]),
    map,
  );
  expect(rest).toEqual([]);
  expect(kept![0]![0]).toBeLessThan(1000);
});
it('gives the same file for the same zones in any order', () => {
  const zones = ['b', 'a', 'c'].map((id, i) => zone(id, [square(i, 0, 1)]));
  const built = buildOutlines(zones);
  expect(Object.keys(built.zones)).toEqual(['a', 'b', 'c']);
  expect(JSON.stringify(buildOutlines([...zones].reverse()))).toBe(
    JSON.stringify(built),
  );
  expect(built.zones.a!.name).toBe('a 권역');
});
it('refuses a zone that would leave no shape', () => {
  const map = zone('map', [square(0, 0, 60)]);
  expect(() =>
    buildOutlines([map, zone('dot', [square(5, 5, 0.001)])]),
  ).toThrow('dot');
});
