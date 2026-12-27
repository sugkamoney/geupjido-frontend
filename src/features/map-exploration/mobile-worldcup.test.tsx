import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { AppShell } from '../../components/app-shell/app-shell';
import { stubViewport } from '../../test/viewport';
import { createFixtureWorldcupSource } from '../worldcup/source';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';
import { fixtures } from './fixtures';

let view: ReturnType<typeof stubViewport>;
beforeEach(() => {
  // jsdom has no element scrolling.
  Element.prototype.scrollTo = () => {};
  view = stubViewport(390, 844);
  localStorage.setItem('geupjido.worldcup.intro.v2', '1');
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollTo;
  vi.unstubAllGlobals();
  localStorage.clear();
});
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: '주 메뉴' })).getByRole(
    'button',
    { name },
  );
const question = () =>
  screen.queryByRole('heading', { name: '둘 중 어디에 살고 싶으세요?' });
const start = (startWorldcup = false) =>
  render(
    <ExplorationPage
      adapter={new FixtureMapAdapter()}
      worldcupSource={createFixtureWorldcupSource('me')}
      startWorldcup={startWorldcup}
    />,
  );

it('opens in its tab and closes when another tab is pressed', async () => {
  start();
  fireEvent.click(tab('월드컵'));
  expect(question()).toBeVisible();
  expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
  expect(await screen.findByText('12 / 60판')).toBeVisible();
  fireEvent.click(tab('지도'));
  expect(question()).toBeNull();
  expect(tab('지도')).toHaveAttribute('aria-current', 'page');
  fireEvent.click(tab('월드컵'));
  expect(question()).toBeVisible();
  // Back at its saved round.
  expect(await screen.findByText('12 / 60판')).toBeVisible();
});
it('says that the examples are examples, from the explanation on', () => {
  localStorage.clear();
  const note = () => screen.queryByText(/^검토용 예시/);
  start(true);
  expect(screen.getByRole('button', { name: '다음' })).toBeVisible();
  expect(note()).toBeVisible();
  cleanup();
  localStorage.setItem('geupjido.worldcup.intro.v2', '1');
  start(true);
  expect(note()).toBeVisible();
});
it('takes no entry of the browser history, being a tab', async () => {
  const push = vi.spyOn(history, 'pushState');
  start(true);
  expect(question()).toBeVisible();
  await act(async () => {});
  expect(push).not.toHaveBeenCalled();
  push.mockRestore();
});
it('stays open while the phone turns', async () => {
  start(true);
  expect(await screen.findByText('12 / 60판')).toBeVisible();
  view.resize(863, 360);
  expect(screen.getByText('12 / 60판')).toBeVisible();
  expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
});
/** Opens the sheet of 압구정 with `count` complexes and compares them. */
async function compare(count: number) {
  const map = new FixtureMapAdapter();
  map.setViewport(
    { width: 390, height: 844 },
    { x: 0, y: 0, width: 390, height: 844 },
  );
  map.center(fixtures.zones[0]!.point, 14.5);
  map.releaseAnchor();
  render(
    <ExplorationPage
      adapter={map}
      source={{
        loadZone: async (id) => ({
          zone: fixtures.zones.find((zone) => zone.id === id)!,
          apartments: fixtures.apartments
            .filter((item) => item.zoneId === id)
            .slice(0, count),
        }),
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: '지도 단지 압구정 검토 단지 1' }),
  );
  await screen.findByRole('button', { name: '목록 단지 압구정 검토 단지 1' });
  fireEvent.click(
    screen.getByRole('button', { name: '이 권역 단지 비교하기' }),
  );
}
const sheet = () => screen.queryByRole('region', { name: '압구정' });
it('returns from a zone comparison to the sheet of the zone', async () => {
  await compare(2);
  expect(
    await screen.findByText('압구정 단지끼리예요. 하루 60판에서 빠져요.'),
  ).toBeVisible();
  expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
  expect(sheet()).toBeNull();
  fireEvent.click(tab('지도'));
  expect(question()).toBeNull();
  expect(sheet()).toBeVisible();
});
it('only says so when the zone has a single complex', async () => {
  await compare(1);
  expect(
    screen.getByText('아직 이 권역에는 비교할 단지가 한 곳뿐이에요'),
  ).toBeVisible();
  expect(question()).toBeNull();
  expect(sheet()).toBeVisible();
});
const press = (name: string) => () => screen.getByRole('button', { name });
it.each([
  ['its button', press('비교하기'), 'its own end', press('지도 보기')],
  ['its button', press('비교하기'), 'the map tab', () => tab('지도')],
  ['its tab', () => tab('월드컵'), 'its own end', press('지도 보기')],
  ['its tab', () => tab('월드컵'), 'the map tab', () => tab('지도')],
])(
  'opened by $0 and closed by $2, leaves the ranking for the map',
  (...way) => {
    const [, opener, , closer] = way;
    function Page() {
      const [zone, setZone] = useState(false);
      const [open, setOpen] = useState(false);
      return (
        <>
          <AppShell
            map={() => <p>지도</p>}
            ranking={({ onZoneSelected }) => (
              <button
                onClick={() => {
                  setZone(true);
                  onZoneSelected();
                }}
              >
                압구정 줄
              </button>
            )}
            detail={
              zone
                ? {
                    id: 'zone',
                    title: '압구정',
                    location: '',
                    content: (
                      <button onClick={() => setOpen(true)}>비교하기</button>
                    ),
                  }
                : undefined
            }
            onDetailClose={() => setZone(false)}
            search={{ value: '', onValueChange: () => {} }}
            worldcupTab={{ open, onClose: () => setOpen(false) }}
            onWorldcupStart={() => setOpen(true)}
          />
          {/* The end screen only closes the worldcup; no tab is pressed. */}
          {open && <button onClick={() => setOpen(false)}>지도 보기</button>}
        </>
      );
    }
    render(<Page />);
    fireEvent.click(tab('랭킹'));
    fireEvent.click(screen.getByRole('button', { name: '압구정 줄' }));
    fireEvent.click(screen.getByRole('button', { name: '상세 펼치기' }));
    fireEvent.click(opener());
    expect(tab('월드컵')).toHaveAttribute('aria-current', 'page');
    fireEvent.click(closer());
    expect(screen.queryByText('압구정 줄')).toBeNull();
    expect(tab('지도')).toHaveAttribute('aria-current', 'page');
    // On the map it starts at its first height, below the search.
    expect(screen.getByRole('region', { name: '압구정' })).toHaveAttribute(
      'data-expanded',
      'false',
    );
  },
);
