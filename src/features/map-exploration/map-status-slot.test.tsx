import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MapStatusSlot } from './map-status-slot';

afterEach(() => vi.unstubAllGlobals());

it('scrolls only when content exceeds the placement height, independent of prior overflow', () => {
  const resize = new Map<Element, () => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: () => void) {}

      observe(element: Element) {
        resize.set(element, this.callback);
      }

      disconnect() {}
    },
  );
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  const client = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={client}>
      <main className="app-shell">
        <div
          ref={(node) => {
            if (node)
              vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                new DOMRect(64, 0, 1856, 1080),
              );
          }}
        >
          <MapStatusSlot renderer={() => <button>상태</button>} />
        </div>
      </main>
    </QueryClientProvider>,
  );
  const slot = container.querySelector<HTMLElement>(
    '.exploration-status-card-slot',
  )!;
  const content = slot.firstElementChild!;
  const measure = vi.spyOn(content, 'getBoundingClientRect');
  resize.get(slot.parentElement!)!();
  expect(slot.style.maxHeight).toBe('550px');

  for (const [height, scrollable] of [
    [550, false],
    [551, true],
    [550, false],
    [554, true],
    [560, true],
    [554, true],
    [548, false],
    [550, false],
  ] as const) {
    measure.mockReturnValue(new DOMRect(0, 0, 440, height));
    resize.get(content)!();
    expect(
      slot.hasAttribute('data-scrollable'),
      `content height ${height}`,
    ).toBe(scrollable);
  }
});

it('avoids a placed basis switch but not one hidden for lack of room', () => {
  const resize = new Map<Element, () => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: () => void) {}

      observe(element: Element) {
        resize.set(element, this.callback);
      }

      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  const client = new QueryClient();
  const switchBox = new DOMRect(1500, 16, 158, 44);
  const { container } = render(
    <QueryClientProvider client={client}>
      <main className="app-shell">
        <div
          ref={(node) => {
            if (node)
              vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                new DOMRect(64, 0, 1856, 1080),
              );
          }}
        >
          <div
            className="exploration-basis-slot"
            data-placed="false"
            ref={(node) => {
              if (!node) return;
              vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                switchBox,
              );
              vi.spyOn(node, 'getClientRects').mockReturnValue([
                switchBox,
              ] as unknown as DOMRectList);
            }}
          />
          <MapStatusSlot renderer={() => <button>상태</button>} />
        </div>
      </main>
    </QueryClientProvider>,
  );
  const slot = container.querySelector<HTMLElement>(
    '.exploration-status-card-slot',
  )!;
  const map = slot.parentElement!;
  resize.get(map)!();
  expect(slot.style.top).toBe('16px');
  map
    .querySelector('.exploration-basis-slot')!
    .setAttribute('data-placed', 'true');
  resize.get(map)!();
  expect(slot.style.top).toBe('68px');
});

it('hides only the vote bubble when it meets a shell obstacle', () => {
  const resize = new Map<Element, () => void>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: () => void) {}

      observe(element: Element) {
        resize.set(element, this.callback);
      }

      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  const client = new QueryClient();
  const onVote = vi.fn();
  let detail = new DOMRect(444, 16, 360, 688);
  const { container } = render(
    <QueryClientProvider client={client}>
      <main className="app-shell">
        <div
          ref={(node) => {
            if (node)
              vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                new DOMRect(64, 0, 1216, 720),
              );
          }}
        >
          <div
            className="shell-detail"
            ref={(node) => {
              if (!node) return;
              vi.spyOn(node, 'getBoundingClientRect').mockImplementation(
                () => detail,
              );
              vi.spyOn(node, 'getClientRects').mockImplementation(
                () => [detail] as unknown as DOMRectList,
              );
            }}
          />
          <MapStatusSlot
            onVote={onVote}
            renderer={({ onVote: vote }) => (
              <p
                className="map-vote-bubble"
                ref={(node) => {
                  if (node)
                    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                      new DOMRect(782, 159, 390, 46),
                    );
                }}
                onClick={(event) => vote?.(event.currentTarget)}
              />
            )}
          />
        </div>
      </main>
    </QueryClientProvider>,
  );
  const slot = container.querySelector<HTMLElement>(
    '.exploration-status-card-slot',
  )!;
  const map = slot.parentElement!;
  act(() => resize.get(map)!());
  expect(slot.hasAttribute('data-vote-bubble-hidden')).toBe(true);

  detail = new DOMRect(76, 16, 360, 688);
  act(() => resize.get(map)!());
  expect(slot.hasAttribute('data-vote-bubble-hidden')).toBe(false);

  container.querySelector<HTMLElement>('.map-vote-bubble')!.click();
  expect(onVote).toHaveBeenCalledTimes(1);
});
