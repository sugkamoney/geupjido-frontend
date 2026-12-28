import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { AppShell } from './app-shell';
import type { AppShellProps, RailPanelContext } from './types';

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const back = async () => {
  history.back();
  await settle();
};
afterEach(async () => {
  cleanup();
  await settle();
  vi.unstubAllGlobals();
});

function Harness({
  onShowOnMap,
  sessions = [],
  ...props
}: Partial<AppShellProps> & {
  onShowOnMap?: () => void;
  sessions?: RailPanelContext[];
}) {
  const [zone, setZone] = useState<string>();
  const [query, setQuery] = useState('');
  return (
    <AppShell
      map={() => (
        <button onClick={() => setZone('지도 권역')}>지도 표지</button>
      )}
      ranking={(session) => {
        sessions.push(session);
        return ['압구정', '반포'].map((name) => (
          <button
            key={name}
            onClick={() => {
              setZone(name);
              session.onZoneSelected();
            }}
          >
            {name} 줄
          </button>
        ));
      }}
      detail={
        zone
          ? { id: zone, title: zone, location: '', content: null, onShowOnMap }
          : undefined
      }
      onDetailClose={() => setZone(undefined)}
      search={{ value: query, onValueChange: setQuery }}
      {...props}
    />
  );
}
const button = (name: string) => screen.getByRole('button', { name });
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: '주 메뉴' })).getByRole(
    'button',
    { name },
  );
const sheet = (name: string) => screen.queryByRole('region', { name });
const ranking = () => screen.queryByRole('region', { name: '랭킹' });
const isInert = (node: Element) => !!node.closest('[inert]');
function start(props: Parameters<typeof Harness>[0] = {}, size = [390, 844]) {
  const view = stubViewport(size[0]!, size[1]!);
  render(<Harness {...props} />);
  return { view, user: userEvent.setup() };
}

describe('the tabs of the mobile shell', () => {
  it('shows the ranking as a screen of its tab', async () => {
    const sessions: RailPanelContext[] = [];
    const { user } = start({ sessions });
    expect(tab('지도')).toHaveAttribute('aria-current', 'page');
    await user.click(tab('랭킹'));
    // A region, so neither a dialog nor a button that closes it.
    expect(ranking()).toBeVisible();
    expect(ranking()).not.toHaveAttribute('aria-modal');
    expect(screen.queryByRole('button', { name: '랭킹 닫기' })).toBeNull();
    expect(tab('랭킹')).toHaveAttribute('aria-current', 'page');
    expect(tab('랭킹')).toHaveFocus();
    expect(tab('지도')).not.toHaveAttribute('aria-current');
    expect(isInert(screen.getByText('지도 표지'))).toBe(true);
    expect(isInert(screen.getByRole('searchbox', { hidden: true }))).toBe(true);
    expect(isInert(tab('지도'))).toBe(false);
    await user.keyboard('{Escape}');
    expect(ranking()).toBeVisible();

    await user.click(tab('지도'));
    expect(ranking()).toBeNull();
    expect(sessions[0]!.signal.aborted).toBe(true);
    expect(tab('지도')).toHaveAttribute('aria-current', 'page');
    expect(isInert(screen.getByText('지도 표지'))).toBe(false);
  });

  it('goes back past a tab, not to the tab before', async () => {
    const { user } = start();
    history.pushState({ spot: 'page' }, '');
    const length = history.length;
    await user.click(tab('랭킹'));
    await settle();
    expect(history.length).toBe(length);
    expect(history.state).toEqual({ spot: 'page' });
  });

  it('leaves the sheet of the map to the map', async () => {
    const { user } = start();
    await user.click(button('지도 표지'));
    expect(sheet('지도 권역')).toBeVisible();
    await user.click(tab('랭킹'));
    expect(sheet('지도 권역')).toBeNull();
    expect(isInert(ranking()!)).toBe(false);
    await user.click(tab('지도'));
    expect(sheet('지도 권역')).toBeVisible();
    expect(tab('지도')).toHaveFocus();
  });

  it('closes only the sheet for a second press on the tab', async () => {
    const { user } = start();
    await user.click(tab('랭킹'));
    await user.click(tab('랭킹'));
    expect(ranking()).toBeVisible();
    await user.click(button('압구정 줄'));
    await user.click(tab('랭킹'));
    expect(sheet('압구정')).toBeNull();
    expect(ranking()).toBeVisible();

    await user.click(tab('지도'));
    await user.click(button('지도 표지'));
    await user.click(tab('지도'));
    expect(sheet('지도 권역')).toBeNull();
  });

  it('keeps the tab and the sheet when the phone is turned', async () => {
    const { user, view } = start();
    await user.click(tab('랭킹'));
    await user.click(button('압구정 줄'));
    view.resize(863, 360);
    expect(ranking()).toBeVisible();
    expect(sheet('압구정')).toBeVisible();
    view.resize(390, 844);
    expect(tab('랭킹')).toHaveAttribute('aria-current', 'page');
    expect(sheet('압구정')).toBeVisible();
  });

  it('keeps the focus in the ranking when the focused button goes away', async () => {
    function Retry() {
      const [loading, setLoading] = useState(false);
      return loading ? (
        <p>조회 중</p>
      ) : (
        <button onClick={() => setLoading(true)}>다시 시도</button>
      );
    }
    const { user } = start({ ranking: () => <Retry /> });
    await user.click(tab('랭킹'));
    await user.click(button('다시 시도'));
    await settle();
    expect(ranking()).toHaveFocus();
  });

  it('draws the overlay of its own layout on the map', () => {
    const { view } = start({
      mobileMapOverlay: <p>휴대폰 카드</p>,
      desktopMapOverlay: <p>PC 카드</p>,
    });
    expect(screen.getByText('휴대폰 카드')).toBeVisible();
    expect(screen.queryByText('PC 카드')).toBeNull();
    view.resize(1280, 800);
    expect(screen.queryByText('휴대폰 카드')).toBeNull();
    expect(screen.getByText('PC 카드')).toBeVisible();
  });
});

describe('a sheet above the ranking', () => {
  const open = async (props?: Parameters<typeof start>[0]) => {
    const started = start(props);
    await started.user.click(tab('랭킹'));
    await started.user.click(button('압구정 줄'));
    return started;
  };

  it('opens over the list and gives the focus back to its row', async () => {
    const sessions: RailPanelContext[] = [];
    const { user } = await open({ sessions });
    expect(sheet('압구정')).toBeVisible();
    expect(button('권역 상세 닫기')).toHaveFocus();
    expect(sessions[0]!.signal.aborted).toBe(false);
    expect(isInert(screen.getByText('압구정 줄'))).toBe(true);
    expect(isInert(tab('랭킹'))).toBe(false);
    await user.click(button('권역 상세 닫기'));
    expect(sheet('압구정')).toBeNull();
    expect(button('압구정 줄')).toHaveFocus();
    // Another row, and the first again: each opens a sheet.
    await user.click(button('반포 줄'));
    expect(sheet('반포')).toBeVisible();
  });

  it('covers the sheet of the map, for the same zone too', async () => {
    const { user } = await open();
    await user.click(tab('지도'));
    await user.click(tab('랭킹'));
    expect(sheet('압구정')).toBeNull();
    await user.click(button('압구정 줄'));
    expect(sheet('압구정')).toBeVisible();
    expect(button('권역 상세 닫기')).toHaveFocus();
    await user.click(button('권역 상세 닫기'));
    expect(button('압구정 줄')).toHaveFocus();
  });

  it.each([
    [
      'a press beside it',
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(document.querySelector('.shell-dim')!),
    ],
    [
      'Escape',
      (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}'),
    ],
    ['the back button', () => back()],
  ])('closes with %s and leaves the list', async (_, close) => {
    const { user } = await open();
    await settle();
    await close(user);
    expect(sheet('압구정')).toBeNull();
    expect(document.querySelector('.shell-dim')).toBeNull();
    expect(ranking()).toBeVisible();
    expect(button('압구정 줄')).toHaveFocus();
  });

  it('goes with the visitor to the map, at its first height', async () => {
    const { user } = await open();
    await user.click(button('상세 펼치기'));
    await user.click(tab('지도'));
    expect(ranking()).toBeNull();
    expect(document.querySelector('.shell-dim')).toBeNull();
    expect(sheet('압구정')).toHaveAttribute('data-expanded', 'false');
    await settle();
    await back();
    expect(sheet('압구정')).toBeNull();
  });

  it('offers the map only above a list', async () => {
    const onShowOnMap = vi.fn();
    const { user } = await open({ onShowOnMap });
    await user.click(button('지도에서 보기'));
    expect(onShowOnMap).toHaveBeenCalledOnce();
    expect(tab('지도')).toHaveAttribute('aria-current', 'page');
    expect(sheet('압구정')).toBeVisible();
    expect(screen.queryByRole('button', { name: '지도에서 보기' })).toBeNull();
    expect(button('권역 상세 닫기')).toHaveFocus();
  });
});

describe('the report of the mobile shell', () => {
  const report = () => screen.queryByRole('region', { name: '리포트 패널' });
  const reportSlot =
    (sessions: RailPanelContext[] = []): AppShellProps['report'] =>
    (session) => {
      sessions.push(session);
      return <button onClick={session.onZoneSelected}>리포트 줄</button>;
    };

  it('is a screen of its tab, one at a time with the ranking', async () => {
    const sessions: RailPanelContext[] = [];
    const { user } = start({ sessions, report: reportSlot() });
    await user.click(tab('랭킹'));
    await user.click(tab('리포트'));
    expect(ranking()).toBeNull();
    expect(sessions[0]!.signal.aborted).toBe(true);
    expect(report()).toBeVisible();
    expect(tab('리포트')).toHaveAttribute('aria-current', 'page');
    expect(tab('랭킹')).not.toHaveAttribute('aria-current');
    expect(isInert(screen.getByText('지도 표지'))).toBe(true);
    await user.click(tab('지도'));
    expect(report()).toBeNull();
    expect(isInert(screen.getByText('지도 표지'))).toBe(false);
  });

  it('opens a zone above it and gives the focus back to its row', async () => {
    const { user } = start({ report: reportSlot() });
    await user.click(button('지도 표지'));
    await user.click(tab('리포트'));
    expect(sheet('지도 권역')).toBeNull();
    await user.click(button('리포트 줄'));
    expect(sheet('지도 권역')).toBeVisible();
    expect(isInert(report()!)).toBe(true);
    await user.click(button('권역 상세 닫기'));
    expect(report()).toBeVisible();
    expect(button('리포트 줄')).toHaveFocus();
  });

  it.each([[['지도']], [['랭킹', '지도']]])(
    'leaves a raised sheet at its first height on the way over %s',
    async (tabs) => {
      const { user } = start({ report: reportSlot() });
      await user.click(button('지도 표지'));
      await user.click(tab('리포트'));
      await user.click(button('리포트 줄'));
      await user.click(button('상세 펼치기'));
      expect(sheet('지도 권역')).toHaveAttribute('data-expanded', 'true');
      for (const name of tabs) await user.click(tab(name));
      expect(report()).toBeNull();
      expect(sheet('지도 권역')).toHaveAttribute('data-expanded', 'false');
    },
  );

  it('gives the focus to its tab when the row went away', async () => {
    const { user } = start({ report: reportSlot() });
    await user.click(button('지도 표지'));
    await user.click(tab('리포트'));
    await user.click(button('리포트 줄'));
    screen.getByText('리포트 줄').remove();
    await user.click(button('권역 상세 닫기'));
    expect(tab('리포트')).toHaveFocus();
  });
});

it('has my record as the last tab, one at a time with the lists', async () => {
  const sessions: RailPanelContext[] = [];
  const { user } = start({ sessions, record: () => <p>기록</p> });
  expect(
    within(screen.getByRole('navigation', { name: '주 메뉴' }))
      .getAllByRole('button')
      .at(-1),
  ).toBe(tab('내 기록'));
  await user.click(tab('랭킹'));
  await user.click(tab('내 기록'));
  expect(ranking()).toBeNull();
  expect(sessions[0]!.signal.aborted).toBe(true);
  expect(screen.getByText('기록')).toBeVisible();
  expect(tab('내 기록')).toHaveAttribute('aria-current', 'page');
  expect(isInert(screen.getByText('지도 표지'))).toBe(true);
  await user.click(tab('지도'));
  expect(screen.queryByText('기록')).toBeNull();
});

it('closes the search before the sheet under it', async () => {
  const { user } = start();
  await user.click(button('지도 표지'));
  await settle();
  await user.click(screen.getByRole('searchbox'));
  expect(screen.getByRole('dialog', { name: '지역 검색' })).toBeVisible();
  await settle();
  await back();
  expect(screen.queryByRole('dialog', { name: '지역 검색' })).toBeNull();
  expect(sheet('지도 권역')).toBeVisible();
  await back();
  expect(sheet('지도 권역')).toBeNull();
});

describe('a worldcup in its tab', () => {
  it('covers the map and the list, and closes for another tab', async () => {
    const onWorldcupStart = vi.fn();
    function Page() {
      const [open, setOpen] = useState(true);
      return (
        <Harness
          onWorldcupStart={onWorldcupStart}
          worldcupTab={{ open, onClose: () => setOpen(false) }}
        />
      );
    }
    stubViewport(390, 844);
    render(<Page />);
    const user = userEvent.setup();
    expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
    expect(tab('지도')).not.toHaveAttribute('aria-current');
    expect(isInert(screen.getByText('지도 표지'))).toBe(true);
    expect(isInert(screen.getByRole('searchbox', { hidden: true }))).toBe(true);
    expect(isInert(tab('지도'))).toBe(false);
    await user.click(tab('월드컵'));
    expect(onWorldcupStart).not.toHaveBeenCalled();
    await user.click(tab('랭킹'));
    expect(tab('랭킹')).toHaveAttribute('aria-current', 'page');
    expect(isInert(ranking()!)).toBe(false);
    await user.click(tab('월드컵'));
    expect(onWorldcupStart).toHaveBeenCalledOnce();
  });
});
