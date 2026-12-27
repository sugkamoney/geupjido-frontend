import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { closeTopLayer, useBackLayer } from './back-layer';

/** jsdom moves in the history in a later task, as browsers do. */
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const back = async () => {
  history.back();
  await settle();
};
const back2 = async () => {
  history.go(-2);
  await settle();
};
/** Tells the entries apart: where the visitor was before anything opened. */
const here = () => (history.state as { spot?: string } | null)?.spot;

type Open = { detail?: boolean; search?: boolean };
let change: (open: Open) => void;
const show = async (open: Open) => {
  act(() => change(open));
  await settle();
};
const calls: string[] = [];
function Layer({ name, onBack }: { name: string; onBack: () => void }) {
  useBackLayer(true, onBack);
  return <p>{name}</p>;
}
function Screen() {
  const [open, setOpen] = useState<Open>({});
  useEffect(() => {
    change = (next) => setOpen((last) => ({ ...last, ...next }));
  }, []);
  const layer = (name: 'detail' | 'search') =>
    open[name] && (
      <Layer
        name={name}
        onBack={() => {
          calls.push(name);
          setOpen((last) => ({ ...last, [name]: false }));
        }}
      />
    );
  return (
    <>
      {layer('detail')}
      {layer('search')}
    </>
  );
}

beforeEach(() => {
  calls.length = 0;
  history.pushState({ spot: 'before' }, '', '/before');
  history.pushState({ spot: 'page' }, '', '/map?zone=a');
});
afterEach(async () => {
  cleanup();
  await settle();
  vi.unstubAllGlobals();
});

it('closes what is open and stays on the page', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await back();
  expect(calls).toEqual(['detail']);
  expect(screen.queryByText('detail')).toBeNull();
  expect(location.pathname + location.search).toBe('/map?zone=a');
  // The next one leaves the page, as if nothing had been open.
  await back();
  expect(here()).toBe('before');
  expect(calls).toEqual(['detail']);
});

it('takes its entry back when a button closes it', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await show({ detail: false });
  expect(calls).toEqual([]);
  expect(location.pathname).toBe('/map');
  await back();
  expect(here()).toBe('before');
  expect(calls).toEqual([]);
});

it('closes two layers from the top, one at a time', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await show({ search: true });
  await back();
  expect(calls).toEqual(['search']);
  await back();
  expect(calls).toEqual(['search', 'detail']);
  await back();
  expect(here()).toBe('before');
});

it('closes both when the visitor goes back over both', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await show({ search: true });
  await back2();
  expect(calls).toEqual(['search', 'detail']);
  await back();
  expect(here()).toBe('before');
});

it('keeps what opens in place of a closed layer', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await show({ detail: false, search: true });
  expect(calls).toEqual([]);
  expect(screen.getByText('search')).toBeVisible();
  await back();
  expect(calls).toEqual(['search']);
  await back();
  expect(here()).toBe('before');
});

it('keeps what opens while the closed layer still goes back', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  // The way back has started and has not arrived.
  await act(async () => change({ detail: false }));
  await show({ search: true });
  expect(calls).toEqual([]);
  expect(screen.getByText('search')).toBeVisible();
  await back();
  expect(calls).toEqual(['search']);
  await back();
  expect(here()).toBe('before');
});

it('does not stop on a closed layer when the visitor goes forward', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  await back();
  history.forward();
  await settle();
  expect(calls).toEqual(['detail']);
  await back();
  expect(here()).toBe('before');
});

it.each([
  ['tablet', 1024, 768],
  ['desktop', 1280, 800],
])('leaves the history alone on a %s', async (_, width, height) => {
  stubViewport(width, height);
  const push = vi.spyOn(history, 'pushState');
  const go = vi.spyOn(history, 'go');
  render(<Screen />);
  await show({ detail: true });
  await show({ detail: false });
  expect(push).not.toHaveBeenCalled();
  expect(go).not.toHaveBeenCalled();
});

it('gives the entry back when the window grows out of the mobile layout', async () => {
  const view = stubViewport(390, 844);
  render(<Screen />);
  await show({ detail: true });
  view.resize(1280, 800);
  await settle();
  expect(screen.getByText('detail')).toBeVisible();
  expect(calls).toEqual([]);
  await back();
  expect(here()).toBe('before');
});

it('closes the top layer for a second press on its tab', async () => {
  stubViewport(390, 844);
  render(<Screen />);
  expect(closeTopLayer()).toBe(false);
  await show({ detail: true });
  await show({ search: true });
  act(() => expect(closeTopLayer()).toBe(true));
  await settle();
  expect(calls).toEqual(['search']);
  expect(screen.getByText('detail')).toBeVisible();
  await back();
  expect(calls).toEqual(['search', 'detail']);
});

it.each([
  ['with the page', 0],
  ['after the layer has its entry', 10],
])('works beside a router that cleans a shared link %s', async (_, delay) => {
  stubViewport(390, 844);
  history.pushState(null, '', '/map?worldcup=start');
  let opened = 0;
  function Page() {
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const start = search.includes('worldcup=start');
    // Like the map page: the link opens it once, and then leaves the address.
    const [open, setOpen] = useState(() => {
      if (start) opened++;
      return start;
    });
    useBackLayer(open, () => setOpen(false));
    useEffect(() => {
      if (!start) return;
      const clean = () => void navigate(pathname, { replace: true });
      if (delay) setTimeout(clean, delay);
      else clean();
    }, [start, pathname, navigate]);
    return <p>{open ? 'worldcup' : 'map'}</p>;
  }
  render(
    <BrowserRouter>
      <Page />
    </BrowserRouter>,
  );
  await settle();
  expect(screen.getByText('worldcup')).toBeVisible();
  expect(location.search).toBe('');
  await back();
  expect(screen.getByText('map')).toBeVisible();
  // The page below still had the value in its address, and cleans it as well.
  await settle();
  expect(location.pathname + location.search).toBe('/map');
  expect(opened).toBe(1);
  await back();
  expect(here()).toBe('page');
});
