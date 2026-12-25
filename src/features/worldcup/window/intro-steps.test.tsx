import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { IntroSteps } from './intro-steps';

afterEach(cleanup);

it('explains in three steps and starts only from the last one', () => {
  const onDone = vi.fn();
  render(<IntroSteps onDone={onDone} />);
  const steps = [
    [
      '내가 살고 싶은 곳,급지 순서와 같을까요?',
      '두 단지씩 비교하고, 여러분의 선택으로 민심급지도를 함께 만들어요.',
      '다음',
    ],
    [
      '두 단지 중더 살고 싶은 곳을 골라 주세요',
      '고를 때마다 새로운 두 단지가 나와요.',
      '다음',
    ],
    [
      '60판을 채우면,오늘의 급지 성향을 알려 드릴게요',
      '고른 표는 민심 급지에 반영돼요.',
      '10판 시작하기',
    ],
  ];
  steps.forEach(([title, body, action], index) => {
    expect(screen.getByRole('heading').textContent).toBe(title);
    expect(screen.getByText(body!)).toBeVisible();
    expect(
      screen.getByRole('img', { name: `${index + 1} / 3 단계` }),
    ).toBeVisible();
    expect(onDone).not.toHaveBeenCalled();
    const button = screen.getByRole('button', { name: action });
    // The same button carries the focus through the steps.
    expect(button).toHaveFocus();
    fireEvent.click(button);
  });
  expect(onDone).toHaveBeenCalledTimes(1);
});
