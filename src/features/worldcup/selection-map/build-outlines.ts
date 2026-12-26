// Also run by scripts/generate-zone-outlines.mjs in Node, so it may import only types.
import type { ZoneOutline, ZoneOutlines } from './outlines';

type Point = readonly [x: number, y: number];
export type ZoneShape = {
  id: string;
  name: string;
  /** Longitude and latitude, like every point of `polygons`. */
  center: Point;
  /** GeoJSON MultiPolygon: polygons → rings (the outer one, then holes) → points. */
  polygons: readonly (readonly (readonly Point[])[])[];
};
const UNITS_PER_PX = 10;
const WIDTH = 484 * UNITS_PER_PX;
const HEIGHT = 340 * UNITS_PER_PX;
/** How far a dropped point may be from the simplified side: 0.15px. */
const TOLERANCE = 0.15 * UNITS_PER_PX;
/** Pieces and holes under 0.3px² are too small to see. */
const SMALLEST_AREA = 0.3 * UNITS_PER_PX ** 2;

/** Web Mercator, in degrees and growing to the south as the screen does. */
const mercator = ([lng, lat]: Point): Point => [
  lng,
  (-Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI,
];
const area = (ring: readonly Point[]) =>
  Math.abs(
    ring.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = ring[(i + 1) % ring.length]!;
      return sum + x * nextY - nextX * y;
    }, 0),
  ) / 2;
const farthest = (points: readonly Point[], [x, y]: Point) =>
  points.reduce(
    (best, point, i) => {
      const away = Math.hypot(point[0] - x, point[1] - y);
      return away > best.away ? { i, away } : best;
    },
    { i: 0, away: 0 },
  ).i;
/** Douglas–Peucker. Keeps both ends. */
function simplifyLine(points: readonly Point[]): Point[] {
  const first = points[0]!,
    last = points.at(-1)!;
  const dx = last[0] - first[0],
    dy = last[1] - first[1],
    length = Math.hypot(dx, dy);
  let split = 0,
    most = TOLERANCE;
  for (let i = 1; i < points.length - 1; i++) {
    const x = points[i]![0] - first[0],
      y = points[i]![1] - first[1];
    const away = length ? Math.abs(dx * y - dy * x) / length : Math.hypot(x, y);
    if (away > most) [split, most] = [i, away];
  }
  return split
    ? [
        ...simplifyLine(points.slice(0, split + 1)),
        ...simplifyLine(points.slice(split)).slice(1),
      ]
    : [first, last];
}
/** A ring has no ends to keep, so it is cut at two corners far from each other. */
function simplifyRing(closed: readonly Point[]): Point[] {
  const ring = closed.slice(0, -1);
  const start = farthest(ring, ring[0]!);
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const middle = farthest(turned, turned[0]!);
  return [
    ...simplifyLine(turned.slice(0, middle + 1)).slice(0, -1),
    ...simplifyLine([...turned.slice(middle), turned[0]!]).slice(0, -1),
  ];
}
/** Projects, scales and simplifies the zones into one drawing that fits 484×340. */
export function buildOutlines(zones: readonly ZoneShape[]): ZoneOutlines {
  const projected = zones.map((zone) => ({
    ...zone,
    center: mercator(zone.center),
    polygons: zone.polygons.map((rings) =>
      rings.map((ring) => ring.map(mercator)),
    ),
  }));
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of projected.flatMap((zone) => zone.polygons.flat(2))) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const scale = Math.min(WIDTH / (right - left), HEIGHT / (bottom - top));
  const place = ([x, y]: Point): Point => [
    (x - left) * scale,
    (y - top) * scale,
  ];
  const round = ([x, y]: Point): [number, number] => [
    Math.round(x),
    Math.round(y),
  ];
  const outline = (zone: (typeof projected)[number]): ZoneOutline => {
    const pieces = zone.polygons
      .map((rings) =>
        rings.map((ring) => simplifyRing(ring.map(place)).map(round)),
      )
      .sort((a, b) => area(b[0]!) - area(a[0]!));
    if (!pieces[0] || !area(pieces[0][0]!))
      throw new Error(`Zone ${zone.id} has no shape left`);
    const rings = pieces.flatMap(([outer, ...holes], i) =>
      i && area(outer!) < SMALLEST_AREA
        ? []
        : [outer!, ...holes.filter((hole) => area(hole) >= SMALLEST_AREA)],
    );
    return {
      name: zone.name,
      d: rings.map((ring) => `M${ring.join(' ')}z`).join(''),
      center: round(place(zone.center)),
    };
  };
  return {
    width: Math.round((right - left) * scale),
    height: Math.round((bottom - top) * scale),
    zones: Object.fromEntries(
      projected
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .map((zone) => [zone.id, outline(zone)]),
    ),
  };
}
