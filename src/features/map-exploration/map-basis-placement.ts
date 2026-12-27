import { statusChip } from './map-status-placement';
import type { Box } from './use-shell-obstacles';

export const inset = 16;
export const gap = 8;
/** The switch as the design's font draws it here. */
export const basisSwitchWidth = 158;

type Size = { width: number; height: number };

const overlapping = (boxes: Box[], x: number, y: number, size: Size) =>
  boxes.filter(
    (box) =>
      box.left < x + size.width + gap &&
      box.right + gap > x &&
      box.top < y + size.height + gap &&
      box.bottom + gap > y,
  );

/**
 * Figma Map/Basis Switch: 16 from the map top, horizontally centered in the
 * uncovered map. Like the map frame, the uncovered map starts 8 after the
 * rightmost left rail or panel.
 *
 * A box on the switch's left half (search) nudges it right while
 * it still fits; any other overlap moves it down and re-centers it.
 *
 * Returns the switch's left/top relative to the map, or undefined when the
 * uncovered map is too narrow or short.
 */
export function placeBasisSwitch(
  map: Box,
  size: Size,
  panels: Box[],
  obstacles: Box[],
) {
  // Desktop panels cover the map's left edge for its full height.
  const left = Math.max(
    map.left,
    ...panels
      .filter((box) => box.top < map.top + inset + size.height)
      .map((box) => box.right + gap),
  );
  const right = map.right - inset;
  if (right - left < size.width + inset) return undefined;
  const centered = Math.round((left + map.right) / 2 - size.width / 2);
  const hits = (x: number, y: number) => overlapping(obstacles, x, y, size);
  let x = centered;
  let y = map.top + inset;
  // Each pass strictly moves right at the same y, or strictly down.
  for (let pass = 0; pass < 64; pass++) {
    const hit = hits(x, y);
    if (!hit.length) break;
    const nudged = Math.max(...hit.map((box) => box.right + gap));
    const fromLeft = hit.every(
      (box) => (box.left + box.right) / 2 < x + size.width / 2,
    );
    if (fromLeft && nudged + size.width <= right) {
      x = nudged;
      continue;
    }
    y = Math.max(...hit.map((box) => box.bottom + gap));
    x = centered;
  }
  if (hits(x, y).length || y + size.height > map.bottom - inset)
    return undefined;
  return { left: x - map.left, top: y - map.top };
}

/**
 * Beside the chip (Figma 1209:8504, 1445:31088): centered between the
 * search's left edge and the map's right edge while that clears the search and
 * the status chip, otherwise 8 right of the search. When neither fits in the
 * row, as under the wide search of an upright tablet, the switch starts a
 * second row 8 below.
 */
export function placeBasisSwitchBesideSearch(
  map: Box,
  size: Size,
  search: Box,
  obstacles: Box[],
  /** The rendered chip; a loading or error text outgrows the design's 115. */
  chipWidth = statusChip.width,
) {
  const right = map.right - inset;
  const beside = search.right + gap;
  const centered = Math.round((search.left + map.right) / 2 - size.width / 2);
  for (const x of [centered, beside])
    if (
      x >= beside &&
      x + size.width <= right - Math.max(chipWidth, statusChip.width) - gap &&
      !overlapping(obstacles, x, search.top, size).length
    )
      return { left: x - map.left, top: search.top - map.top };

  let y = search.bottom + gap;
  // Each pass strictly moves down, past at least one obstacle.
  for (let pass = 0; pass <= obstacles.length; pass++) {
    const hit = overlapping(obstacles, search.left, y, size);
    if (!hit.length) break;
    y = Math.max(...hit.map((box) => box.bottom + gap));
  }
  if (search.left + size.width > right || y + size.height > map.bottom - inset)
    return undefined;
  return { left: search.left - map.left, top: y - map.top };
}
