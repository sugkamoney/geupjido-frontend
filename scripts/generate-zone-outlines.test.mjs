// @vitest-environment node
import { expect, it } from 'vitest';
import { checkOutlines, fetchOutlines } from './generate-zone-outlines.mjs';

const ids = Array.from({ length: 12 }, (_, i) => `zone-${i}`);
const map = { zones: ids.map((zoneId) => ({ zoneId })) };
const detail = (path) => {
  const x = Number(path.split('-').at(-1));
  return {
    zone: { name: `권역 ${x}`, center: { longitude: x, latitude: 37 } },
    polygon: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [x, 37],
            [x + 1, 37],
            [x + 1, 38],
            [x, 38],
            [x, 37],
          ],
        ],
      ],
    },
  };
};
const isMap = (path) => path === '/api/v1/worldcup/selections/map';

it('reads every zone of the selection map, four at a time', async () => {
  let open = 0,
    most = 0;
  const outlines = await fetchOutlines(async (path) => {
    if (isMap(path)) return map;
    expect(path).toMatch(/^\/api\/v1\/map\/zones\/zone-\d+$/);
    most = Math.max(most, ++open);
    await new Promise((resolve) => setTimeout(resolve, 1));
    open--;
    return detail(path);
  });
  expect(most).toBe(4);
  expect(Object.keys(outlines.zones)).toEqual([...ids].sort());
  expect(outlines.zones['zone-3'].name).toBe('권역 3');
});
it('fails as a whole when one zone cannot be read', async () => {
  await expect(
    fetchOutlines(async (path) => {
      if (path.endsWith('zone-7')) throw new Error('503');
      return isMap(path) ? map : detail(path);
    }),
  ).rejects.toThrow('503');
});
it('checks only that the file has the zones of the server', async () => {
  const get = async (path) => {
    expect(isMap(path)).toBe(true);
    return map;
  };
  const zones = Object.fromEntries(ids.map((id) => [id, {}]));
  await expect(checkOutlines(get, { zones })).resolves.toBeUndefined();
  delete zones['zone-1'];
  await expect(
    checkOutlines(get, { zones: { ...zones, old: {} } }),
  ).rejects.toThrow(/zone-1[\s\S]*old/);
});
