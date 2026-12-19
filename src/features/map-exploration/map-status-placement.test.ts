import { describe, expect, it } from 'vitest';
import { placeMapStatus, voteBubbleBlocked } from './map-status-placement';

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

  it('ignores obstacles above or below the bubble', () => {
    expect(
      voteBubbleBlocked(box(782, 159, 1172, 205), map, [
        box(700, 16, 1000, 60),
        box(700, 600, 1000, 700),
      ]),
    ).toBe(false);
  });
});
