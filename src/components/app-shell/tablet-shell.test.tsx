import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { AppShell } from './app-shell';
import type { AppShellProps, RailPanelContext } from './types';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A map label, and three lists whose rows open a zone but for my record. */
function Harness(props: Partial<AppShellProps>) {
  const [zone, setZone] = useState<string>();
  const [query, setQuery] = useState('');
  const list = (session: RailPanelContext) =>
    ['압구정', '반포'].map((name) => (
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
  return (
    <AppShell
      map={() => (
        <button onClick={() => setZone('지도 권역')}>지도 표지</button>
      )}
      ranking={list}
      report={list}
      record={() => <button>이어 하기</button>}
      timeline={<button onClick={() => setZone('타임라인 권역')}>표 줄</button>}
      detail={
        zone
          ? { id: zone, title: zone, location: '', content: null }
          : undefined
      }
      onDetailClose={() => setZone(undefined)}
      search={{
        value: query,
        onValueChange: setQuery,
        results: ({ finishSelection }) => (
          <button
            onClick={() => {
              setZone('찾은 권역');
              finishSelection();
            }}
          >
            찾은 줄
          </button>
        ),
      }}
      {...props}
    />
  );
}
const PANELS = {
  월드컵: '월드컵 타임라인 패널',
  랭킹: '랭킹',
  리포트: '리포트 패널',
  '내 기록': '내 기록 패널',
} as const;
type Menu = keyof typeof PANELS;
const menu = (name: Menu | '지도') =>
  within(screen.getByRole('navigation', { name: '주 메뉴' })).getByRole(
    'button',
    { name },
  );
const button = (name: string) => screen.getByRole('button', { name });
/** In the page at all, seen or not. */
const panel = (name: Menu) =>
  screen.queryByRole('region', { name: PANELS[name], hidden: true });
const covered = (name: Menu) =>
  !!panel(name)?.closest('[inert]') &&
  panel(name)!.hasAttribute('data-covered');
const detail = (name: string) => screen.queryByRole('region', { name });
const handle = () => screen.queryByRole('button', { name: /^패널 / });
const field = () => screen.getByRole('searchbox');
function start(width = 1024, height = 768, touch = false) {
  const view = stubViewport(width, height, touch);
  render(<Harness />);
  return { view, user: userEvent.setup() };
}

describe('the one panel of a tablet', () => {
  it.each(['랭킹', '리포트'] as const)(
    'puts a zone of the %s in its place and gives the row back',
    async (name) => {
      const { user } = start();
      await user.click(menu(name));
      const list = panel(name);
      await user.click(button('반포 줄'));
      expect(detail('반포')).toBeVisible();
      expect(button('권역 상세 닫기')).toHaveFocus();
      expect(covered(name)).toBe(true);
      expect(menu(name)).toHaveAttribute('aria-pressed', 'true');

      await user.click(button('권역 상세 닫기'));
      expect(detail('반포')).toBeNull();
      // The same element: a new one would have lost its place.
      expect(panel(name)).toBe(list);
      expect(covered(name)).toBe(false);
      expect(button('반포 줄')).toHaveFocus();
    },
  );

  it('gives the row back in Safari, where a press focuses what is around it', async () => {
    const { user } = start(1024, 768, true);
    await user.click(menu('리포트'));
    act(() => menu('리포트').focus());
    const row = button('반포 줄');
    fireEvent.pointerDown(row);
    act(() => panel('리포트')!.focus());
    expect(panel('리포트')).toHaveFocus();
    fireEvent.click(row);
    await user.click(button('권역 상세 닫기'));
    expect(row).toHaveFocus();
  });

  it('covers the timeline as well', async () => {
    const { user } = start();
    await user.click(menu('월드컵'));
    await user.click(button('표 줄'));
    expect(covered('월드컵')).toBe(true);
    await user.click(button('권역 상세 닫기'));
    expect(covered('월드컵')).toBe(false);
    expect(button('표 줄')).toHaveFocus();
  });

  it('covers a list for a zone of the map, too', async () => {
    const { user } = start();
    await user.click(menu('랭킹'));
    await user.click(screen.getByText('지도 표지'));
    expect(detail('지도 권역')).toBeVisible();
    expect(covered('랭킹')).toBe(true);
    await user.click(button('권역 상세 닫기'));
    expect(covered('랭킹')).toBe(false);
  });

  it.each(['월드컵', '랭킹', '리포트', '내 기록'] as const)(
    'returns to the %s when its menu is pressed again',
    async (name) => {
      const { user } = start();
      await user.click(menu(name));
      const list = panel(name);
      await user.click(screen.getByText('지도 표지'));
      expect(covered(name)).toBe(true);
      await user.click(menu(name));
      expect(detail('지도 권역')).toBeNull();
      expect(panel(name)).toBe(list);
      expect(covered(name)).toBe(false);
    },
  );

  it.each([
    ['랭킹', '리포트'],
    ['랭킹', '월드컵'],
    ['월드컵', '랭킹'],
    ['리포트', '내 기록'],
  ] as const)(
    'closes the zone for another menu, from %s to %s',
    async (from, to) => {
      const { user } = start();
      await user.click(menu(from));
      await user.click(screen.getByText('지도 표지'));
      await user.click(menu(to));
      expect(detail('지도 권역')).toBeNull();
      expect(panel(from)).toBeNull();
      expect(panel(to)).toBeVisible();
      expect(covered(to)).toBe(false);
      // Its close button is gone, but the focus is not lost with it.
      expect(document.body).not.toHaveFocus();
    },
  );

  it.each(['월드컵', '랭킹', '리포트', '내 기록'] as const)(
    'gives the focus to the menu of the %s when the label went away',
    async (name) => {
      const { user } = start();
      await user.click(menu(name));
      await user.click(screen.getByText('지도 표지'));
      screen.getByText('지도 표지').remove();
      await user.click(button('권역 상세 닫기'));
      expect(menu(name)).toHaveFocus();
    },
  );

  it('opens a panel in the place of a zone that stood alone', async () => {
    const { user } = start();
    await user.click(screen.getByText('지도 표지'));
    await user.click(menu('랭킹'));
    expect(detail('지도 권역')).toBeNull();
    expect(covered('랭킹')).toBe(false);
  });

  it('keeps the zone for the map menu, which closes the list', async () => {
    const { user } = start();
    await user.click(menu('랭킹'));
    await user.click(button('반포 줄'));
    await user.click(menu('지도'));
    expect(panel('랭킹')).toBeNull();
    expect(detail('반포')).toBeVisible();
    expect(menu('지도')).toHaveAttribute('aria-pressed', 'true');
    // The row is gone with its list.
    await user.click(button('권역 상세 닫기'));
    expect(menu('지도')).toHaveFocus();
  });

  it('has no handle beside a zone', async () => {
    const { user } = start();
    expect(handle()).toBeInTheDocument();
    await user.click(screen.getByText('지도 표지'));
    expect(handle()).toBeNull();
    await user.click(button('권역 상세 닫기'));
    await user.click(menu('랭킹'));
    expect(handle()).toBeInTheDocument();
    await user.click(button('반포 줄'));
    expect(handle()).toBeNull();
  });
});

describe('a zone from the search of a tablet', () => {
  type User = ReturnType<typeof userEvent.setup>;
  async function find(user: User) {
    await user.type(field(), '찾');
    await user.click(button('찾은 줄'));
    expect(button('권역 상세 닫기')).toHaveFocus();
  }

  it.each([
    ['a mouse', false, null, field],
    ['a mouse, above a list', false, '랭킹', field],
    // The field would bring the keyboard over the map or the list.
    ['fingers', true, null, () => menu('지도')],
    ['fingers, above a list', true, '랭킹', () => menu('랭킹')],
    ['fingers, above the timeline', true, '월드컵', () => menu('월드컵')],
  ] as const)('gives the focus back with %s', async (_, touch, list, to) => {
    const { user } = start(1101, 800, touch);
    if (list) await user.click(menu(list));
    await find(user);
    await user.click(button('권역 상세 닫기'));
    expect(to()).toHaveFocus();
  });

  it.each([
    ['랭킹', false],
    ['랭킹', true],
    ['월드컵', false],
    ['월드컵', true],
  ] as const)(
    'stays on the menu of the %s that takes it away, touch %s',
    async (name, touch) => {
      const { user } = start(1101, 800, touch);
      await user.click(menu(name));
      await find(user);
      await user.click(menu(name));
      expect(detail('찾은 권역')).toBeNull();
      expect(covered(name)).toBe(false);
      expect(menu(name)).toHaveFocus();
    },
  );

  it('follows the layout in which it is closed', async () => {
    const { view, user } = start(1101, 800);
    await find(user);
    view.resize(390, 844);
    await user.click(button('권역 상세 닫기'));
    expect(menu('지도')).toHaveFocus();

    view.resize(1280, 800);
    await user.clear(field());
    await find(user);
    view.resize(1279, 800);
    await user.click(button('권역 상세 닫기'));
    expect(field()).toHaveFocus();
  });
});

describe('a window that becomes a tablet or stops being one', () => {
  it('moves the focus out of a list that the zone covers now', async () => {
    const { view, user } = start(1280, 800);
    await user.click(menu('랭킹'));
    await user.click(screen.getByText('지도 표지'));
    expect(covered('랭킹')).toBe(false);
    button('반포 줄').focus();
    view.resize(1279, 800);
    expect(covered('랭킹')).toBe(true);
    expect(button('권역 상세 닫기')).toHaveFocus();
    view.resize(1280, 800);
    expect(covered('랭킹')).toBe(false);
    expect(button('권역 상세 닫기')).toHaveFocus();
  });

  it('moves the focus from the handle that goes away', async () => {
    const { view, user } = start(1280, 800);
    await user.click(screen.getByText('지도 표지'));
    handle()!.focus();
    view.resize(1024, 768);
    expect(button('권역 상세 닫기')).toHaveFocus();
  });

  it('leaves the focus on what stays', async () => {
    const { view, user } = start(1280, 800);
    await user.click(menu('랭킹'));
    button('반포 줄').focus();
    view.resize(1024, 768);
    expect(button('반포 줄')).toHaveFocus();
    menu('리포트').focus();
    view.resize(1280, 800);
    expect(menu('리포트')).toHaveFocus();
  });

  it('keeps the focus in the zone that a phone shows as a sheet', async () => {
    const { view, user } = start();
    await user.click(menu('랭킹'));
    await user.click(button('반포 줄'));
    view.resize(390, 844);
    expect(detail('반포')).toBeVisible();
    expect(button('권역 상세 닫기')).toHaveFocus();
  });

  it('keeps the focus in the zone that covers my record', async () => {
    const { view, user } = start();
    await user.click(menu('내 기록'));
    await user.click(screen.getByText('지도 표지'));
    expect(covered('내 기록')).toBe(true);
    view.resize(390, 844);
    expect(panel('내 기록')).toBeNull();
    expect(detail('지도 권역')).toBeVisible();
    expect(button('권역 상세 닫기')).toHaveFocus();
  });

  it.each([
    ['a phone', [1024, 768], [390, 844]],
    ['a tablet', [390, 844], [1024, 768]],
  ] as const)(
    'leaves my record for its menu on the way to %s',
    async (_name, [width, height], to) => {
      const { view, user } = start(width, height);
      await user.click(menu('내 기록'));
      button('이어 하기').focus();
      view.resize(to[0], to[1]);
      expect(panel('내 기록')).toBeNull();
      expect(menu('내 기록')).toHaveFocus();
      // The way back does not open it again.
      view.resize(width, height);
      expect(panel('내 기록')).toBeNull();
      expect(menu('내 기록')).toHaveFocus();
    },
  );
});
