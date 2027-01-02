import { describe, expect, it, vi } from 'vitest';
import {
  createLiveSources,
  cityData,
  cityViews,
  toZone,
  zoneViews,
} from './live-source';
import { viewForBasis } from '../../map-basis/model';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
  complexRecord,
  polygonRecord,
} from './test-data';
import { parseCities, parseZoneDetail, parseZones } from './validation';
import type { createMapApi } from './client';
import { layoutOverlays } from '../model';

function backend() {
  return {
    cities: vi.fn(async () => parseCities([cityRecord])),
    zones: vi.fn(async () => parseZones([zoneRecord])),
    complexes: vi.fn(async () => [pinRecord]),
    zone: vi.fn(async () => parseZoneDetail(detailRecord)),
    search: vi.fn(async () => ({
      cities: [cityRecord],
      zones: parseZones([zoneRecord]),
      complexes: [pinRecord],
    })),
  } satisfies ReturnType<typeof createMapApi>;
}
describe('live exploration sources', () => {
  it('uses real city bounds and preserves missing initial tier without inventing geometry or area', () => {
    expect(cityData(parseCities([cityRecord])).overview).toEqual({
      sw: { lat: 37, lng: 126 },
      ne: { lat: 38, lng: 128 },
    });
    const zone = toZone(parseZones([{ ...zoneRecord, initialTier: null }])[0]!);
    // 디자인 L1: 초기 급지가 없으면 글자 대신 회색 `—` 칩.
    expect(zone).toMatchObject({
      value: '—',
      grade: undefined,
      rating: { initialTier: null, voteTier: null },
    });
    expect(zone.bounds).toBeUndefined();
    expect(zone.area).toBe(2685802.872975988);
    expect(zone.geometry).toBeUndefined();
  });
  it('shows tiers truncated to one decimal and colors by the shown value', () => {
    const zone = toZone(
      parseZones([{ ...zoneRecord, initialTier: 1.97, voteTier: 2.05 }])[0]!,
    );
    expect(zone).toMatchObject({ value: '1.9', grade: 1 });
    expect(zone.views?.vote).toMatchObject({ value: '2.0', grade: 2 });
  });
  it('prioritizes selected then larger measured zones when live labels overlap', () => {
    const zones = parseZones([
      { ...zoneRecord, id: 'a-small', areaSquareMeters: 1500000 },
      { ...zoneRecord, id: 'z-large', areaSquareMeters: 2600000.5 },
    ]).map(toZone);
    const layout = (selected?: string) =>
      layoutOverlays(
        zones,
        [],
        () => ({ x: 100, y: 100 }),
        { width: 500, height: 400 },
        selected,
      )
        .labels.filter((x) => x.showLabel)
        .map((x) => x.item.id);
    expect(layout()).toEqual(['z-large']);
    expect(layout('a-small')).toEqual(['a-small']);
  });
  it('uses detail locations directly, retains null-location rows and every ring', async () => {
    const api = backend();
    api.zone.mockResolvedValue(
      parseZoneDetail({
        ...detailRecord,
        complexes: [
          { ...complexRecord, location: pinRecord.location },
          { ...complexRecord, id: 'missing', location: null },
        ],
      }),
    );
    const result = await createLiveSources(api).source.loadZone(
      'zone-a',
      new AbortController().signal,
    );
    expect(result.zone.geometry).toEqual(polygonRecord);
    expect(result.apartments[0]).toMatchObject({
      point: { lat: 37.5, lng: 127.1 },
      rank: null,
      priceManwon: null,
    });
    expect(result.apartments[1]?.point).toBeUndefined();
    expect(api.complexes).not.toHaveBeenCalled();
  });
  it('marks only the prices that come from presale or occupancy rights', async () => {
    const api = backend();
    api.zone.mockResolvedValue(
      parseZoneDetail({
        ...detailRecord,
        complexes: [
          {
            ...complexRecord,
            id: 'rights',
            price: 285000,
            priceSource: 'PRESALE_OR_OCCUPANCY_RIGHT',
          },
          {
            ...complexRecord,
            id: 'sale',
            price: 285000,
            priceSource: 'APARTMENT_SALE',
          },
          { ...complexRecord, id: 'none' },
        ],
      }),
    );
    const result = await createLiveSources(api).source.loadZone(
      'zone-a',
      new AbortController().signal,
    );
    expect(result.apartments.map((x) => x.rightsPrice)).toEqual([
      true,
      false,
      false,
    ]);
  });
  it('propagates cancellation after detail resolution', async () => {
    const api = backend();
    const controller = new AbortController();
    api.zone.mockImplementation(async () => {
      controller.abort();
      return parseZoneDetail(detailRecord);
    });
    await expect(
      createLiveSources(api).source.loadZone('zone-a', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('highlights a direct name match before the repeated context match', async () => {
    const api = backend();
    api.search.mockResolvedValue({
      cities: [],
      zones: [],
      complexes: [{ ...pinRecord, name: '예시권역아파트' }],
    });
    const groups = await createLiveSources(api).searchSource.search(
      '예시권역',
      new AbortController().signal,
    );
    expect(groups[0]?.results[0]?.nameParts).toEqual([
      { text: '예시권역', match: true },
      { text: '아파트', match: false },
    ]);
    expect(groups[0]?.results[0]?.contextParts.every((p) => !p.match)).toBe(
      true,
    );
  });
  it('searches outside the viewport and returns lightweight apartment references without a fabricated zone', async () => {
    const groups = await createLiveSources(backend()).searchSource.search(
      '예시구예시',
      new AbortController().signal,
    );
    expect(groups.map((g) => g.kind)).toEqual(['zone', 'gu', 'apartment']);
    expect(groups[0]?.results[0]?.nameParts.some((p) => p.match)).toBe(true);
    const target = groups[2]?.results[0]?.target;
    expect(target).toMatchObject({
      kind: 'apartment',
      item: { zoneId: 'zone-a', point: { lat: 37.5, lng: 127.1 } },
    });
    expect(
      target && 'zone' in target ? target.zone : undefined,
    ).toBeUndefined();
  });
});

describe('basis views', () => {
  const [collectingZone, voteZone] = parseZones([
    zoneRecord,
    {
      ...zoneRecord,
      id: 'zone-v',
      voteTier: 1.47,
      rankingBasis: 'VOTE',
      voteRank: 3,
      voteRankTotal: 91,
    },
  ]);
  it('maps initial and vote tiers and ranks only from server fields', () => {
    expect(zoneViews(voteZone!)).toEqual({
      initial: {
        grade: 2,
        value: '2.1',
        summary: '10곳 중 2위',
        detail: '10곳 중 2위',
        collecting: false,
      },
      vote: {
        grade: 1,
        value: '1.4',
        summary: '91곳 중 3위',
        detail: '급지가 나온 91곳 중 3위',
        collecting: false,
      },
    });
  });
  it('shows collecting for a null vote tier instead of the initial tier', () => {
    const zone = toZone(collectingZone!);
    expect(zone.views?.vote).toEqual({
      grade: undefined,
      value: '—',
      summary: '표가 더 모이면 나와요',
      detail: '표가 더 모이면 급지가 나와요',
      collecting: true,
    });
    expect(viewForBasis(zone, 'vote')).toMatchObject({
      grade: undefined,
      value: '—',
    });
    expect(viewForBasis(zone, 'initial')).toMatchObject({
      grade: 2,
      value: '2.1',
      detail: '10곳 중 2위',
    });
  });
  it('averages city tiers per basis and keeps a missing vote average collecting', () => {
    const [city] = parseCities([cityRecord]);
    expect(cityViews(city!)).toMatchObject({
      initial: { value: '2.1', summary: '권역 2곳 평균', collecting: false },
      vote: { value: '—', collecting: true },
    });
    const [voted] = parseCities([
      { ...cityRecord, voteTier: 3.04, voteTierZoneCount: 1 },
    ]);
    expect(cityViews(voted!).vote).toMatchObject({
      grade: 3,
      value: '3.0',
      summary: '표가 모인 1곳 평균',
      detail: '민심 급지 평균 · 1개 권역',
    });
  });
  it('leaves fixture labels without basis views unchanged', () => {
    const label = {
      id: 'x',
      kind: 'zone' as const,
      name: 'x',
      point: { lat: 0, lng: 0 },
      grade: 4 as const,
      value: '4.2',
      detail: 'fixture',
    };
    expect(viewForBasis(label, 'vote')).toBe(label);
  });
});
