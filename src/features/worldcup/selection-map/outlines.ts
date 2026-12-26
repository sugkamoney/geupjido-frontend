export type ZoneOutline = {
  name: string;
  /** One `M x,y …z` per ring. Holes are rings too: fill it with `evenodd`. */
  d: string;
  center: [x: number, y: number];
};
/** Every length and coordinate is a whole number of 0.1px, drawn to fit 484×340. */
export type ZoneOutlines = {
  width: number;
  height: number;
  zones: Record<string, ZoneOutline>;
};
type Point = [x: number, y: number];

/** Downloaded once, when the first caller asks. */
export const loadZoneOutlines = async (): Promise<ZoneOutlines> =>
  (await import('./zone-outlines.json')).default as unknown as ZoneOutlines;

/** The rings of a path, each without repeating its first point. */
export const outlineRings = (d: string): Point[][] =>
  d
    .split('z')
    .filter(Boolean)
    .map((ring) =>
      ring
        .slice(1)
        .split(' ')
        .map((point) => point.split(',').map(Number) as Point),
    );
function toSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax,
    dy = by - ay,
    length = dx * dx + dy * dy;
  const along = length ? ((x - ax) * dx + (y - ay) * dy) / length : 0;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
/** Zero inside the zone, otherwise the distance to its closest edge. */
function distance(d: string, point: Point) {
  let inside = false,
    closest = Infinity;
  for (const ring of outlineRings(d))
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      if (
        a[1] > point[1] !== b[1] > point[1] &&
        point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]
      )
        inside = !inside;
      closest = Math.min(closest, toSegment(point, a, b));
    });
  return inside ? 0 : closest;
}
/** `point` and `reach` use the units of the file. Zones without an outline are skipped. */
export function nearestZone(
  outlines: ZoneOutlines,
  ids: string[],
  point: Point,
  reach: number,
): string | undefined {
  let found: string | undefined,
    closest = Infinity;
  for (const id of ids) {
    const zone = outlines.zones[id];
    if (!zone) continue;
    const away = distance(zone.d, point);
    if (away <= reach && away < closest) [found, closest] = [id, away];
  }
  return found;
}
