import { expect, it } from 'vitest';
import { fixtures } from '../map-exploration/fixtures';
import { createFixtureWorldcupSource, withNavigation } from './source';

it('links both zones of every example timeline row to the map', () => {
  const { visible, entries } = createFixtureWorldcupSource().timeline;
  expect(visible).toBe(true);
  expect(entries).toHaveLength(16);
  for (const { match } of entries)
    for (const card of match.cards)
      expect(card.navigationZone).toBe(
        fixtures.zones.find((zone) => zone.id === card.zone.id),
      );
  expect(entries[0]!.match.cards.map((card) => card.zone.name)).toEqual([
    '압구정',
    '청담',
  ]);
  expect(createFixtureWorldcupSource('sparse').timeline.visible).toBe(false);
});
it('leaves a card without a known zone unlinked', () => {
  const { match } = createFixtureWorldcupSource().timeline.entries[0]!;
  const [left, right] = withNavigation(match, [fixtures.zones[0]!]).cards;
  expect(left.navigationZone).toBe(fixtures.zones[0]);
  expect(right.navigationZone).toBeUndefined();
});
it('opens the scenarios after sixty rounds on the result, not on the party', () => {
  const seen = (scenario: 'end60' | 'r60' | 'map' | 'map-full') =>
    createFixtureWorldcupSource(scenario).seen.has('sixty', '2026-11-20');
  expect([seen('end60'), seen('map')]).toEqual([false, false]);
  expect([seen('r60'), seen('map-full')]).toEqual([true, true]);
});
