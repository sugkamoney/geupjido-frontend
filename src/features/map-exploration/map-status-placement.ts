type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

const inset = 16;
const gap = 8;
const triggerWidth = 256;
const triggerHeight = 124;
const expandedWidth = 440;
// Figma Map/Vote Button: 80 tall, 12 below the card or its open popover.
const voteHeight = 12 + 80;
const expandedHeight = triggerHeight + gap + 326 + voteHeight;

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
 * The Map/Vote Bubble sits left of the button and may reach past the slot.
 * It is blocked when it leaves the map (inset 16) or meets any obstacle.
 */
export function voteBubbleBlocked(bubble: Box, map: Box, obstacles: Box[]) {
  if (bubble.left < map.left + inset || bubble.top < map.top) return true;
  return obstacles.some(
    (box) =>
      box.left - gap < bubble.right &&
      box.right + gap > bubble.left &&
      box.top - gap < bubble.bottom &&
      box.bottom + gap > bubble.top,
  );
}
