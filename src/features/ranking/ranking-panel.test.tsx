import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RankingPanel, type RankingPanelProps } from './ranking-panel';

const query = { region: 'ALL', tab: 'GRADE_1', sort: 'RISEN' } as const;
const zone = {
  zoneId: 'zone-a',
  name: '공식 권역 이름',
  cityName: '강남구',
  regionName: '서울',
  rank: 12,
  tier: 1.2,
  previousTier: 1.5,
  tierDelta: 0.3,
  movement: 'UP',
  validVoteCount: 49,
  participantCount: 9,
  crossZoneVoteCount: 19,
} as const;
const result = {
  ...query,
  gradeCounts: [{ grade: 1, count: 2 }],
  collectingCount: 1,
  lastCompletedAt: '2026-11-27T03:00:00Z',
  previousCompletedAt: null,
  zones: [zone, { ...zone, zoneId: 'zone-b', name: '두 번째 권역', rank: 1 }],
} as const;
function props() {
  return {
    query,
    result,
    status: 'ready',
    onQueryChange: vi.fn(),
    onSelectZone: vi.fn(),
    onRetry: vi.fn(),
  } satisfies RankingPanelProps;
}

describe('RankingPanel', () => {
  it('preserves response order, displayed rank and name, and selects by ID via keyboard', async () => {
    const input = props();
    const user = userEvent.setup();
    render(<RankingPanel {...input} />);
    const rows = within(screen.getByRole('list')).getAllByRole('button');
    expect(rows[0]).toHaveTextContent(
      /^12.*공식 권역 이름.*강남구.*▲ 0\.3.*1\.2$/,
    );
    expect(rows[1]).toHaveTextContent('두 번째 권역');
    rows[0]?.focus();
    await user.keyboard('{Enter}');
    expect(input.onSelectZone).toHaveBeenCalledWith('zone-a');
    expect(screen.getByText(/최근 반영/)).toHaveTextContent(
      '최근 반영 11월 27일 오후 12시',
    );
  });

  it.each([
    ['2026-12-06T06:00:00Z', '최근 반영 12월 6일 오후 3시'],
    ['2026-12-05T15:00:00Z', '최근 반영 12월 6일 오전 12시'],
    ['2026-12-06T00:05:00Z', '최근 반영 12월 6일 오전 9시 5분'],
  ])('writes the last update %s in Korean time', (lastCompletedAt, text) => {
    render(
      <RankingPanel {...props()} result={{ ...result, lastCompletedAt }} />,
    );
    expect(screen.getByText(/최근 반영/)).toHaveTextContent(text);
  });

  it('shows truncated tiers and the change between the shown values', () => {
    render(
      <RankingPanel
        {...props()}
        result={{
          ...result,
          zones: [{ ...zone, tier: 1.97, previousTier: 2.15, tierDelta: 0.18 }],
        }}
      />,
    );
    const row = within(screen.getByRole('list')).getByRole('button');
    // 디자인 1-2: 1.97 → 1.9, 2.15 → 2.1. 변화는 보이는 두 값의 차이 0.2.
    expect(row).toHaveTextContent(/▲ 0\.2.*1\.9$/);
    expect(screen.getByLabelText('급지 1.9')).toHaveAttribute(
      'data-grade',
      '1',
    );
    expect(row.querySelector('[title]')).toHaveAttribute(
      'title',
      '이전 급지 2.1',
    );
  });

  it.each([
    ['UP', 2.98, 2.91],
    ['DOWN', 2.91, 2.98],
  ] as const)(
    'shows %s with no visible tier change as unchanged',
    (movement, tier, previousTier) => {
      render(
        <RankingPanel
          {...props()}
          result={{
            ...result,
            zones: [{ ...zone, movement, tier, previousTier, tierDelta: 0.07 }],
          }}
        />,
      );
      const row = within(screen.getByRole('list')).getByRole('button');
      // 2.98·2.91 모두 2.9로 보이므로 '▲ 0.0'이 아니라 대시·변동 없음.
      expect(row).not.toHaveTextContent(/[▲▼]/);
      expect(row).not.toHaveTextContent('0.0');
      expect(within(row).getByText('–')).toBeInTheDocument();
      expect(within(row).getByText('변동 없음')).toHaveClass('sr-only');
    },
  );

  it('emits the complete controlled query and resets collecting sort', async () => {
    const input = props();
    const user = userEvent.setup();
    render(<RankingPanel {...input} />);
    await user.selectOptions(screen.getByLabelText('지역'), 'SEOUL');
    expect(input.onQueryChange).toHaveBeenLastCalledWith({
      ...query,
      region: 'SEOUL',
    });
    await user.click(screen.getByRole('button', { name: '많이 내린 곳' }));
    expect(input.onQueryChange).toHaveBeenLastCalledWith({
      ...query,
      sort: 'FALLEN',
    });
    expect(screen.getByRole('button', { name: /^2급지/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /^모으는 중/ }));
    expect(input.onQueryChange).toHaveBeenLastCalledWith({
      ...query,
      tab: 'COLLECTING',
      sort: 'CURRENT',
    });
    expect(screen.getByRole('button', { name: /^1급지/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows all collecting thresholds and handles missing grades and publications', () => {
    const input = props();
    render(
      <RankingPanel
        {...input}
        query={{ ...query, tab: 'COLLECTING', sort: 'CURRENT' }}
        result={{
          ...result,
          tab: 'COLLECTING',
          sort: 'CURRENT',
          lastCompletedAt: null,
          zones: [
            {
              ...zone,
              tier: null,
              rank: null,
              previousTier: null,
              tierDelta: null,
              movement: 'NONE',
            },
          ],
        }}
      />,
    );
    expect(screen.queryByRole('button', { name: '많이 오른 곳' })).toBeNull();
    expect(screen.queryByRole('button', { name: '많이 내린 곳' })).toBeNull();
    // Least-filled condition only: participants 9/10 (90%) < 19/20 < 49/50.
    // The row button's name carries the condition and its value together.
    const row = screen.getByRole('button', { name: /참여 9 \/ 10명/ });
    expect(row.querySelector('.ui-vote-progress-count')).toHaveTextContent(
      /^참여 9 \/ 10명$/,
    );
    expect(row.querySelector('.ui-vote-progress-track [style]')).toHaveStyle({
      width: '90%',
    });
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(row).not.toHaveTextContent(/50표|20표/);
    expect(screen.queryByLabelText('순위 미정')).toBeNull();
    expect(screen.getByLabelText('민심 급지 모으는 중')).toBeVisible();
    expect(screen.getByText(/아직 발표된 랭킹이 없어요/)).toBeVisible();
  });

  it.each([
    { ...query, tab: 'COLLECTING', sort: 'CURRENT' },
    { ...query, sort: 'FALLEN' },
  ] as const)(
    'withholds stale rows while $tab $sort awaits a matching result',
    async (nextQuery) => {
      const input = props();
      const { rerender } = render(<RankingPanel {...input} />);
      expect(
        screen.getByRole('button', { name: /공식 권역 이름/ }),
      ).toBeVisible();

      rerender(<RankingPanel {...input} query={nextQuery} />);
      expect(
        screen.queryByRole('button', { name: /공식 권역 이름/ }),
      ).toBeNull();
      expect(screen.queryByRole('status')).toBeNull();
      expect(await screen.findByRole('status')).toHaveTextContent(
        '불러오는 중',
      );
      expect(
        within(screen.getByRole('button', { name: /^1급지/ })).getByText('2'),
      ).toBeVisible();

      rerender(
        <RankingPanel
          {...input}
          query={nextQuery}
          result={{
            ...result,
            ...nextQuery,
            zones: [{ ...zone, name: '새 조건의 권역' }],
          }}
        />,
      );
      expect(
        screen.getByRole('button', { name: /새 조건의 권역/ }),
      ).toBeVisible();
    },
  );

  describe('a zone with a starting tier and rank', () => {
    const zones = [{ ...zone, tier: 3.6, rank: 100 }];
    const collecting = {
      ...result,
      tab: 'COLLECTING',
      sort: 'CURRENT',
      zones,
    } as const;

    it('shows neither of them while its votes are collected', () => {
      render(
        <RankingPanel
          {...props()}
          query={{ ...query, tab: 'COLLECTING', sort: 'CURRENT' }}
          result={collecting}
        />,
      );
      const row = within(screen.getByRole('list')).getByRole('button');
      expect(row).toHaveTextContent(/^공식 권역 이름.*—$/);
      expect(row).not.toHaveTextContent(/100|3\.6/);
      const chip = within(row).getByLabelText('민심 급지 모으는 중');
      expect(chip).toHaveTextContent(/^—$/);
      expect(chip).not.toHaveAttribute('data-grade');
      expect(within(row).queryByLabelText('순위 미정')).toBeNull();
    });

    it('shows both in the list of a grade', () => {
      render(
        <RankingPanel
          {...props()}
          query={{ ...query, tab: 'GRADE_3' }}
          result={{ ...result, tab: 'GRADE_3', zones }}
        />,
      );
      const row = within(screen.getByRole('list')).getByRole('button');
      expect(row).toHaveTextContent(/^100.*3\.6$/);
    });

    it('shows neither in the dimmed rows while a grade loads', () => {
      const input = { ...props(), result: collecting };
      const { container } = render(
        <RankingPanel {...input} query={{ ...query, tab: 'GRADE_1' }} />,
      );
      const list = container.querySelector('.ranking-zones');
      expect(list).toHaveAttribute('data-stale', 'true');
      expect(list).toHaveTextContent(/—$/);
      expect(list).not.toHaveTextContent(/100|3\.6/);
    });
  });

  describe('collecting note', () => {
    const note = '표와 참여한 사람이 더 모이면 급지가 나와요.';
    const collectingQuery = {
      ...query,
      tab: 'COLLECTING',
      sort: 'CURRENT',
    } as const;
    const collectingResult = { ...result, ...collectingQuery };

    it('sits above the list of the collecting tab', () => {
      render(
        <RankingPanel
          {...props()}
          query={collectingQuery}
          result={collectingResult}
        />,
      );
      expect(screen.getByText(note).nextElementSibling).toBe(
        screen.getByRole('list'),
      );
    });

    it('is absent from the grade tabs', () => {
      render(<RankingPanel {...props()} />);
      expect(screen.queryByText(note)).toBeNull();
    });

    it.each([
      ['an empty list', { result: { ...collectingResult, zones: [] } }],
      ['the first load', { result: undefined, status: 'loading' }],
      ['a load from another tab', { result, status: 'loading' }],
      ['an error', { result: collectingResult, status: 'error' }],
    ] as const)('gives way to the state of %s', (_, state) => {
      render(<RankingPanel {...props()} query={collectingQuery} {...state} />);
      expect(screen.queryByText(note)).toBeNull();
    });
  });

  it('shows loading, empty results and a retryable error', async () => {
    const input = props();
    const { rerender } = render(<RankingPanel {...input} status="loading" />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(await screen.findByRole('status')).toHaveTextContent('불러오는 중');
    expect(screen.queryByText(zone.name)).toBeNull();
    rerender(<RankingPanel {...input} result={{ ...result, zones: [] }} />);
    expect(screen.getByRole('status')).toHaveTextContent('권역이 없어요');
    rerender(<RankingPanel {...input} status="error" />);
    expect(screen.getByRole('alert')).toHaveTextContent('불러오지 못했어요');
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(input.onRetry).toHaveBeenCalledOnce();
  });

  it('keeps the previous rows dimmed and out of reach while another tab loads', () => {
    const input = props();
    const { container, rerender } = render(<RankingPanel {...input} />);
    const before = container.querySelector('.ranking-zones');
    rerender(<RankingPanel {...input} query={{ ...query, tab: 'GRADE_2' }} />);
    const list = container.querySelector('.ranking-zones');
    // Same element, now stale: no empty gap between the two lists.
    expect(list).toBe(before);
    expect(list).toHaveAttribute('data-stale', 'true');
    expect(list).toHaveAttribute('aria-hidden', 'true');
    expect(list).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: /공식 권역 이름/ })).toBeNull();
  });

  it.each([
    ['sort', { ...query, sort: 'CURRENT' }],
    ['region', { ...query, region: 'SEOUL' }],
  ] as const)('keeps the scroll position when the %s changes', (kind, next) => {
    const input = props();
    const { container, rerender } = render(<RankingPanel {...input} />);
    const scroll = container.querySelector<HTMLElement>('.ranking-scroll')!;
    scroll.scrollTop = 40;
    if (kind === 'sort')
      fireEvent.click(screen.getByRole('button', { name: '민심 급지 순' }));
    else
      fireEvent.change(screen.getByLabelText('지역'), {
        target: { value: 'SEOUL' },
      });
    expect(input.onQueryChange).toHaveBeenCalledWith(next);
    rerender(<RankingPanel {...input} query={next} />);
    expect(scroll.scrollTop).toBe(40);
    // A shorter (or still loading) list must stay tall enough for the position.
    expect(container.querySelector('.ranking-scroll-keep')).toHaveStyle({
      height: 'calc(100% + 40px)',
    });
  });

  it('starts another grade tab from the top', () => {
    const input = props();
    const { container, rerender } = render(<RankingPanel {...input} />);
    const scroll = container.querySelector<HTMLElement>('.ranking-scroll')!;
    scroll.scrollTop = 40;
    fireEvent.click(screen.getByRole('button', { name: '민심 급지 순' }));
    fireEvent.click(screen.getByRole('button', { name: /모으는 중/ }));
    rerender(
      <RankingPanel {...input} query={{ ...query, tab: 'COLLECTING' }} />,
    );
    expect(scroll.scrollTop).toBe(0);
    expect(container.querySelector('.ranking-scroll-keep')).toBeNull();
  });

  it('keeps tab and publication line height during the first load', () => {
    const { container } = render(
      <RankingPanel {...props()} result={undefined} status="loading" />,
    );
    const counts = container.querySelectorAll('.ranking-count');
    expect(counts.length).toBeGreaterThan(0);
    for (const count of counts) {
      expect(count).toHaveTextContent('–');
      expect(count).toHaveAttribute('data-pending', 'true');
    }
    expect(screen.queryByText('업데이트를 꼭 확인해 보세요!')).toBeNull();
  });

  it('shows the dash in every tab when the ranking fails to load', () => {
    const { container } = render(
      <RankingPanel {...props()} result={undefined} status="error" />,
    );
    const counts = container.querySelectorAll('.ranking-count');
    expect(counts.length).toBeGreaterThan(0);
    for (const count of counts) {
      expect(count).toHaveTextContent('–');
      expect(count).toHaveAttribute('data-pending', 'false');
    }
  });
});
