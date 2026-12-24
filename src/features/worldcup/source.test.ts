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
