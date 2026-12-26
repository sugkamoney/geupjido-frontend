// Writes the zone outlines of 내 선택 지도 from the map API (GET only).
// node scripts/generate-zone-outlines.mjs [--check] [API origin]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { buildOutlines } from '../src/features/worldcup/selection-map/build-outlines.ts';

const CONNECTIONS = 4;
const FILE = new URL(
  '../src/features/worldcup/selection-map/zone-outlines.json',
  import.meta.url,
);
const zoneIds = async (get) =>
  (await get('/api/v1/worldcup/selections/map')).zones.map(
    ({ zoneId }) => zoneId,
  );
export async function fetchOutlines(get) {
  const ids = await zoneIds(get);
  const shapes = [];
  const queue = ids.values();
  const work = async () => {
    for (const id of queue) {
      const { zone, polygon } = await get(
        `/api/v1/map/zones/${encodeURIComponent(id)}`,
      );
      shapes.push({
        id,
        name: zone.name,
        center: [zone.center.longitude, zone.center.latitude],
        polygons:
          polygon.type === 'Polygon'
            ? [polygon.coordinates]
            : polygon.coordinates,
      });
    }
  };
  await Promise.all(Array.from({ length: CONNECTIONS }, work));
  return buildOutlines(shapes);
}
export async function checkOutlines(get, { zones }) {
  const ids = new Set(await zoneIds(get));
  const missing = [...ids].filter((id) => !(id in zones));
  const extra = Object.keys(zones).filter((id) => !ids.has(id));
  if (missing.length || extra.length)
    throw new Error(
      `Stale zone outlines: run pnpm outlines:generate\nmissing: ${missing.join(', ')}\nno longer on the map: ${extra.join(', ')}`,
    );
}
/** The server of the newest OpenAPI copy. */
function defaultOrigin() {
  const folder = new URL('../docs/architecture/api/', import.meta.url);
  const newest = readdirSync(folder)
    .filter((name) => /^openapi-.*\.json$/.test(name))
    .sort()
    .at(-1);
  return JSON.parse(readFileSync(new URL(newest, folder), 'utf8')).servers[0]
    .url;
}
const reader = (origin) => async (path) => {
  for (let attempt = 1; ; attempt++)
    try {
      const response = await fetch(new URL(path, origin), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (cause) {
      if (attempt === 3) throw new Error(`Cannot read ${path}`, { cause });
      await wait(1000);
    }
};
/** One zone per line, so a changed zone is a changed line. */
const serialize = ({ width, height, zones }) =>
  `{"width":${width},"height":${height},"zones":{\n${Object.entries(zones)
    .map(([id, zone]) => `${JSON.stringify(id)}:${JSON.stringify(zone)}`)
    .join(',\n')}\n}}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const get = reader(
    args.find((arg) => !arg.startsWith('--')) ?? defaultOrigin(),
  );
  if (args.includes('--check'))
    await checkOutlines(get, JSON.parse(readFileSync(FILE, 'utf8')));
  else {
    const outlines = await fetchOutlines(get);
    writeFileSync(FILE, serialize(outlines));
    console.log(`${Object.keys(outlines.zones).length} zones written`);
  }
}
