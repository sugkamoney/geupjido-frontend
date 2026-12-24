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

  it('sits 8 right of the search whatever panels are open', () => {
    // No panel and ranking + zone detail at 1440, then 1280.
    for (const [width, left, right] of [
      [1440, 80, 380],
      [1440, 748, 1048],
      [1280, 708, 901],
    ] as const) {
      expect(
        placeBasisSwitchBesideSearch(
          map(width, 800),
          narrow,
          box(left, 16, right, 60),
          [],
        ),
      ).toEqual({ left: right + 8, top: 16 });
    }
  });

  it('drops below the search, left aligned, when the chip needs the room', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1246, 800),
        narrow,
        box(708, 16, 1008, 60),
        [],
      ),
    ).toEqual({ left: 708, top: 68 });
  });

  it('moves below search results while it is dropped', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1246, 800),
        narrow,
        box(708, 16, 1008, 60),
        [box(708, 68, 1008, 300)],
      ),
    ).toEqual({ left: 708, top: 308 });
  });

  it('gives up when there is no room below either', () => {
    expect(
      placeBasisSwitchBesideSearch(
        map(1246, 120),
        narrow,
        box(708, 16, 1008, 60),
        [],
      ),
    ).toBeUndefined();
  });
});
