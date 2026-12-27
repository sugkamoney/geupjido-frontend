import { useEffect, useEffectEvent } from 'react';
import { useLayout } from './layout';

/**
 * The back button of a phone closes what is open on top of the screen. Each
 * open layer has one entry in the browser history, with the same address, and
 * a layer that a button closes gives its entry back.
 */
type Layer = { back: () => void };

/** The open layers from the bottom up; `layers[n]` stands on entry `n + 1`. */
const layers: Layer[] = [];
/** The entry the browser is on, counted from the page below all layers. */
let position = 0;
/** Our own way back is under way; the browser answers it with `popstate`. */
let returning = false;
let listening = false;

const KEY = 'backLayer';
/** The router keeps its own values in the same state, so ours is one of many. */
const stateOf = () => (history.state ?? {}) as Record<string, unknown>;
const readPosition = () => Number(stateOf()[KEY] ?? 0);

/** Brings the history to one entry for each open layer. */
function settle() {
  if (returning) return;
  if (position > layers.length) {
    returning = true;
    history.go(layers.length - position);
    return;
  }
  while (position < layers.length) {
    // The router may have replaced this entry, and our mark with it.
    if (readPosition() !== position)
      history.replaceState({ ...stateOf(), [KEY]: position }, '');
    position += 1;
    history.pushState({ ...stateOf(), [KEY]: position }, '');
  }
}

function onPopState() {
  position = readPosition();
  if (returning) returning = false;
  else while (layers.length > position) layers.pop()!.back();
  // Also turns around on an entry whose layer has closed: the visitor went
  // forward to it, or opened another layer in the meantime.
  settle();
}

function listen() {
  if (listening) return;
  listening = true;
  // A reload keeps the entry, not the layer that it stood for.
  position = readPosition();
  window.addEventListener('popstate', onPopState);
}

/**
 * Closes `open` with the back button, in the mobile layout only. `onBack` is
 * not called when the screen itself closes the layer.
 */
export function useBackLayer(open: boolean, onBack: () => void) {
  const active = useLayout() === 'mobile' && open;
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!active) return;
    listen();
    const layer: Layer = { back: () => back() };
    layers.push(layer);
    // Later, so a layer that opens as another one closes takes over its entry.
    queueMicrotask(settle);
    return () => {
      const index = layers.indexOf(layer);
      if (index >= 0) layers.splice(index, 1);
      queueMicrotask(settle);
    };
  }, [active]);
}

/** For a second press on the selected tab. False when nothing is open. */
export function closeTopLayer() {
  const top = layers.at(-1);
  top?.back();
  return !!top;
}
