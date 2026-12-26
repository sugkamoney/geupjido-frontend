import { describe, expect, it } from 'vitest';
import {
  companionParticle,
  emptyZoneTimeline,
  fitName,
  objectParticle,
  progressDelay,
} from './model';
describe('worldcup presentation', () => {
  it('does not infer ratios or use a public disclosure threshold', () => {
    expect(progressDelay({ kind: 'visible', values: [53, 47] }, false)).toBe(
      1100,
    );
    expect(progressDelay({ kind: 'hidden' }, false)).toBe(600);
    expect(progressDelay({ kind: 'visible', values: [53, 47] }, true)).toBe(
      600,
    );
    expect(objectParticle('압구정')).toBe('을');
    expect(objectParticle('청라')).toBe('를');
    expect(companionParticle('논현')).toBe('과');
    expect(companionParticle('반포')).toBe('와');
  });
  it('moves on sooner in the desktop window', () => {
    const visible = { kind: 'visible', values: [53, 47] } as const;
    expect(progressDelay(visible, false, true)).toBe(700);
    expect(progressDelay({ kind: 'hidden' }, false, true)).toBe(450);
    // A recovered pick has no ratio to read either.
    expect(progressDelay(undefined, false, true)).toBe(450);
    expect(progressDelay(visible, true, true)).toBe(600);
    expect(progressDelay({ kind: 'hidden' }, true, true)).toBe(600);
  });
  it.each([
    [200, 276, 26],
    [276, 276, 26],
    [359, 276, 19],
    [900, 276, 17],
  ])(
    'draws a name %ipx wide at %ipx of room in %ipx type',
    (width, room, px) => {
      expect(fitName(width, room)).toBe(px);
    },
  );
  it('fits the subject particle of the empty zone timeline to the name', () => {
    expect(emptyZoneTimeline('압구정')).toBe(
      '압구정이 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.',
    );
    expect(emptyZoneTimeline('청라')).toBe(
      '청라가 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.',
    );
  });
});
