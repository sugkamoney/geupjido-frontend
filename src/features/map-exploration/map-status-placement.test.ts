import { describe, expect, it } from 'vitest';
import {
  placeMapStatus,
  placeMapStatusChip,
  voteBubbleBlocked,
} from './map-status-placement';

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});

describe('desktop map status placement', () => {
  it('keeps the Figma anchor across desktop panel configurations', () => {
    for (const left of [64, 432, 826]) {
      expect(
        placeMapStatus(box(left, 0, 1920, 1080), [
          box(left + 12, 16, left + 472, 60),
          box(1860, 960, 1904, 1064),
        ]),
      ).toEqual({ right: 1904, top: 16, width: 440, height: 550 });
    }
  });

  it('stays at the top anchor when only the expanded width meets the basis switch', () => {
    // 1920 ranking + zone detail: the 256 trigger clears the switch, the 440
    // popover would not, so the popover narrows instead of the card dropping.
    expect(
      placeMapStatus(box(0, 0, 1920, 1080), [
        box(0, 0, 64, 1080),
        box(64, 0, 454, 1080),
        box(470, 16, 830, 1064),
        box(838, 16, 1178, 60),
        box(1299, 16, 1459, 60),
        box(1864, 830, 1904, 1064),
      ]),
    ).toEqual({ right: 1904, top: 16, width: 437, height: 550 });
  });

  it('finds room below search and alerts while leaving zoom controls reachable', () => {
    expect(
      placeMapStatus(box(826, 0, 1280, 720), [
        box(838, 16, 1264, 60),
        box(838, 68, 1178, 250),
        box(838, 258, 1178, 300),
        box(1220, 604, 1264, 704),
      ]),
    ).toEqual({ right: 1212, top: 308, width: 370, height: 396 });
  });

  it('uses the space beside search results when it fits the trigger', () => {
    expect(
      placeMapStatus(box(620, 0, 1280, 720), [box(630, 16, 990, 650)]),
    ).toEqual({ right: 1264, top: 16, width: 266, height: 550 });
  });

  it('returns no interactive slot when the trigger cannot fit', () => {
    expect(
      placeMapStatus(box(826, 0, 1280, 420), [box(830, 16, 1250, 314)]),
    ).toBeUndefined();
  });
});

describe('narrow desktop status chip placement', () => {
  const rail = box(0, 0, 64, 900);

  it('ignores the search and switch row for the popover width', () => {
    // 1440 ranking + zone detail (Figma 1209:8507).
    expect(
      placeMapStatusChip(box(64, 0, 1440, 900), [
        rail,
        box(64, 0, 404, 900),
        box(420, 16, 740, 884),
        box(748, 16, 1048, 60),
        box(1056, 16, 1214, 60),
        box(1384, 650, 1424, 884),
      ]),
    ).toEqual({ right: 1424, top: 16, width: 440, height: 470 });
  });

  it('narrows the popover beside a switch that dropped below the search', () => {
    // 1101 ranking + zone detail.
    expect(
      placeMapStatusChip(box(64, 0, 1101, 900), [
        rail,
        box(400, 16, 700, 884),
        box(708, 16, 962, 60),
        box(708, 68, 866, 112),
        box(1045, 650, 1085, 884),
      ]),
    ).toEqual({ right: 1085, top: 16, width: 211, height: 470 });
  });

  it('stops the popover above the map controls', () => {
    expect(
      placeMapStatusChip(box(64, 0, 1280, 720), [
        rail,
        box(1224, 470, 1264, 704),
      ]),
    ).toEqual({ right: 1264, top: 16, width: 440, height: 446 });
  });

  it('keeps room for the vote button beside wide search results', () => {
    expect(
      placeMapStatusChip(box(64, 0, 1101, 900), [
        rail,
        box(708, 16, 962, 60),
        box(708, 68, 997, 600),
      ]),
    ).toEqual({ right: 1085, top: 16, width: 80, height: 470 });
  });

  it('moves away only when something covers the chip itself', () => {
    const placed = placeMapStatusChip(box(64, 0, 1280, 900), [
      box(1100, 16, 1264, 60),
    ]);
    expect(placed).toMatchObject({ right: 1264, top: 68 });
  });

  it('hides when the map cannot hold the chip and the vote button', () => {
    expect(placeMapStatusChip(box(64, 0, 1280, 140), [rail])).toBeUndefined();
  });
});

describe('status chip placement on an upright tablet', () => {
  const map = box(64, 0, 768, 1024);
  const controls = box(712, 774, 752, 1008);

  it('stands under a search that takes the whole row', () => {
    // Zone detail (Figma 1249:15628). The switch comes first in the page.
    const search = box(408, 16, 752, 60);
    expect(
      placeMapStatusChip(
        map,
        [
          box(0, 0, 64, 1024),
          box(408, 68, 566, 112),
          box(80, 16, 400, 1008),
          search,
          controls,
        ],
        search,
      ),
    ).toEqual({ right: 752, top: 68, width: 344, height: 470 });
  });

  it('stays in the row of a search that leaves it room', () => {
    const search = box(80, 16, 340, 60);
    expect(
      placeMapStatusChip(
        map,
        [box(0, 0, 64, 1024), box(348, 16, 506, 60), search, controls],
        search,
      ),
    ).toEqual({ right: 752, top: 16, width: 440, height: 470 });
  });
});

describe('vote bubble room', () => {
  const map = box(64, 0, 1280, 720);
  it('keeps the bubble when it clears the map edge and every obstacle', () => {
    expect(
      voteBubbleBlocked(box(782, 159, 1172, 205), map, [box(76, 16, 436, 704)]),
    ).toBe(false);
  });

  it('hides the bubble when it would cover a panel or leave the map', () => {
    // 1280 ranking + zone detail: the detail panel ends at 804.
    expect(
      voteBubbleBlocked(box(782, 159, 1172, 205), map, [
        box(444, 16, 804, 704),
      ]),
    ).toBe(true);
    expect(voteBubbleBlocked(box(60, 159, 450, 205), map, [])).toBe(true);
  });

  it('keeps the 4 of its sway free on the left', () => {
    const panel = (right: number) => [box(400, 16, right, 704)];
    const bubble = box(782, 159, 1172, 205);
    expect(voteBubbleBlocked(bubble, map, panel(770))).toBe(false);
    expect(voteBubbleBlocked(bubble, map, panel(771))).toBe(true);
    expect(voteBubbleBlocked(box(84, 159, 474, 205), map, [])).toBe(false);
    expect(voteBubbleBlocked(box(83, 159, 473, 205), map, [])).toBe(true);
  });

  it('ignores obstacles above or below the bubble', () => {
    expect(
      voteBubbleBlocked(box(782, 159, 1172, 205), map, [
        box(700, 16, 1000, 60),
        box(700, 600, 1000, 700),
      ]),
    ).toBe(false);
  });
});
