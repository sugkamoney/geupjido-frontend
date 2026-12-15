import type { Locator } from '@playwright/test';

export type TransitionTiming = {
  property: string;
  durationMs: number;
  easing: string;
};
export type AnimationTiming = {
  name: string;
  durationMs: number;
  easing: string;
  iterations: number;
};

/** computed `transition-*`를 CSS 규칙대로 짝지어 읽는다(짧은 목록은 반복). */
export function readTransition(locator: Locator): Promise<TransitionTiming[]> {
  return locator.evaluate((el) => {
    const style = getComputedStyle(el);
    const split = (v: string) => v.split(/,(?![^(]*\))/).map((s) => s.trim());
    const toMs = (v: string) =>
      v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000;
    const props = split(style.transitionProperty);
    const durations = split(style.transitionDuration);
    const easings = split(style.transitionTimingFunction);
    return props.map((property, i) => ({
      property,
      durationMs: toMs(durations[i % durations.length]),
      easing: easings[i % easings.length],
    }));
  });
}

/** 요소에서 실행 중인 CSS 애니메이션·Web Animation의 timing을 읽는다. */
export function readAnimations(locator: Locator): Promise<AnimationTiming[]> {
  return locator.evaluate((el) =>
    el.getAnimations().map((a) => {
      const timing = a.effect?.getTiming() ?? {};
      return {
        name: (a as CSSAnimation).animationName ?? a.id,
        durationMs: Number(timing.duration ?? 0),
        easing: String(timing.easing ?? 'linear'),
        iterations: Number(timing.iterations ?? 1),
      };
    }),
  );
}
