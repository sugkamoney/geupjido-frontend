import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';
import { fixtures } from './fixtures';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
const V1 = 'geupjido.worldcup.intro.v1';
const V2 = 'geupjido.worldcup.intro.v2';
beforeEach(() => {
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  delete dialog.showModal;
  delete dialog.close;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
/** Opens the zone detail with `count` complexes and presses its compare button. */
async function compare(count: number, wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('1101px') && wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const map = new FixtureMapAdapter();
  map.setViewport(
    { width: 1000, height: 800 },
    { x: 0, y: 0, width: 1000, height: 800 },
  );
  map.center(fixtures.zones[0]!.point, 14.5);
  map.releaseAnchor();
  const user = userEvent.setup();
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
  await user.click(
    screen.getByRole('button', { name: '지도 단지 압구정 검토 단지 1' }),
  );
  await screen.findByRole('button', { name: '목록 단지 압구정 검토 단지 1' });
  const press = () =>
    user.click(screen.getByRole('button', { name: '이 권역 단지 비교하기' }));
  await press();
  return press;
}
const only = '아직 이 권역에는 비교할 단지가 한 곳뿐이에요';

it('only says so when the zone has a single complex', async () => {
  const press = await compare(1, true);
  expect(screen.getByText(only)).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await press();
  act(() => vi.advanceTimersByTime(2100));
  expect(screen.getByText(only)).toBeVisible();
  act(() => vi.advanceTimersByTime(200));
  expect(screen.queryByText(only)).toBeNull();
});
it('opens the window for two complexes, without the explanation or its record', async () => {
  await compare(2, true);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.queryByText(only)).toBeNull();
  expect(screen.queryByRole('button', { name: '다음' })).toBeNull();
  expect(localStorage.getItem(V2)).toBeNull();
  expect(localStorage.getItem(V1)).toBeNull();
});
it('keeps the narrow screen as it was for a single complex', async () => {
  await compare(1, false);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.queryByText(only)).toBeNull();
  expect(localStorage.getItem(V1)).toBe('1');
  expect(localStorage.getItem(V2)).toBeNull();
});
