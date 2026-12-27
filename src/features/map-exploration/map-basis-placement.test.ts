import { describe, expect, it } from 'vitest';
import {
  placeBasisSwitch,
  placeBasisSwitchBesideSearch,
} from './map-basis-placement';

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});
const size = { width: 160, height: 44 };
const map = (width: number, height: number) => box(0, 0, width, height);

describe('desktop basis switch placement', () => {
  it('centers 16 below the top in the map that the rail and panels leave', () => {
    const rail = box(0, 0, 64, 1080);
    // No panel, zone detail, ranking + zone detail at 1920.
    for (const [panels, left] of [
      [[rail], 72],
      [[rail, box(76, 16, 436, 1064)], 444],
      [[rail, box(64, 0, 454, 1080), box(470, 16, 830, 1064)], 838],
    ] as const) {
      expect(placeBasisSwitch(map(1920, 1080), size, [...panels], [])).toEqual({
        left: Math.round((left + 1920) / 2 - 80),
        top: 16,
      });
    }
  });

  it('nudges right past search on its left, otherwise moves down', () => {
    const rail = box(0, 0, 64, 1080);
    const detail = box(470, 16, 830, 1064);
    const toggle = box(1186, 16, 1298, 60);
    expect(
      placeBasisSwitch(
        map(1920, 1080),
        size,
        [rail, detail],
        [box(838, 16, 1178, 60), toggle],
      ),
    ).toEqual({ left: 1306, top: 16 });
    // 1280: no room to the right of the search, so the switch drops below it.
    expect(
      placeBasisSwitch(
        map(1280, 720),
        size,
        [rail, detail],
        [box(838, 16, 1144, 60), box(1152, 16, 1264, 60)],
      ),
    ).toEqual({ left: Math.round((838 + 1280) / 2 - 80), top: 68 });
  });

  it('moves below a box on its right instead of shifting toward it', () => {
    expect(
      placeBasisSwitch(map(1000, 600), size, [], [box(560, 0, 700, 120)]),
    ).toEqual({ left: 420, top: 128 });
  });

  it('gives up when the uncovered map cannot hold the switch', () => {
    expect(
      placeBasisSwitch(map(1000, 600), size, [box(0, 0, 820, 600)], []),
    ).toBeUndefined();
    expect(
      placeBasisSwitch(map(1000, 100), size, [], [box(0, 0, 1000, 60)]),
    ).toBeUndefined();
  });
});

describe('narrow desktop basis switch placement', () => {
  const narrow = { width: 158, height: 44 };

  it('centers between the search start and the map edge when that is free', () => {
    // The 12/24 handoff HTML: no panel, ranking, zone detail at 1440 and 1280.
    for (const [width, left, search, x] of [
      [1440, 80, 300, 681],
      [1440, 420, 300, 851],
      [1440, 408, 300, 845],
      [1280, 80, 260, 601],
      [1280, 400, 260, 761],
      [1280, 388, 260, 755],
    ] as const)
      expect(
        placeBasisSwitchBesideSearch(
          map(width, 800),
          narrow,
          box(left, 16, left + search, 60),
          [],
        ),
      ).toEqual({ left: x, top: 16 });
  });

  it('sits 8 right of the search when the center would touch it', () => {
    // Ranking + zone detail at 1440, then 1280.
    for (const [width, left, right] of [
      [1440, 748, 1048],
      [1280, 708, 968],
    ] as const)
      expect(
        placeBasisSwitchBesideSearch(
          map(width, 800),
          narrow,
          box(left, 16, right, 60),
          [],
        ),
      ).toEqual({ left: right + 8, top: 16 });
  });

  it('leaves a chip with a longer text its room', () => {
    // 1280 ranking + zone detail, first load failed.
    const at = (right: number, chip: number) =>
      placeBasisSwitchBesideSearch(
        map(1280, 800),
        narrow,
        box(708, 16, right, 60),
        [],
        chip,
      );
    expect(at(968, 160)).toEqual({ left: 708, top: 68 });
    expect(at(930, 160)).toEqual({ left: 938, top: 16 });
  });

  it('drops below the search, left aligned, when the chip needs the room', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1172, 800),
        narrow,
        box(708, 16, 968, 60),
        [],
      ),
    ).toEqual({ left: 708, top: 68 });
  });

  it('moves below search results while it is dropped', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1172, 800),
        narrow,
        box(708, 16, 968, 60),
        [box(708, 68, 968, 300)],
      ),
    ).toEqual({ left: 708, top: 308 });
  });

  it('gives up when there is no room below either', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1172, 120),
        narrow,
        box(708, 16, 968, 60),
        [],
      ),
    ).toBeUndefined();
  });
});
