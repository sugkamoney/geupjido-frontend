import { createContext, useContext } from 'react';
import type { MapBasis } from './model';

/**
 * The live map screen owns one basis. Consumers outside a provider (fixture
 * review routes, isolated tests) read `initial`.
 */
export const MapBasisContext = createContext<MapBasis>('initial');

export function useMapBasis() {
  return useContext(MapBasisContext);
}
