import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Cell } from '../flow';
import { RoundToast, SixtyBurst, TenEnd, ZoneEnd } from './end-screens';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const cells = (picked: number): Cell[] => [
  ...Array<Cell>(picked).fill('picked'),
  ...Array<Cell>(10 - picked).fill('skipped'),
];
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it.each([
  [
    10,
    '10곳을 모두 골랐어요.',
    '이대로 고르면 급지 성향이 더 정확하게 나와요!',
  ],
  [
    0,
    '10판을 모두 넘겼어요.',
    '넘기지 않고 고르면 급지 성향이 더 정확하게 나와요!',
  ],
  [
    7,
    '7곳을 고르고 3판을 넘겼어요.',
    '넘기지 않고 고르면 급지 성향이 더 정확하게 나와요!',
  ],
])('sums up a set with %i picks', (picked, sum, advice) => {
  render(<TenEnd cells={cells(picked)} onNext={vi.fn()} />);
  expect(screen.getByRole('heading', { name: '10판 완료!' })).toBeVisible();
  expect(screen.getByText(sum, { exact: false })).toHaveTextContent(
    `${sum}${advice}`,
  );
});
it('counts three seconds down and moves on once', () => {
  const onNext = vi.fn();
  render(<TenEnd cells={cells(10)} onNext={onNext} />);
  expect(screen.getByText('3초 뒤 다음 10판으로 넘어가요')).toBeVisible();
  pass(1000);
  expect(screen.getByText('2초 뒤 다음 10판으로 넘어가요')).toBeVisible();
  pass(1999);
  expect(screen.getByText('1초 뒤 다음 10판으로 넘어가요')).toBeVisible();
  expect(onNext).not.toHaveBeenCalled();
  pass(1);
  expect(onNext).toHaveBeenCalledTimes(1);
  pass(10000);
  expect(onNext).toHaveBeenCalledTimes(1);
});
it('keeps its own count when the parent draws again', () => {
  const onNext = vi.fn();
  const { rerender } = render(<TenEnd cells={cells(10)} onNext={vi.fn()} />);
  pass(2000);
  rerender(<TenEnd cells={cells(10)} onNext={onNext} />);
  pass(1000);
  expect(onNext).toHaveBeenCalledTimes(1);
});
it('leaves no timer behind when the window closes', () => {
  const onNext = vi.fn();
  const { unmount } = render(<TenEnd cells={cells(10)} onNext={onNext} />);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  pass(5000);
  expect(onNext).not.toHaveBeenCalled();
});
it('leaves the sum out when the finished set is unknown', () => {
  render(<TenEnd title="30판 완료!" cells={[]} onNext={vi.fn()} />);
  expect(screen.getByRole('heading', { name: '30판 완료!' })).toBeVisible();
  expect(screen.queryByText(/넘겼어요|골랐어요/)).toBeNull();
});
it.each([
  [20, '20판 완료!', '10판만 더 하면 30판 결과가 나와요'],
  [40, '40판 완료!', '20판만 더 하면 60판 결과가 나와요'],
  [50, '50판 완료!', '10판만 더 하면 60판 결과가 나와요'],
] as const)('notes %i rounds for 2.6 seconds', (done, title, rest) => {
  const { rerender } = render(<RoundToast done={undefined} />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  rerender(<RoundToast done={done} />);
  expect(screen.getByText(title)).toBeVisible();
  expect(screen.getByText(rest)).toBeVisible();
  pass(1000);
  rerender(<RoundToast done={done} />);
  pass(1599);
  expect(screen.getByText(title)).toBeVisible();
  pass(1);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  // The state keeps the number for the whole game that follows.
  rerender(<RoundToast done={done} />);
  pass(100);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
it('goes back to the map after a zone comparison', () => {
  const onClose = vi.fn();
  render(<ZoneEnd onClose={onClose} />);
  expect(screen.getByRole('heading', { name: '단지 10판 끝!' })).toBeVisible();
  pass(10000);
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '지도 보기' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
it('leads from sixty rounds to the result', () => {
  const onNext = vi.fn();
  render(<SixtyBurst onNext={onNext} />);
  expect(screen.getByRole('heading', { name: '60판 완료!' })).toBeVisible();
  expect(screen.getByText(/오늘 60판을 다 했어요/)).toHaveTextContent(
    '오늘 60판을 다 했어요.이제 내 급지 감각을 확인해 보세요!',
  );
  fireEvent.click(screen.getByRole('button', { name: '내 급지 감각 보기' }));
  expect(onNext).toHaveBeenCalledTimes(1);
});
