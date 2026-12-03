import type { Box } from './use-shell-obstacles';

const inset = 16;
const gap = 8;

/**
 * Figma Map/Basis Switch: 16 from the map top, horizontally centered in the
 * uncovered map. Like the map frame, the uncovered map starts 8 after the
 * rightmost left rail or panel.
 *
 * A box on the switch's left half (search, level toggle) nudges it right while
 * it still fits; any other overlap moves it down and re-centers it.
 *
 * Returns the switch's left/top relative to the map, or undefined when the
 * uncovered map is too narrow or short.
 */
export function placeBasisSwitch(
  map: Box,
  size: { width: number; height: number },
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
  const hits = (x: number, y: number) =>
    obstacles.filter(
      (box) =>
        box.left < x + size.width + gap &&
        box.right + gap > x &&
        box.top < y + size.height + gap &&
        box.bottom + gap > y,
    );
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
