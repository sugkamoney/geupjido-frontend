type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

const inset = 16;
const gap = 8;
const triggerWidth = 256;
const triggerHeight = 124;
const expandedWidth = 440;
// Figma Map/Vote Button: 80 tall, 12 below the card or its open popover.
const voteWidth = 80;
const voteHeight = 12 + voteWidth;
const popoverHeight = 326;
const expandedHeight = triggerHeight + gap + popoverHeight + voteHeight;
/** Figma Map/Status Chip (1209:334): the collapsed status up to 1919px. */
export const statusChip = { width: 115, height: 44 };
const chipExpandedHeight = statusChip.height + gap + popoverHeight + voteHeight;

export function placeMapStatus(map: Box, obstacles: Box[]) {
  const left = map.left + inset;
  const right = map.right - inset;
  const top = map.top + inset;
  const bottom = map.bottom - inset;
  const leftEdges = [left, ...obstacles.map((box) => box.right + gap)];
  const search = (rightEdges: number[], topEdges: number[]) => {
    let best:
      { right: number; top: number; width: number; height: number } | undefined;
    let bestArea = 0;

    for (const x of rightEdges) {
      for (const y of topEdges) {
        for (const start of leftEdges) {
          const width = Math.min(expandedWidth, x - Math.max(left, start));
          if (width < triggerWidth) continue;
          let end = Math.min(bottom, y + expandedHeight);
          for (const box of obstacles) {
            if (
              box.right + gap <= x - width ||
              box.left - gap >= x ||
              box.bottom + gap <= y
            )
              continue;
            end = Math.min(end, box.top - gap);
          }
          const height = end - y;
          const area = width * height;
          if (height < triggerHeight || area <= bestArea) continue;
          best = { right: x, top: y, width, height };
          bestArea = area;
          if (width === expandedWidth && height === expandedHeight) return best;
        }
      }
    }
    return best;
  };
  // Figma home (top-right, 16 inset) whenever the collapsed trigger fits
  // there; the popover narrows beside whatever it meets. Only when an
  // obstacle blocks the trigger itself does the card move elsewhere.
  return (
    search([right], [top]) ??
    search(
      [right, ...obstacles.map((box) => box.left - gap)]
        .filter((edge) => edge <= right && edge - left >= triggerWidth)
        .sort((a, b) => b - a),
      [top, ...obstacles.map((box) => box.bottom + gap)]
        .filter((edge) => edge >= top && bottom - edge >= triggerHeight)
        .sort((a, b) => a - b),
    )
  );
}

/**
 * Tablet and narrow desktop: the chip and what hangs below it are placed separately, so
 * the search and switch beside the chip never narrow the popover under them.
 * The returned width is the popover's; the height includes the chip.
 *
 * `search` is that of a tablet: upright it takes the row (Figma 1249:15628),
 * and then the chip stands 8 under it.
 */
export function placeMapStatusChip(map: Box, obstacles: Box[], search?: Box) {
  const left = map.left + inset;
  const right = map.right - inset;
  const top = map.top + inset;
  const bottom = map.bottom - inset;
  if (bottom - top < statusChip.height + voteHeight) return undefined;
  const leftEdges = [left, ...obstacles.map((box) => box.right + gap)];

  const chipFits = (x: number, y: number) =>
    x - statusChip.width >= left &&
    y + statusChip.height <= bottom &&
    !obstacles.some(
      (box) =>
        box.right + gap > x - statusChip.width &&
        box.left - gap < x &&
        box.bottom + gap > y &&
        box.top - gap < y + statusChip.height,
    );
  const roomBelow = (
    x: number,
    y: number,
    minWidth: number,
    minHeight = statusChip.height + voteHeight,
  ) => {
    let best: { width: number; height: number } | undefined;
    for (const start of leftEdges) {
      const width = Math.min(expandedWidth, x - Math.max(left, start));
      if (width < minWidth) continue;
      let end = Math.min(bottom, y + chipExpandedHeight);
      for (const box of obstacles) {
        if (
          box.right + gap > x - width &&
          box.left - gap < x &&
          box.bottom > y + statusChip.height
        )
          end = Math.min(end, box.top - gap);
      }
      const height = end - y;
      if (height < minHeight) continue;
      if (!best || width * height > best.width * best.height)
        best = { width, height };
    }
    return best;
  };
  const place = (x: number, y: number) => {
    if (!chipFits(x, y)) return undefined;
    // Beside wide search results only the vote button's column may be left.
    const room =
      roomBelow(x, y, statusChip.width) ??
      roomBelow(x, y, voteWidth) ??
      roomBelow(x, y, statusChip.width, statusChip.height);
    return { right: x, top: y, ...(room ?? statusChip) };
  };

  const taken = search && search.right + gap > right - statusChip.width;
  const home = place(right, taken ? search.bottom + gap : top);
  if (home) return home;
  let best: ReturnType<typeof place>;
  for (const x of [right, ...obstacles.map((box) => box.left - gap)]) {
    if (x > right) continue;
    for (const y of [top, ...obstacles.map((box) => box.bottom + gap)]) {
      if (y < top) continue;
      const next = place(x, y);
      if (
        next &&
        (!best || next.width * next.height > best.width * best.height)
      )
        best = next;
    }
  }
  return best;
}

// How far left the painted bubble sways from its resting box (map-vote-sway).
const bubbleSway = 4;

/**
 * The Map/Vote Bubble sits left of the button and may reach past the slot.
 * It is blocked when it leaves the map (inset 16) or meets any obstacle.
 * `bubble` is the resting box, so the answer never depends on the sway.
 */
export function voteBubbleBlocked(bubble: Box, map: Box, obstacles: Box[]) {
  const left = bubble.left - bubbleSway;
  if (left < map.left + inset || bubble.top < map.top) return true;
  return obstacles.some(
    (box) =>
      box.left - gap < bubble.right &&
      box.right + gap > left &&
      box.top - gap < bubble.bottom &&
      box.bottom + gap > bubble.top,
  );
}
