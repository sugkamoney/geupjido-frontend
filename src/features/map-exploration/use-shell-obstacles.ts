import { useEffectEvent, useLayoutEffect, type RefObject } from 'react';

export type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/**
 * Re-measures a desktop map overlay whenever the map slot or any shell element
 * matching `selector` appears, disappears, resizes, or moves. The slot must be
 * a direct child of the map slot inside `.app-shell`.
 */
export function useShellObstacles(
  slotRef: RefObject<HTMLElement | null>,
  selector: string,
  onMeasure: (map: DOMRect, obstacles: Element[]) => void,
) {
  const measureEvent = useEffectEvent(onMeasure);
  useLayoutEffect(() => {
    const slot = slotRef.current;
    const shell = slot?.closest('.app-shell');
    const map = slot?.parentElement;
    if (!slot || !shell || !map || !window.ResizeObserver) return;

    let obstacles = new Set<Element>();
    const measure = () =>
      measureEvent(
        map.getBoundingClientRect(),
        [...obstacles].filter((node) => node.getClientRects().length > 0),
      );
    const sizes = new ResizeObserver(measure);
    sizes.observe(map);
    const observeObstacles = () => {
      const next = new Set(shell.querySelectorAll(selector));
      for (const node of obstacles) {
        if (!next.has(node)) sizes.unobserve(node);
      }
      for (const node of next) {
        if (obstacles.has(node)) continue;
        sizes.observe(node);
        // The map frame can reposition a notice without changing its size;
        // an overlay slot can be hidden in place (`data-placed`).
        changes.observe(node, {
          attributes: true,
          attributeFilter: ['style', 'hidden', 'data-placed'],
        });
      }
      obstacles = next;
      measure();
    };
    const affectsPlacement = (node: Node) =>
      node instanceof Element &&
      (node.matches(selector) || !!node.querySelector(selector));
    const changes = new MutationObserver((records) => {
      if (
        records.some(({ type, target, addedNodes, removedNodes }) =>
          type === 'attributes'
            ? target === shell || obstacles.has(target as Element)
            : [...addedNodes, ...removedNodes].some(affectsPlacement),
        )
      )
        observeObstacles();
    });
    changes.observe(shell, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'hidden',
        'data-panel-open',
        'data-detail-open',
        'data-active-panel',
      ],
    });
    observeObstacles();
    return () => {
      changes.disconnect();
      sizes.disconnect();
    };
  }, [slotRef, selector]);
}
