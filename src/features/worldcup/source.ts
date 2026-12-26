import { fixtures } from '../map-exploration/fixtures';
import type { Apartment, Zone } from '../map-exploration/types';
import type { WorldcupApi } from './api/client';
import {
  createFixtureWorldcupApi,
  fixtureRound,
  type FixtureScenario,
} from './fixture-api';
import { createPageSeen, type SeenResults } from './seen-results';
import { SIXTY_RESULTS } from './fixture-results';
import { buildOutlines } from './selection-map/build-outlines';
import type { ZoneOutlines } from './selection-map/outlines';
import { gameMatch } from './use-live-worldcup';
export type MatchCard = {
  zone: Pick<Zone, 'id' | 'name' | 'district' | 'value' | 'grade'>;
  /** The zone to open from a timeline row. Only the example route sets it. */
  navigationZone?: Zone;
  contractDate?: string;
  /** Set for game cards. `null` when the server has no initial tier. */
  initialTier?: number | null;
  apartment: Apartment;
};
export type Match = {
  id: string;
  kind: 'zone' | 'apartment';
  cards: readonly [MatchCard, MatchCard];
  cursor: number;
};
export type Choice = 0 | 1 | 'skip';
export type TimelineEntry = {
  id: string;
  match: Match;
  picked: 0 | 1;
  author: string;
  time: string;
};
export type WorldcupSource = {
  api: WorldcupApi;
  label: string;
  /** Which results this visitor has already seen today. */
  seen: SeenResults;
  /** The zone shapes of the selection map, read only when it opens. */
  outlines: () => Promise<ZoneOutlines>;
  /** Example rows. The live page reads its timeline from the server. */
  timeline: { visible: boolean; entries: TimelineEntry[] };
};
/** Game cards know only a zone ID; the example timeline opens the zone itself. */
export function withNavigation(match: Match, zones: Zone[]): Match {
  const [left, right] = match.cards;
  const link = (card: MatchCard): MatchCard => ({
    ...card,
    navigationZone: zones.find((zone) => zone.id === card.zone.id),
  });
  return { ...match, cards: [link(left), link(right)] };
}
export function createFixtureWorldcupSource(
  scenario: FixtureScenario = 'mixed',
): WorldcupSource {
  return {
    api: createFixtureWorldcupApi(scenario),
    label: '검토용 예시 · 실제 투표·급지 반영 없음 · 기록은 새로고침 시 초기화',
    // The result scenarios open on the result, not on the end of the last round.
    seen:
      scenario in SIXTY_RESULTS || scenario === 'map-full'
        ? createPageSeen('sixty')
        : createPageSeen(),
    outlines: async () =>
      buildOutlines(
        fixtures.zones.map(({ id, name, point, polygon }) => ({
          id,
          name,
          center: [point.lng, point.lat],
          polygons: [
            [[...polygon, polygon[0]!].map(({ lng, lat }) => [lng, lat])],
          ],
        })),
      ),
    timeline: {
      visible: scenario !== 'sparse',
      entries: Array.from({ length: 16 }, (_, i) => ({
        id: `example-${i}`,
        match: withNavigation(
          gameMatch(
            { baseZoneId: fixtures.zones[0]!.id },
            fixtureRound(i, undefined, scenario === 'long'),
          ),
          fixtures.zones,
        ),
        picked: (i % 2) as 0 | 1,
        author: '검토용 예시 · 익명의 소나무',
        time: '예시',
      })),
    },
  };
}
export const fixtureWorldcupSource = createFixtureWorldcupSource();
