import { useEffect, useState, type ComponentPropsWithRef } from 'react';
import { GradeChip } from '../../components/ui';
import type { MapBasis } from '../map-basis/model';

/** PC HTML: 0.45s, 1 - (1 - t)^3. The chip color in CSS uses the same curve. */
const DURATION_MS = 450;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Counts from the number on screen to the new one when the basis changes. A
 * data update, a missing grade (`—`), a newly mounted label and reduced motion
 * show the new value at once.
 */
function useBasisCount(value: string, basis: MapBasis) {
  const [previous, setPrevious] = useState({ value, basis });
  const [run, setRun] = useState<{ from: number; to: number }>();
  const [text, setText] = useState(value);
  if (previous.basis !== basis || previous.value !== value) {
    const current = run ? text : previous.value;
    const from = Number(current);
    const to = Number(value);
    const animate =
      previous.basis !== basis &&
      Number.isFinite(from) &&
      Number.isFinite(to) &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setPrevious({ value, basis });
    setText(current);
    setRun(animate ? { from, to } : undefined);
  }
  useEffect(() => {
    if (!run) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.max(0, now - start) / DURATION_MS;
      if (t >= 1) {
        setRun(undefined);
        return;
      }
      setText((run.from + (run.to - run.from) * easeOut(t)).toFixed(1));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [run]);
  return run ? text : value;
}

/** Grade chip of a map label: the only chip that animates the basis switch. */
export function LabelGradeChip({
  basis,
  value,
  ...props
}: ComponentPropsWithRef<typeof GradeChip> & { basis: MapBasis }) {
  return <GradeChip {...props} value={useBasisCount(value, basis)} />;
}
