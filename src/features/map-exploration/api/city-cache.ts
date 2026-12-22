import type { MapCity } from './contracts';
import { parseCities } from './validation';

// The service-city catalog from the last successful load. A reload draws the
// map from it at once instead of flashing the full-page loading card, then
// refetches in the background. The catalog is public data.
export const CITY_CACHE_KEY = 'geupjido.map.cities.v1';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const defaultStore = (): Store | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Cached cities, re-validated; undefined when absent, empty or invalid. */
export function readCachedCities(
  store: Store | null = defaultStore(),
): MapCity[] | undefined {
  try {
    const raw = store?.getItem(CITY_CACHE_KEY);
    if (!raw) return undefined;
    const cities = parseCities(JSON.parse(raw));
    return cities.length ? cities : undefined;
  } catch {
    try {
      store?.removeItem(CITY_CACHE_KEY);
    } catch {
      /* blocked storage */
    }
    return undefined;
  }
}

/** Keeps a non-empty catalog; an empty one clears the cache. */
export function writeCachedCities(
  cities: MapCity[],
  store: Store | null = defaultStore(),
) {
  try {
    if (cities.length) store?.setItem(CITY_CACHE_KEY, JSON.stringify(cities));
    else store?.removeItem(CITY_CACHE_KEY);
  } catch {
    /* Storage full or blocked: the next reload shows the loading card. */
  }
}
