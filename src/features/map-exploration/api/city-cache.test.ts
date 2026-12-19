import { afterEach, expect, it } from 'vitest';
import {
  CITY_CACHE_KEY,
  readCachedCities,
  writeCachedCities,
} from './city-cache';
import { cityRecord } from './test-data';
import { parseCities } from './validation';

afterEach(() => localStorage.clear());

it('round-trips a validated catalog', () => {
  const cities = parseCities([cityRecord]);
  writeCachedCities(cities);
  expect(readCachedCities()).toEqual(cities);
});

it('drops a corrupt or outdated entry instead of trusting it', () => {
  localStorage.setItem(CITY_CACHE_KEY, '{"not":"cities"}');
  expect(readCachedCities()).toBeUndefined();
  expect(localStorage.getItem(CITY_CACHE_KEY)).toBeNull();
  localStorage.setItem(CITY_CACHE_KEY, 'not json');
  expect(readCachedCities()).toBeUndefined();
});

it('works without storage', () => {
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  expect(() =>
    writeCachedCities(parseCities([cityRecord]), blocked),
  ).not.toThrow();
  expect(() => readCachedCities(blocked)).not.toThrow();
});
