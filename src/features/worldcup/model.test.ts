import { describe, expect, it } from 'vitest';
import { emptyZoneTimeline, objectParticle, progressDelay } from './model';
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
  });
  it('fits the subject particle of the empty zone timeline to the name', () => {
    expect(emptyZoneTimeline('압구정')).toBe(
      '압구정이 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.',
    );
    expect(emptyZoneTimeline('청라')).toBe(
      '청라가 나온 판이 아직 없어요. 전체를 눌러 다른 판을 보세요.',
    );
  });
});
