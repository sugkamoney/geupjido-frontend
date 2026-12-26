import { useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';

function Harness() {
  const [detail, setDetail] = useState(false);
  const [query, setQuery] = useState('');
  return (
    <AppShell
      map={() => (
        <button onClick={() => setDetail(true)}>검토 상세 열기</button>
      )}
      timeline={<button>검토 타임라인 항목</button>}
      detail={
        detail
          ? {
              id: 'fixture',
              title: '검토 권역',
              location: '검토 위치',
              summary: <p>데이터 연결 전</p>,
              content: <button>검토 단지 항목</button>,
            }
          : undefined
      }
      onDetailClose={() => setDetail(false)}
      search={{ value: query, onValueChange: setQuery }}
    />
  );
}

describe('app shell boundaries', () => {
  it('collapses and restores the last panel without focusing hidden content', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(
      screen.queryByRole('button', { name: '검토 타임라인 항목' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '월드컵' }));
    expect(
      screen.getByRole('button', { name: '검토 타임라인 항목' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: '패널 접기' }));
    expect(
      screen.queryByRole('button', { name: '검토 타임라인 항목' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '패널 펼치기' }));
    expect(
      screen.getByRole('button', { name: '검토 타임라인 항목' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '패널 접기' })).toHaveFocus();
  });

  it('closes a selected detail when choosing gu and restores focus on explicit close', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: '검토 상세 열기' });
    await user.click(trigger);
    const detail = screen.getByRole('region', { name: '검토 권역' });
    expect(
      within(detail).getByRole('button', { name: '권역 상세 닫기' }),
    ).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '구' }));
    expect(
      screen.queryByRole('region', { name: '검토 권역' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '구' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(trigger);
    expect(screen.getByRole('button', { name: '권역' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: '권역 상세 닫기' }));
    expect(trigger).toHaveFocus();
  });

  it('puts the desktop level toggle above zoom and the compact one under search', () => {
    const view = render(<Harness />);
    const controls = screen.getByLabelText('지도 조작');
    const toggle = within(controls).getByRole('group', {
      name: '지도 표시 단위',
    });
    expect(toggle.nextElementSibling).toHaveClass('shell-zoom-controls');
    expect(
      within(toggle)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['구', '권역']);
    expect(
      screen.getByRole('searchbox').closest('.shell-search-row'),
    ).not.toContainElement(toggle);
    view.unmount();

    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      render(<Harness />);
      const compactToggle = screen.getByRole('group', {
        name: '지도 표시 단위',
      });
      expect(
        screen.getByRole('searchbox').closest('.shell-search-row'),
      ).toContainElement(compactToggle);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('uses the keyboard trigger after an earlier pointer interaction', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: '월드컵' }));
    const trigger = screen.getByRole('button', { name: '검토 상세 열기' });
    trigger.focus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: '권역 상세 닫기' }));
    expect(trigger).toHaveFocus();
  });

  it('keeps the search text across panel changes and clears with input focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(
      screen.getByRole('searchbox', { name: '지역 검색' }),
      '검토 검색어',
    );
    expect(screen.getByRole('searchbox')).toHaveAttribute(
      'placeholder',
      '권역, 구, 단지 검색',
    );
    await user.click(screen.getByRole('button', { name: '월드컵' }));
    expect(screen.getByRole('searchbox')).toHaveValue('검토 검색어');
    await user.click(screen.getByRole('button', { name: '검색어 지우기' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('introduces the worldcup in the timeline panel', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: '월드컵' }));
    const panel = screen.getByRole('region', { name: '월드컵 타임라인 패널' });
    expect(
      within(panel).getByRole('heading', { name: '아파트 고르기' }),
    ).toBeVisible();
    expect(panel).toHaveTextContent(
      '더 살고 싶은 곳을 골라 보세요.내 선택이 모여 민심급지도가 만들어집니다!',
    );
  });

  it('does not invent map actions or expose undecided menus on the home shell', async () => {
    render(<Harness />);
    expect(screen.getByRole('button', { name: '지도 확대' })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /랭킹/ }),
    ).not.toBeInTheDocument();
    const command = vi.fn();
    const user = userEvent.setup();
    const view = render(
      <AppShell
        map={() => null}
        search={{ value: '', onValueChange: vi.fn() }}
        onMapCommand={command}
        review
      />,
    );
    await user.click(
      within(view.container).getByRole('button', { name: '지도 전체 보기' }),
    );
    expect(command).toHaveBeenCalledWith('fit');
    expect(
      within(view.container).getByRole('button', { name: /랭킹/ }),
    ).toBeDisabled();
    expect(
      within(view.container).getByRole('button', {
        name: '리포트 · 노출 미정',
      }),
    ).toBeDisabled();
  });
});

describe('ranking shell', () => {
  it('keeps ranking beside detail and aborts each session on navigation or unmount', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const view = render(<RankingHarness signals={signals} />);
    const ranking = screen.getByRole('button', { name: '랭킹' });
    await user.click(ranking);
    await user.click(screen.getByRole('button', { name: '권역 선택' }));
    expect(screen.getByRole('region', { name: '랭킹' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: '권역 상세 닫기' }),
    ).toHaveFocus();
    const first = signals[0];
    expect(first?.aborted).toBe(false);
    await user.click(screen.getByRole('button', { name: '월드컵' }));
    expect(first?.aborted).toBe(true);
    expect(screen.getByText('검토 타임라인')).toBeVisible();
    await user.click(ranking);
    const second = signals.at(-1);
    expect(second).not.toBe(first);
    await user.click(screen.getByRole('button', { name: '지도' }));
    expect(second?.aborted).toBe(true);
    await user.click(ranking);
    const third = signals.at(-1);
    view.unmount();
    expect(third?.aborted).toBe(true);
  });

  it('blocks the background on mobile and restores focus after close or selection', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      render(<RankingHarness signals={signals} />);
      const ranking = screen.getByRole('button', { name: '랭킹' });
      const map = screen.getByText('검토 지도');
      const search = screen.getByRole('searchbox');
      await user.click(ranking);
      const dialog = screen.getByRole('dialog', { name: '랭킹' });
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(map.closest('[inert]')).not.toBeNull();
      expect(search.closest('[inert]')).not.toBeNull();
      expect(ranking.closest('[inert]')).not.toBeNull();
      expect(
        within(dialog).getByRole('button', { name: '랭킹 닫기' }),
      ).toHaveFocus();
      await user.keyboard('{Shift>}{Tab}{/Shift}');
      expect(
        within(dialog).getByRole('button', { name: '권역 선택' }),
      ).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(signals[0]?.aborted).toBe(true);
      expect(ranking).toHaveFocus();
      await user.click(ranking);
      await user.click(screen.getByRole('button', { name: '권역 선택' }));
      expect(
        screen.queryByRole('dialog', { name: '랭킹' }),
      ).not.toBeInTheDocument();
      expect(signals.at(-1)?.aborted).toBe(true);
      expect(
        screen.getByRole('button', { name: '권역 상세 닫기' }),
      ).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('moves focus into the desktop ranking opened from the keyboard and closes with Escape', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    render(<RankingHarness signals={signals} />);
    const ranking = screen.getByRole('button', { name: '랭킹' });
    ranking.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('region', { name: '랭킹' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('region', { name: '랭킹' }),
    ).not.toBeInTheDocument();
    expect(signals[0]?.aborted).toBe(true);
    expect(ranking).toHaveFocus();
  });

  it('restores mobile modal focus when a focused retry button disappears', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    function RetryContent() {
      const [loading, setLoading] = useState(false);
      return loading ? (
        <p role="status">조회 중</p>
      ) : (
        <button onClick={() => setLoading(true)}>다시 시도</button>
      );
    }
    try {
      render(
        <AppShell
          map={() => null}
          ranking={() => <RetryContent />}
          search={{ value: '', onValueChange: vi.fn() }}
        />,
      );
      const ranking = screen.getByRole('button', { name: '랭킹' });
      await user.click(ranking);
      const dialog = screen.getByRole('dialog', { name: '랭킹' });
      await user.tab();
      expect(
        within(dialog).getByRole('button', { name: '다시 시도' }),
      ).toHaveFocus();
      await user.keyboard('{Enter}');
      expect(within(dialog).getByRole('status')).toHaveTextContent('조회 중');
      expect(
        within(dialog).getByRole('button', { name: '랭킹 닫기' }),
      ).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(dialog).not.toBeInTheDocument();
      expect(ranking).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('invalidates a pending selection on breakpoint change and ignores its late callback', async () => {
    const user = userEvent.setup();
    const sessions: { signal: AbortSignal; onZoneSelected: () => void }[] = [];
    let change: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: (_type: string, callback: () => void) => {
        change = callback;
      },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', () => media);
    try {
      render(
        <AppShell
          map={() => null}
          ranking={(session) => {
            sessions.push(session);
            return <button>선택 다시 시도</button>;
          }}
          search={{ value: '', onValueChange: vi.fn() }}
        />,
      );
      const ranking = screen.getByRole('button', { name: '랭킹' });
      await user.click(ranking);
      await user.click(screen.getByRole('button', { name: '선택 다시 시도' }));
      const previous = sessions.at(-1);
      expect(previous?.signal.aborted).toBe(false);
      act(() => {
        media.matches = true;
        change?.();
      });
      expect(previous?.signal.aborted).toBe(true);
      expect(screen.queryByRole('region', { name: '랭킹' })).toBeNull();
      expect(ranking).toHaveFocus();
      await user.click(ranking);
      act(() => previous?.onZoneSelected());
      expect(screen.getByRole('dialog', { name: '랭킹' })).toBeVisible();
      expect(sessions.at(-1)?.signal.aborted).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('report shell', () => {
  it('switches between report, ranking and timeline and aborts every session', async () => {
    const user = userEvent.setup();
    const signals: Record<'ranking' | 'report', AbortSignal[]> = {
      ranking: [],
      report: [],
    };
    render(<ReportHarness signals={signals} />);
    const report = screen.getByRole('button', { name: '리포트' });
    const ranking = screen.getByRole('button', { name: '랭킹' });
    await user.click(report);
    expect(screen.getByRole('region', { name: '리포트 패널' })).toHaveFocus();
    expect(report).toHaveAttribute('aria-pressed', 'true');
    expect(ranking).toHaveAttribute('aria-pressed', 'false');
    const firstReport = signals.report[0];
    expect(firstReport?.aborted).toBe(false);

    await user.click(ranking);
    expect(firstReport?.aborted).toBe(true);
    expect(screen.queryByRole('region', { name: '리포트 패널' })).toBeNull();
    expect(screen.getByRole('region', { name: '랭킹' })).toHaveFocus();
    expect(report).toHaveAttribute('aria-pressed', 'false');

    await user.click(report);
    expect(signals.ranking[0]?.aborted).toBe(true);
    const secondReport = signals.report.at(-1);
    expect(secondReport).not.toBe(firstReport);
    await user.click(screen.getByRole('button', { name: '월드컵' }));
    expect(secondReport?.aborted).toBe(true);
    expect(screen.getByText('검토 타임라인')).toBeVisible();
    expect(report).toHaveAttribute('aria-pressed', 'false');

    await user.click(report);
    const handle = screen.getByRole('button', { name: '패널 접기' });
    expect(handle).toHaveAttribute('aria-controls', 'shell-report');
    await user.click(handle);
    expect(signals.report.at(-1)?.aborted).toBe(true);
    expect(report).toHaveFocus();
    const reopen = screen.getByRole('button', { name: '패널 펼치기' });
    expect(reopen).toHaveAttribute('aria-controls', 'shell-report');
    await user.click(reopen);
    expect(screen.getByRole('region', { name: '리포트 패널' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '지도' }));
    expect(signals.report.at(-1)?.aborted).toBe(true);
    expect(screen.queryByRole('region', { name: '리포트 패널' })).toBeNull();
  });

  it('closes with Escape to the menu and keeps the report beside a selected zone', async () => {
    const user = userEvent.setup();
    const signals = {
      ranking: [] as AbortSignal[],
      report: [] as AbortSignal[],
    };
    const view = render(<ReportHarness signals={signals} />);
    const report = screen.getByRole('button', { name: '리포트' });
    report.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: '리포트 패널' })).toBeNull();
    expect(report).toHaveFocus();

    await user.click(report);
    await user.click(screen.getByRole('button', { name: '리포트 권역 선택' }));
    expect(screen.getByRole('region', { name: '리포트 패널' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: '권역 상세 닫기' }),
    ).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '권역 상세 닫기' }));
    expect(report).toHaveFocus();
    view.unmount();
    expect(signals.report.at(-1)?.aborted).toBe(true);
  });

  it('keeps the report menu out of the compact shell and closes it at the breakpoint', async () => {
    const user = userEvent.setup();
    let change: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: (_type: string, callback: () => void) => {
        change = callback;
      },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', () => media);
    const signals = {
      ranking: [] as AbortSignal[],
      report: [] as AbortSignal[],
    };
    try {
      render(<ReportHarness signals={signals} />);
      await user.click(screen.getByRole('button', { name: '리포트' }));
      await user.click(
        screen.getByRole('button', { name: '리포트 권역 선택' }),
      );
      await user.click(screen.getByRole('button', { name: '권역 상세 닫기' }));
      await user.click(screen.getByRole('button', { name: '리포트' }));
      screen.getByRole('button', { name: '리포트 권역 선택' }).focus();
      act(() => {
        media.matches = true;
        change?.();
      });
      expect(signals.report.at(-1)?.aborted).toBe(true);
      expect(screen.queryByRole('region', { name: '리포트 패널' })).toBeNull();
      expect(screen.queryByRole('button', { name: /리포트/ })).toBeNull();
      expect(screen.getByRole('button', { name: '지도' })).toHaveFocus();
      expect(screen.getByRole('button', { name: '랭킹' })).toBeEnabled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['open', true],
    ['closed', false],
  ])(
    'moves focus off the report menu itself at the breakpoint while %s',
    async (_state, open) => {
      const user = userEvent.setup();
      let change: (() => void) | undefined;
      const media = {
        matches: false,
        addEventListener: (_type: string, callback: () => void) => {
          change = callback;
        },
        removeEventListener: vi.fn(),
      };
      vi.stubGlobal('matchMedia', () => media);
      const signals = {
        ranking: [] as AbortSignal[],
        report: [] as AbortSignal[],
      };
      try {
        render(<ReportHarness signals={signals} />);
        const report = screen.getByRole('button', { name: '리포트' });
        await user.click(report);
        if (!open) await user.keyboard('{Escape}');
        report.focus();
        expect(report).toHaveFocus();
        act(() => {
          media.matches = true;
          change?.();
        });
        expect(screen.queryByRole('button', { name: /리포트/ })).toBeNull();
        expect(screen.getByRole('button', { name: '지도' })).toHaveFocus();
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

describe('record shell', () => {
  const menu = () => screen.getByRole('button', { name: '내 기록' });
  const panel = () => screen.queryByRole('region', { name: '내 기록 패널' });

  it('adds the record menu under the report and drops the avatar', async () => {
    const view = render(<RecordHarness />);
    expect(
      within(screen.getByRole('navigation', { name: '주 메뉴' }))
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['지도', '월드컵', '랭킹', '리포트', '내 기록']);
    expect(screen.queryByLabelText('익명 사용자')).toBeNull();
    view.rerender(<RecordHarness wide={false} />);
    expect(screen.queryByRole('button', { name: '내 기록' })).toBeNull();
    expect(screen.getByLabelText('익명 사용자')).toBeVisible();
  });

  it('returns focus to its menu after the close button and Escape', async () => {
    const user = userEvent.setup();
    render(<RecordHarness />);
    await user.click(menu());
    expect(menu()).toHaveAttribute('aria-pressed', 'true');
    expect(panel()).toHaveFocus();
    await user.click(screen.getByRole('button', { name: '내 기록 닫기' }));
    expect(panel()).toBeNull();
    expect(menu()).toHaveFocus();
    await user.click(menu());
    await user.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(menu()).toHaveFocus();
  });

  it('switches with the other panels and comes back with the handle', async () => {
    const user = userEvent.setup();
    render(<RecordHarness />);
    await user.click(screen.getByRole('button', { name: '리포트' }));
    await user.click(menu());
    expect(screen.queryByText('검토 리포트')).toBeNull();
    expect(panel()).toBeVisible();
    const handle = screen.getByRole('button', { name: '패널 접기' });
    expect(handle).toHaveAttribute('aria-controls', 'shell-record');
    await user.click(handle);
    expect(panel()).toBeNull();
    expect(menu()).toHaveFocus();
    const reopen = screen.getByRole('button', { name: '패널 펼치기' });
    expect(reopen).toHaveAttribute('aria-controls', 'shell-record');
    await user.click(reopen);
    expect(panel()).toBeVisible();
    await user.click(screen.getByRole('button', { name: '랭킹' }));
    expect(panel()).toBeNull();
    expect(screen.getByText('검토 랭킹')).toBeVisible();
  });

  it.each([
    ['inside the panel', '내 기록 닫기', true],
    ['on its menu', '내 기록', true],
    ['on its menu with the panel closed', '내 기록', false],
  ])(
    'moves focus from %s to the map when the menu goes away',
    async (_name, target, open) => {
      const user = userEvent.setup();
      const view = render(<RecordHarness />);
      await user.click(menu());
      if (!open) await user.keyboard('{Escape}');
      screen.getByRole('button', { name: target }).focus();
      view.rerender(<RecordHarness wide={false} />);
      expect(panel()).toBeNull();
      expect(screen.getByRole('button', { name: '지도' })).toHaveFocus();
      expect(
        screen.getByRole('button', { name: '패널 펼치기' }),
      ).toHaveAttribute('aria-controls', 'shell-timeline');
      // Growing back shows the menu, not the panel that closed.
      view.rerender(<RecordHarness />);
      expect(panel()).toBeNull();
      expect(menu()).toHaveAttribute('aria-pressed', 'false');
    },
  );

  it('leaves focus elsewhere alone when the menu goes away', async () => {
    const user = userEvent.setup();
    const view = render(<RecordHarness />);
    await user.click(menu());
    screen.getByRole('searchbox').focus();
    view.rerender(<RecordHarness wide={false} />);
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it.each(['내 기록 닫기', '패널 접기'])(
    'moves focus from %s to the map in the compact shell',
    async (target) => {
      const user = userEvent.setup();
      let change: (() => void) | undefined;
      const media = {
        matches: false,
        addEventListener: (_type: string, callback: () => void) => {
          change = callback;
        },
        removeEventListener: vi.fn(),
      };
      vi.stubGlobal('matchMedia', () => media);
      try {
        render(<RecordHarness />);
        await user.click(menu());
        screen.getByRole('button', { name: target }).focus();
        act(() => {
          media.matches = true;
          change?.();
        });
        expect(panel()).toBeNull();
        expect(screen.queryByRole('button', { name: '내 기록' })).toBeNull();
        expect(screen.getByRole('button', { name: '지도' })).toHaveFocus();
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

/** `wide`: the host passes the record only where its window fits. */
function RecordHarness({ wide = true }: { wide?: boolean }) {
  return (
    <AppShell
      map={() => null}
      ranking={() => <p>검토 랭킹</p>}
      report={() => <p>검토 리포트</p>}
      record={
        wide
          ? ({ onClose }) => <button onClick={onClose}>내 기록 닫기</button>
          : undefined
      }
      search={{ value: '', onValueChange: vi.fn() }}
    />
  );
}

function ReportHarness({
  signals,
}: {
  signals: Record<'ranking' | 'report', AbortSignal[]>;
}) {
  const [selected, setSelected] = useState(false);
  return (
    <AppShell
      map={() => <button>검토 지도</button>}
      timeline={<p>검토 타임라인</p>}
      ranking={({ signal }) => {
        signals.ranking.push(signal);
        return <p>검토 랭킹</p>;
      }}
      report={({ signal, onZoneSelected }) => {
        signals.report.push(signal);
        return (
          <button
            onClick={() => {
              setSelected(true);
              onZoneSelected();
            }}
          >
            리포트 권역 선택
          </button>
        );
      }}
      detail={
        selected
          ? {
              id: 'fixture',
              title: '검토 권역',
              location: '검토 위치',
              content: null,
            }
          : undefined
      }
      onDetailClose={() => setSelected(false)}
      search={{ value: '', onValueChange: vi.fn() }}
    />
  );
}

function RankingHarness({ signals }: { signals: AbortSignal[] }) {
  const [selected, setSelected] = useState(false);
  return (
    <AppShell
      map={() => <button>검토 지도</button>}
      timeline={<p>검토 타임라인</p>}
      ranking={({ signal, onZoneSelected }) => {
        signals.push(signal);
        return (
          <button
            onClick={() => {
              setSelected(true);
              onZoneSelected();
            }}
          >
            권역 선택
          </button>
        );
      }}
      detail={
        selected
          ? {
              id: 'fixture',
              title: '검토 권역',
              location: '검토 위치',
              content: null,
            }
          : undefined
      }
      search={{ value: '', onValueChange: vi.fn() }}
    />
  );
}
