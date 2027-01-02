import type { createMapApi } from './client';
import type { MapCity, MapZone, MapComplexPin, MapBounds } from './contracts';
import type {
  ExplorationData,
  Zone,
  MapLabel,
  Apartment,
  ExplorationSource,
  GeoBounds,
} from '../types';
import {
  COLLECTING_VALUE,
  tierValue,
  type BasisViews,
  type GradeView,
} from '../../map-basis/model';
import type { SearchSource } from '../../search/source';
import {
  highlightParts,
  type SearchGroup,
  type SearchTarget,
  type HighlightPart,
} from '../../search/model';

export const geoBounds = (b: MapBounds): GeoBounds => ({
  sw: { lat: b.south, lng: b.west },
  ne: { lat: b.north, lng: b.east },
});
const rankText = (rank: number | null, total: number, prefix = '') =>
  rank === null ? null : `${prefix}${total}곳 중 ${rank}위`;
const collecting = (summary: string): GradeView => ({
  grade: undefined,
  value: COLLECTING_VALUE,
  summary,
  detail: '표가 더 모이면 급지가 나와요',
  collecting: true,
});
/** Both basis views from server values only; no fallback between bases. */
export function cityViews(city: MapCity): BasisViews {
  return {
    initial: {
      ...tierValue(city.initialTier),
      summary: `권역 ${city.initialTierZoneCount}곳 평균`,
      detail: `초기 급지 평균 · ${city.initialTierZoneCount}개 권역`,
      collecting: false,
    },
    vote:
      city.voteTier === null
        ? collecting('표가 더 모이면 나와요')
        : {
            ...tierValue(city.voteTier),
            summary: `표가 모인 ${city.voteTierZoneCount}곳 평균`,
            detail: `민심 급지 평균 · ${city.voteTierZoneCount}개 권역`,
            collecting: false,
          },
  };
}
export function zoneViews(zone: MapZone): BasisViews {
  return {
    initial: {
      ...tierValue(zone.initialTier),
      summary:
        rankText(zone.initialRank, zone.initialRankTotal) ?? '순위 정보 없음',
      detail:
        rankText(zone.initialRank, zone.initialRankTotal) ??
        '초기 급지 순위 정보 없음',
      collecting: false,
    },
    vote:
      zone.voteTier === null
        ? collecting('표가 더 모이면 나와요')
        : {
            ...tierValue(zone.voteTier),
            summary:
              rankText(zone.voteRank, zone.voteRankTotal) ?? '순위 정보 없음',
            detail:
              rankText(zone.voteRank, zone.voteRankTotal, '급지가 나온 ') ??
              '민심 급지 순위 정보 없음',
            collecting: false,
          },
  };
}
function toCity(city: MapCity): MapLabel {
  const views = cityViews(city);
  return {
    id: city.id,
    kind: 'gu',
    name: city.name,
    region: city.regionName,
    point: { lat: city.center.latitude, lng: city.center.longitude },
    bounds: geoBounds(city.bounds),
    grade: views.initial.grade,
    value: views.initial.value,
    detail: views.initial.detail,
    views,
    live: true,
  };
}
export function cityData(cities: MapCity[]): ExplorationData {
  if (!cities.length) throw new Error('No service cities');
  return {
    districts: cities.map(toCity),
    zones: [],
    apartments: [],
    overview: geoBounds({
      west: Math.min(...cities.map((c) => c.bounds.west)),
      south: Math.min(...cities.map((c) => c.bounds.south)),
      east: Math.max(...cities.map((c) => c.bounds.east)),
      north: Math.max(...cities.map((c) => c.bounds.north)),
    }),
  };
}
export function toZone(zone: MapZone): Zone {
  const views = zoneViews(zone);
  return {
    id: zone.id,
    kind: 'zone',
    area: zone.areaSquareMeters,
    name: zone.name,
    district: zone.cityName,
    region: zone.regionName,
    point: { lat: zone.center.latitude, lng: zone.center.longitude },
    grade: views.initial.grade,
    value: views.initial.value,
    detail: views.initial.detail,
    views,
    rating: zone,
    live: true,
  };
}
export function toApartment(pin: MapComplexPin): Apartment {
  return {
    id: pin.id,
    zoneId: pin.zoneId,
    name: pin.name,
    point: { lat: pin.location.latitude, lng: pin.location.longitude },
    households: pin.households,
    live: true,
  };
}
function splitHighlights(context: string, name: string, query: string) {
  const direct = highlightParts(name, query);
  if (direct.some((part) => part.match))
    return {
      nameParts: direct,
      contextParts: highlightParts(context, ''),
    };
  const parts = highlightParts(`${context} ${name}`, query);
  function slice(start: number, end: number): HighlightPart[] {
    let offset = 0;
    return parts.flatMap((part) => {
      const from = Math.max(0, start - offset),
        to = Math.min(part.text.length, end - offset);
      offset += part.text.length;
      return to > from
        ? [{ text: part.text.slice(from, to), match: part.match }]
        : [];
    });
  }
  return {
    contextParts: slice(0, context.length),
    nameParts: slice(context.length + 1, context.length + 1 + name.length),
  };
}
export function createLiveSources(api: ReturnType<typeof createMapApi>): {
  source: ExplorationSource;
  searchSource: SearchSource;
} {
  return {
    source: {
      async loadZone(id, signal) {
        const detail = await api.zone(id, signal);
        signal.throwIfAborted();
        return {
          zone: { ...toZone(detail.zone), geometry: detail.polygon },
          apartments: detail.complexes.map((c) => {
            const p = c.location;
            return {
              id: c.id,
              zoneId: id,
              name: c.name,
              households: c.households,
              point: p ? { lat: p.latitude, lng: p.longitude } : undefined,
              rank: c.zoneRank,
              priceManwon: c.price,
              rightsPrice: c.priceSource === 'PRESALE_OR_OCCUPANCY_RIGHT',
              areaM2: c.representativeArea,
              year: c.approvalDate
                ? Number(c.approvalDate.slice(0, 4))
                : undefined,
              live: true,
            };
          }),
        };
      },
    },
    searchSource: {
      debounceMs: 200,
      maxLength: 80,
      async search(query, signal) {
        const result = await api.search(query, signal);
        const groups: SearchGroup[] = [];
        const add = (
          kind: SearchGroup['kind'],
          rows: { target: SearchTarget; context: string }[],
        ) => {
          if (rows.length)
            groups.push({
              kind,
              results: rows.map(({ target, context }) => ({
                id: target.item.id,
                name: target.item.name,
                context,
                position: 0,
                target,
                ...splitHighlights(context, target.item.name, query),
              })),
            });
        };
        add(
          'zone',
          result.zones.map((z) => ({
            target: { kind: 'zone', item: toZone(z) },
            context: z.cityName,
          })),
        );
        add(
          'gu',
          result.cities.map((c) => ({
            target: { kind: 'gu', item: toCity(c) },
            context: `권역 ${c.zoneCount}곳`,
          })),
        );
        add(
          'apartment',
          result.complexes.map((p) => ({
            target: { kind: 'apartment', item: toApartment(p) },
            context: `${p.cityName} ${p.zoneName}`,
          })),
        );
        return groups;
      },
    },
  };
}
