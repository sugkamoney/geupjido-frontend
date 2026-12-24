import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BASIS_TOAST_MS, MapBasisSwitch, MapBasisToast } from './basis-switch';
import type { MapBasis } from './model';

afterEach(() => vi.useRealTimers());

function Harness({ onChange }: { onChange?: (basis: MapBasis) => void }) {
  const [basis, setBasis] = useState<MapBasis>('initial');
  const [revision, setRevision] = useState(0);
  return (
    <>
      <MapBasisSwitch
        basis={basis}
        onChange={(next) => {
          onChange?.(next);
          setRevision((value) => value + 1);
          setBasis(next);
        }}
      />
      <MapBasisToast basis={basis} revision={revision} />
    </>
  );
}

describe('map basis switch', () => {
  it('is a radio group that starts on the initial basis with one tab stop', () => {
    render(<Harness />);
    const group = screen.getByRole('radiogroup', { name: '급지 기준' });
    const initial = screen.getByRole('radio', { name: '초기 급지' });
    const vote = screen.getByRole('radio', { name: '민심 급지' });
    expect(group).toContainElement(initial);
    expect(initial).toBeChecked();
    expect(initial).toHaveAttribute('tabindex', '0');
    expect(vote).not.toBeChecked();
    expect(vote).toHaveAttribute('tabindex', '-1');
    // Visible text follows the Figma width; the name keeps the full term.
    expect(initial).toHaveTextContent('초기');
    expect(vote).toHaveTextContent('민심');
  });

  it('selects with click and arrow keys, moving focus with the selection', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const initial = screen.getByRole('radio', { name: '초기 급지' });
    const vote = screen.getByRole('radio', { name: '민심 급지' });
    initial.focus();
    fireEvent.keyDown(initial, { key: 'ArrowRight' });
    expect(vote).toBeChecked();
    expect(vote).toHaveFocus();
    fireEvent.keyDown(vote, { key: 'ArrowRight' });
    expect(initial).toBeChecked();
    expect(initial).toHaveFocus();
    fireEvent.keyDown(initial, { key: 'End' });
    expect(vote).toBeChecked();
    fireEvent.keyDown(vote, { key: 'Home' });
    expect(initial).toBeChecked();
    fireEvent.click(vote);
    expect(onChange.mock.calls).toEqual([
      ['vote'],
      ['initial'],
      ['vote'],
      ['initial'],
      ['vote'],
    ]);
    // Clicking the selected option is not a change.
    fireEvent.click(vote);
    expect(onChange).toHaveBeenCalledTimes(5);
  });

  it('announces the basis in a status toast for 2.4 seconds after a change', () => {
    vi.useFakeTimers();
    render(<Harness />);
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('radio', { name: '민심 급지' }));
    expect(region).toHaveTextContent(
      '민심 급지를 보고 있어요회색은 모으는 중이에요',
    );
    act(() => vi.advanceTimersByTime(BASIS_TOAST_MS - 100));
    fireEvent.click(screen.getByRole('radio', { name: '초기 급지' }));
    // A new change restarts the 2.4s window.
    act(() => vi.advanceTimersByTime(BASIS_TOAST_MS - 100));
    expect(region).toHaveTextContent('초기 급지를 보고 있어요');
    expect(region).not.toHaveTextContent('회색은 모으는 중');
    act(() => vi.advanceTimersByTime(100));
    expect(region).toBeEmptyDOMElement();
  });
});

describe('map basis switch keys', () => {
  it('moves from the focused option and leaves modified arrows to the browser', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const initial = screen.getByRole('radio', { name: '초기 급지' });
    const vote = screen.getByRole('radio', { name: '민심 급지' });
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey'])
      expect(
        fireEvent.keyDown(initial, { key: 'ArrowRight', [modifier]: true }),
      ).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    // Focus can sit on the unchecked option (pointer down without a click).
    vote.focus();
    fireEvent.keyDown(vote, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    expect(initial).toHaveFocus();
    expect(initial).toBeChecked();
  });
});
