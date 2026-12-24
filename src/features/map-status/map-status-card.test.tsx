import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ShellSearchRow } from '../../components/app-shell/shell-search';
import { MapStatusCard } from './map-status-card';
import { mapStatusFixture as data } from './map-status-card.fixture';

afterEach(() => vi.useRealTimers());

it('shows the initial distribution in grade order, including zero', () => {
  render(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  expect(trigger).toHaveTextContent('초기 급지 5 / 6곳');
  fireEvent.click(trigger);
  const panel = screen.getByRole('region', { name: '초기 급지 상태' });
  expect(panel.id).toBe(trigger.getAttribute('aria-controls'));
  expect(
    within(panel)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['1급지0곳', '2급지2곳', '3급지1곳', '4급지1곳', '5급지1곳']);
  expect(panel).toHaveTextContent('초기 급지 없음1곳');
  // Figma 911:2601: only the bar, the grades and the missing row.
  expect(panel.textContent).toBe(
    '초기 급지 상태1급지0곳2급지2곳3급지1곳4급지1곳5급지1곳초기 급지 없음1곳',
  );
});

it('supports Enter, Space, Escape with focus restoration and one outside action', async () => {
  const user = userEvent.setup();
  const outside = vi.fn();
  render(
    <>
      <MapStatusCard
        basis="initial"
        data={data}
        phase="ready"
        onRetry={vi.fn()}
      />
      <button onClick={outside}>지도 동작</button>
    </>,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await user.tab();
  expect(screen.getByRole('region')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await user.keyboard(' ');
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await user.click(screen.getByRole('button', { name: '지도 동작' }));
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(outside).toHaveBeenCalledTimes(1);
});

it('keeps snapshots through refresh and gives a single sibling retry action', async () => {
  const onRetry = vi.fn();
  const { rerender } = render(
    <MapStatusCard basis="initial" phase="loading" onRetry={onRetry} />,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  // A fast load keeps the line empty; only a slow one says it is loading.
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('불러오는 중'),
  );
  expect(trigger).not.toHaveTextContent('0');
  rerender(<MapStatusCard basis="initial" phase="error" onRetry={onRetry} />);
  expect(screen.getByRole('status')).toHaveTextContent(
    '지도 상태를 불러오지 못했어요',
  );
  fireEvent.click(trigger);
  const retry = screen.getByRole('button', { name: '다시 불러오기' });
  expect(trigger).not.toContainElement(retry);
  fireEvent.click(retry);
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  rerender(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="refreshing"
      onRetry={onRetry}
    />,
  );
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('갱신 중'),
  );
  expect(trigger).toHaveTextContent('5 / 6곳');
  expect(screen.queryByRole('button', { name: '다시 불러오기' })).toBeNull();
  rerender(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="refresh-error"
      onRetry={onRetry}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    '마지막으로 불러온 정보 · 갱신 실패',
  );
  expect(screen.getByRole('region')).toHaveTextContent('초기 급지 없음1곳');
});

it('distinguishes a zero vote snapshot, first publication and absent schedule', () => {
  const first = {
    ...data,
    validVoteCount: 0,
    participantCount: 0,
    voteBasedZoneCount: 0,
    collectingZoneCount: 6,
    lastCompletedAt: null,
    nextScheduledAt: null,
  };
  const { rerender } = render(
    <MapStatusCard basis="vote" data={first} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('0명 참여 · 0표');
  expect(trigger).toHaveTextContent('민심 급지 0 / 6곳');
  expect(trigger).toHaveTextContent('예정된 업데이트 없음');
  fireEvent.click(trigger);
  const panel = screen.getByRole('region');
  expect(panel).toHaveTextContent('아직 집계 전이에요');
  expect(panel).toHaveTextContent('예정된 업데이트 없음');
  expect(panel).not.toHaveTextContent('1급지');
  rerender(
    <MapStatusCard
      basis="vote"
      data={{ ...data, nextScheduledAt: null }}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  expect(panel).toHaveTextContent('11월 27일 기준');
  expect(panel).toHaveTextContent('예정된 업데이트 없음');
});

it('marks an elapsed reservation without inventing a completion or new reservation', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-27T05:20:00Z'));
  const onRetry = vi.fn();
  const { rerender } = render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={onRetry} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 오후 3시');
  fireEvent.click(trigger);
  const panel = screen.getByRole('region');
  expect(panel).toHaveTextContent('11월 27일 기준');
  act(() => vi.advanceTimersByTime(41 * 60_000));
  expect(trigger).toHaveTextContent('예약 시각 경과');
  rerender(
    <MapStatusCard
      basis="vote"
      data={data}
      phase="refresh-error"
      onRetry={onRetry}
    />,
  );
  expect(panel).toHaveTextContent('다음 업데이트 오늘 오후 3시');
  expect(panel).toHaveTextContent('예약 시각 경과');
  expect(panel).toHaveTextContent('11월 27일 기준');
  expect(panel).not.toHaveTextContent('오후 6시');
  expect(onRetry).not.toHaveBeenCalled();
});

it('counts down to the reservation in minutes and hides the badge once it passes', () => {
  vi.useFakeTimers();
  // 14:20 KST; reservation 15:00 KST.
  vi.setSystemTime(new Date('2026-11-27T05:20:00Z'));
  render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 오후 3시');
  // Only the popover names today and carries the badge.
  expect(trigger).not.toHaveTextContent(/오늘|분 뒤/);
  fireEvent.click(trigger);
  const panel = screen.getByRole('region');
  expect(panel).toHaveTextContent('다음 업데이트 오늘 오후 3시40분 뒤');
  // Partial minutes round up so the badge never says 0분.
  act(() => vi.advanceTimersByTime(30_000));
  expect(panel).toHaveTextContent('40분 뒤');
  act(() => vi.advanceTimersByTime(30_000));
  expect(panel).toHaveTextContent('39분 뒤');
  act(() => vi.advanceTimersByTime(38 * 60_000 + 59_000));
  expect(panel).toHaveTextContent('1분 뒤');
  act(() => vi.advanceTimersByTime(1_000));
  expect(panel).not.toHaveTextContent(/분 뒤/);
  expect(trigger).toHaveTextContent('예약 시각 경과');
});

it('formats hours ahead and refreshes when the tab becomes visible', () => {
  vi.useFakeTimers();
  // 12:00 KST; reservation 15:00 KST.
  vi.setSystemTime(new Date('2026-11-27T03:00:00Z'));
  render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  fireEvent.click(trigger);
  const panel = screen.getByRole('region');
  expect(panel).toHaveTextContent('3시간 뒤');
  // A throttled background tab skips timers; visibility must re-read the clock.
  // 59분 59초 rounds up to 60분, which reads as 1시간.
  vi.setSystemTime(new Date('2026-11-27T05:00:01Z'));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(panel).toHaveTextContent('1시간 뒤');
  vi.setSystemTime(new Date('2026-11-27T05:15:00Z'));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(panel).toHaveTextContent('45분 뒤');
});

it('shows days for reservations a day or more away and no badge for initial', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-25T06:00:00Z'));
  const { rerender } = render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 11월 27일 오후 3시');
  fireEvent.click(trigger);
  expect(screen.getByRole('region')).toHaveTextContent('2일 뒤');
  rerender(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  expect(screen.getByRole('region')).not.toHaveTextContent(/뒤|업데이트/);
});

it('names the reservation day by the Korean calendar date around midnight KST', () => {
  vi.useFakeTimers();
  // 23:59 KST on 11/26; reservation 15:00 KST on 11/27.
  vi.setSystemTime(new Date('2026-11-26T14:59:00Z'));
  render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 내일 오후 3시');
  fireEvent.click(trigger);
  expect(screen.getByRole('region')).toHaveTextContent(
    '다음 업데이트 내일 오후 3시',
  );
  // Midnight KST (still 11/26 in UTC) turns 내일 into today without a refetch.
  act(() => vi.advanceTimersByTime(60_000));
  expect(trigger).toHaveTextContent(/다음 업데이트 오후 3시/);
  expect(trigger).not.toHaveTextContent('내일');
});

it('dates an elapsed reservation once KST midnight passes without a refetch', () => {
  vi.useFakeTimers();
  // 14:59 KST on 11/27; reservation 15:00 KST the same day.
  vi.setSystemTime(new Date('2026-11-27T05:59:00Z'));
  render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  act(() => vi.advanceTimersByTime(60_000));
  expect(trigger).toHaveTextContent('다음 업데이트 오후 3시');
  expect(trigger).toHaveTextContent('예약 시각 경과');
  // Just before midnight KST the reservation is still today's.
  act(() => vi.advanceTimersByTime(9 * 60 * 60_000 - 1_000));
  expect(trigger).not.toHaveTextContent('11월 27일');
  act(() => vi.advanceTimersByTime(1_000));
  expect(trigger).toHaveTextContent('다음 업데이트 11월 27일 오후 3시');
  expect(trigger).toHaveTextContent('예약 시각 경과');
});

it('keeps dating an elapsed reservation mounted after it passed, every midnight', () => {
  vi.useFakeTimers();
  // 20:00 KST on 11/27, already past the 15:00 KST reservation.
  vi.setSystemTime(new Date('2026-11-27T11:00:00Z'));
  render(
    <MapStatusCard basis="vote" data={data} phase="ready" onRetry={vi.fn()} />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 오후 3시');
  expect(trigger).toHaveTextContent('예약 시각 경과');
  act(() => vi.advanceTimersByTime(4 * 60 * 60_000));
  expect(trigger).toHaveTextContent('다음 업데이트 11월 27일 오후 3시');
  act(() => vi.advanceTimersByTime(24 * 60 * 60_000));
  expect(trigger).toHaveTextContent('다음 업데이트 11월 27일 오후 3시');
  expect(trigger).toHaveTextContent('예약 시각 경과');
  expect(vi.getTimerCount()).toBe(1);
});

it('writes minutes only off the hour and midnight as 오전 12시', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-27T05:20:00Z'));
  const { rerender } = render(
    <MapStatusCard
      basis="vote"
      data={{ ...data, nextScheduledAt: '2026-11-27T06:30:00Z' }}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  const trigger = screen.getByRole('button', { name: '민심 급지 지도 상태' });
  expect(trigger).toHaveTextContent('다음 업데이트 오후 3:30');
  // 00:00 KST on 11/28 is tomorrow even though it is 11/27 in UTC.
  rerender(
    <MapStatusCard
      basis="vote"
      data={{ ...data, nextScheduledAt: '2026-11-27T15:00:00Z' }}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  expect(trigger).toHaveTextContent('다음 업데이트 내일 오전 12시');
  expect(trigger.querySelector('time')).toHaveAttribute(
    'dateTime',
    '2026-11-27T15:00:00Z',
  );
});

it('keeps popover scrolling keys from reaching the map without canceling their default', () => {
  const onMapKeyDown = vi.fn();
  render(
    <div onKeyDown={onMapKeyDown}>
      <MapStatusCard
        basis="initial"
        data={data}
        phase="ready"
        onRetry={vi.fn()}
      />
    </div>,
  );
  fireEvent.click(screen.getByRole('button', { name: '초기 급지 지도 상태' }));
  const defaultAllowed = fireEvent.keyDown(screen.getByRole('region'), {
    key: 'ArrowDown',
  });
  expect(defaultAllowed).toBe(true);
  expect(onMapKeyDown).not.toHaveBeenCalled();
});

it('closes on Escape and returns focus after tabbing past the nonmodal popover', async () => {
  const user = userEvent.setup();
  render(
    <>
      <MapStatusCard
        basis="initial"
        data={data}
        phase="ready"
        onRetry={vi.fn()}
      />
      <button>다음 동작</button>
    </>,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  await user.tab();
  await user.keyboard('{Enter}');
  await user.tab();
  await user.tab();
  expect(screen.getByRole('button', { name: '다음 동작' })).toHaveFocus();

  await user.keyboard('{Escape}');

  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveFocus();
});

it('leaves Escape available to an outside input during IME composition', () => {
  render(
    <>
      <MapStatusCard
        basis="initial"
        data={data}
        phase="ready"
        onRetry={vi.fn()}
      />
      <input aria-label="지도 검색" />
    </>,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  fireEvent.click(trigger);
  const search = screen.getByRole('textbox', { name: '지도 검색' });
  search.focus();

  expect(fireEvent.keyDown(search, { key: 'Escape', isComposing: true })).toBe(
    true,
  );
  expect(fireEvent.keyDown(search, { key: 'Escape', keyCode: 229 })).toBe(true);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(search).toHaveFocus();
});

it('closes search on the first Escape and the card on the second', async () => {
  const user = userEvent.setup();

  function ControlledSearch() {
    const [editing, setEditing] = useState(true);
    const [resultsOpen, setResultsOpen] = useState(true);
    const searchRef = useRef<HTMLInputElement>(null);
    return (
      <ShellSearchRow
        search={{
          value: '',
          onValueChange: vi.fn(),
          resultsOpen,
          onResultsOpenChange: setResultsOpen,
          results: <p>검색 결과</p>,
        }}
        compact={false}
        editing={editing}
        onEditingChange={setEditing}
        onSelection={vi.fn()}
        level="gu"
        onLevelChange={vi.fn()}
        inputRef={searchRef}
      />
    );
  }

  render(
    <>
      <MapStatusCard
        basis="initial"
        data={data}
        phase="ready"
        onRetry={vi.fn()}
      />
      <ControlledSearch />
    </>,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  await user.tab();
  await user.keyboard('{Enter}');
  await user.tab();
  await user.tab();
  const search = screen.getByRole('searchbox', { name: '지역 검색' });
  expect(search).toHaveFocus();
  expect(screen.getByText('검색 결과')).toBeVisible();
  const panel = screen.getByRole('region', { name: '초기 급지 상태' });
  expect(panel).toBeVisible();

  await user.keyboard('{Escape}');

  expect(screen.queryByText('검색 결과')).not.toBeInTheDocument();
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: '초기 급지 상태' })).toBeVisible();
  expect(search).toHaveFocus();

  await user.keyboard('{Escape}');

  expect(screen.queryByText('검색 결과')).not.toBeInTheDocument();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(
    screen.queryByRole('region', { name: '초기 급지 상태' }),
  ).not.toBeInTheDocument();
  const currentPanel = document.getElementById(
    trigger.getAttribute('aria-controls') ?? panel.id,
  );
  if (currentPanel) expect(currentPanel).not.toBeVisible();
  expect(trigger).toHaveFocus();
});

it('shows the vote entry with its bubble as description', () => {
  const { rerender } = render(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
      onVote={vi.fn()}
    />,
  );
  expect(
    screen.getByRole('button', { name: '투표하러 가기(월드컵 열기)' }),
  ).toHaveAccessibleDescription(
    '민심 급지는 표로 정해져요. 한 표 보태 볼까요?',
  );
  rerender(
    <MapStatusCard
      basis="initial"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole('button', { name: '투표하러 가기(월드컵 열기)' }),
  ).not.toBeInTheDocument();
});

it('closes the open popover before opening the worldcup once', async () => {
  const user = userEvent.setup();
  const onVote = vi.fn();
  render(
    <MapStatusCard
      basis="vote"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
      onVote={onVote}
    />,
  );
  await user.click(screen.getByRole('button', { name: '민심 급지 지도 상태' }));
  expect(
    screen.getByRole('region', { name: '민심 급지 상태' }),
  ).toBeInTheDocument();
  const vote = screen.getByRole('button', {
    name: '투표하러 가기(월드컵 열기)',
  });
  await user.click(vote);
  expect(
    screen.queryByRole('region', { name: '민심 급지 상태' }),
  ).not.toBeInTheDocument();
  expect(onVote).toHaveBeenCalledTimes(1);
  expect(onVote).toHaveBeenCalledWith(vote);
});

it('collapses to the basis name as a chip', () => {
  const { rerender } = render(
    <MapStatusCard
      chip
      basis="initial"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  expect(trigger.textContent).toBe('초기 급지');
  rerender(
    <MapStatusCard
      chip
      basis="vote"
      data={data}
      phase="ready"
      onRetry={vi.fn()}
    />,
  );
  expect(trigger.textContent).toBe('민심 급지');
  // What the card shows inline stays available in the popover.
  fireEvent.click(trigger);
  const panel = screen.getByRole('region', { name: '민심 급지 상태' });
  expect(panel).toHaveTextContent('참여한 사람21명');
  expect(panel).toHaveTextContent('다음 업데이트');
});

it('reports a failed first load on the chip and retries from the popover', async () => {
  const onRetry = vi.fn();
  const { rerender } = render(
    <MapStatusCard chip basis="initial" phase="loading" onRetry={onRetry} />,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  expect(trigger.textContent).toBe('초기 급지');
  await waitFor(() => expect(trigger.textContent).toBe('불러오는 중'));
  rerender(
    <MapStatusCard chip basis="initial" phase="error" onRetry={onRetry} />,
  );
  expect(trigger.textContent).toBe('불러오지 못했어요');
  expect(screen.getByRole('status')).toHaveTextContent(
    '지도 상태를 불러오지 못했어요',
  );
  expect(screen.queryByRole('button', { name: '다시 불러오기' })).toBeNull();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveFocus();
});

it('keeps the basis name on the chip when a refresh fails', () => {
  render(
    <MapStatusCard
      chip
      basis="initial"
      data={data}
      phase="refresh-error"
      onRetry={vi.fn()}
    />,
  );
  const trigger = screen.getByRole('button', { name: '초기 급지 지도 상태' });
  expect(trigger.textContent).toBe('초기 급지');
  fireEvent.click(trigger);
  expect(screen.getByRole('region')).toHaveTextContent(
    '마지막으로 불러온 정보 · 갱신 실패',
  );
});
