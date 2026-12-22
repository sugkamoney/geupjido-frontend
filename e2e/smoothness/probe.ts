import type { Page } from '@playwright/test';

// Injected before any app script. Records, per animation frame, which
// meaningful UI pieces are on screen, plus layout shifts, long tasks, frame
// gaps, DOM churn and React commits. Everything lands on window.__probe.
export const probeInit = () => {
  type Interval = { from: number; to: number | null };
  const w = window as unknown as Record<string, unknown>;
  const p = {
    t0: performance.now(),
    marks: [] as { name: string; t: number }[],
    shifts: [] as { t: number; value: number; nodes: string[] }[],
    longTasks: [] as { t: number; d: number }[],
    frames: [] as [number, number][],
    commits: [] as number[],
    mutations: [] as { t: number; added: number; removed: number }[],
    presence: {} as Record<string, Interval[]>,
  };
  w.__probe = p;
  const now = () => performance.now();
  const describe = (n: Element | null | undefined) =>
    n
      ? `${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`
      : '?';
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        startTime: number;
        value: number;
        hadRecentInput: boolean;
        sources?: { node?: Element }[];
      }[])
        if (!e.hadRecentInput)
          p.shifts.push({
            t: e.startTime,
            value: e.value,
            nodes: (e.sources ?? []).map((s) => describe(s.node)),
          });
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    /* WebKit has no layout-shift */
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        p.longTasks.push({ t: e.startTime, d: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {
    /* unsupported */
  }
  // React DevTools hook: production React still reports every commit.
  w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onCommitFiberRoot: () => p.commits.push(now()),
    onCommitFiberUnmount: () => {},
    onPostCommitFiberRoot: () => {},
    checkDCE: () => {},
    isDisabled: false,
  };
  const selector = [
    'h1',
    'h2',
    'h3',
    '[role=status]',
    '[role=alert]',
    '[role=dialog]',
    '[role=region]',
    'nav',
    'aside',
    'button',
    'img',
    '.exploration-map',
    '.exploration-label',
    '.exploration-pin',
    '.page > .message',
  ].join(',');
  const keyOf = (el: Element) => {
    const text = (el.getAttribute('aria-label') ?? el.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 28);
    return `${describe(el)}|${text}`;
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (
      r.bottom < 0 ||
      r.right < 0 ||
      r.top > innerHeight ||
      r.left > innerWidth
    )
      return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && Number(s.opacity) > 0.05;
  };
  let last = now();
  const open = new Set<string>();
  const tick = () => {
    const t = now();
    p.frames.push([t, t - last]);
    last = t;
    const seen = new Set<string>();
    for (const el of Array.from(document.querySelectorAll(selector)))
      if (visible(el)) seen.add(keyOf(el));
    for (const k of seen)
      if (!open.has(k)) {
        open.add(k);
        (p.presence[k] ??= []).push({ from: t, to: null });
      }
    for (const k of [...open])
      if (!seen.has(k)) {
        open.delete(k);
        const list = p.presence[k]!;
        list[list.length - 1]!.to = t;
      }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const startMutations = () =>
    new MutationObserver((records) => {
      let added = 0;
      let removed = 0;
      for (const r of records) {
        for (const n of Array.from(r.addedNodes)) if (n.nodeType === 1) added++;
        for (const n of Array.from(r.removedNodes))
          if (n.nodeType === 1) removed++;
      }
      if (added || removed) p.mutations.push({ t: now(), added, removed });
    }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.documentElement) startMutations();
  else document.addEventListener('DOMContentLoaded', startMutations);
};

export type ProbeData = {
  t0: number;
  marks: { name: string; t: number }[];
  shifts: { t: number; value: number; nodes: string[] }[];
  longTasks: { t: number; d: number }[];
  frames: [number, number][];
  commits: number[];
  mutations: { t: number; added: number; removed: number }[];
  presence: Record<string, { from: number; to: number | null }[]>;
};

export async function mark(page: Page, name: string) {
  await page.evaluate((n) => {
    const p = (window as unknown as { __probe: ProbeData }).__probe;
    p.marks.push({ name: n, t: performance.now() });
  }, name);
}

export async function collect(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __probe: ProbeData }).__probe,
  );
}

// Turns raw probe data into findings for a window [from, to].
export function analyze(d: ProbeData, from = 0, to = Infinity) {
  const inWin = (t: number) => t >= from && t <= to;
  // Blink: a piece leaves the screen and comes back within 600 ms.
  const blinks: string[] = [];
  // Flash: a piece shows for under 400 ms and never comes back.
  const flashes: string[] = [];
  for (const [key, list] of Object.entries(d.presence)) {
    for (let i = 0; i + 1 < list.length; i++) {
      const gap = list[i + 1]!.from - (list[i]!.to ?? Infinity);
      if (gap < 600 && inWin(list[i]!.to ?? -1))
        blinks.push(`${key} (gone ${gap.toFixed(0)}ms)`);
    }
    const lastSeg = list[list.length - 1]!;
    for (const seg of list) {
      if (seg.to === null || !inWin(seg.from)) continue;
      const shown = seg.to - seg.from;
      if (shown < 400 && seg === lastSeg)
        flashes.push(`${key} (shown ${shown.toFixed(0)}ms)`);
    }
  }
  const frames = d.frames.filter(([t]) => inWin(t)).map(([, g]) => g);
  const shifts = d.shifts.filter((s) => inWin(s.t));
  return {
    cls: +shifts.reduce((a, s) => a + s.value, 0).toFixed(4),
    shiftNodes: [...new Set(shifts.flatMap((s) => s.nodes))].slice(0, 8),
    longTasks: d.longTasks
      .filter((l) => inWin(l.t))
      .map((l) => Math.round(l.d)),
    jankFrames: frames.filter((f) => f > 50).length,
    worstFrame: Math.round(Math.max(0, ...frames)),
    commits: d.commits.filter(inWin).length,
    domChurn: d.mutations
      .filter((m) => inWin(m.t))
      .reduce((a, m) => a + m.added + m.removed, 0),
    blinks: [...new Set(blinks)],
    flashes: [...new Set(flashes)],
  };
}
