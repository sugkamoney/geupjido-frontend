import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApartmentList } from './apartment-list';
import { fixtures } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('selected apartment row scrolling', () => {
  it('centers on selection, late row arrival and sheet resize while preserving manual scroll on data refresh', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const scrollTo = vi.fn();
    let listHeight = 400;
    let listWidth = 360;
    const resizeCallbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resizeCallbacks.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    const rows = fixtures.apartments.slice(0, 2);
    const page = (apartments = rows, selected = rows[0]!.id) => (
      <div
        className="shell-panel-list"
        ref={(node) => {
          if (!node) return;
          Object.defineProperty(node, 'clientHeight', {
            configurable: true,
            get: () => listHeight,
          });
          Object.defineProperty(node, 'clientWidth', {
            configurable: true,
            get: () => listWidth,
          });
          node.scrollTo = scrollTo;
        }}
      >
        <ApartmentList
          apartments={apartments}
          selected={selected}
          onSelect={() => {}}
        />
      </div>
    );
    const view = render(page([]));
    expect(scrollTo).not.toHaveBeenCalled();
    view.rerender(page());
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const list = view.container.firstElementChild as HTMLElement;
    list.scrollTop = 100;
    view.rerender(page(rows.map((row) => ({ ...row }))));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(list.scrollTop).toBe(100);
    view.rerender(page(rows, rows[1]!.id));
    expect(scrollTo).toHaveBeenCalledTimes(2);
    listHeight = 200;
    act(() => resizeCallbacks.at(-1)!([], {} as ResizeObserver));
    expect(scrollTo).toHaveBeenCalledTimes(3);
    act(() => resizeCallbacks.at(-1)!([], {} as ResizeObserver));
    expect(scrollTo).toHaveBeenCalledTimes(3);
    listHeight = 0;
    act(() => resizeCallbacks.at(-1)!([], {} as ResizeObserver));
    expect(scrollTo).toHaveBeenCalledTimes(3);
    listHeight = 200;
    act(() => resizeCallbacks.at(-1)!([], {} as ResizeObserver));
    expect(scrollTo).toHaveBeenCalledTimes(4);
    listWidth = 400;
    act(() => resizeCallbacks.at(-1)!([], {} as ResizeObserver));
    expect(scrollTo).toHaveBeenCalledTimes(5);
  });

  it('preserves manual scroll when the first resize notification arrives late without a size change', () => {
    let notifyResize: ResizeObserverCallback;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          notifyResize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const rows = fixtures.apartments.slice(0, 2);
    const page = (apartments: typeof rows) => (
      <div
        className="shell-panel-list"
        ref={(node) => {
          if (!node) return;
          Object.defineProperties(node, {
            clientHeight: { configurable: true, value: 400 },
            clientWidth: { configurable: true, value: 360 },
          });
          node.scrollTo = (options?: ScrollToOptions | number) => {
            if (typeof options === 'object')
              node.scrollTop = Math.max(0, options.top ?? node.scrollTop);
          };
        }}
      >
        <ApartmentList
          apartments={apartments}
          selected={rows[0]!.id}
          onSelect={() => {}}
        />
      </div>
    );
    const view = render(page([]));
    view.rerender(page(rows));
    const list = view.container.firstElementChild as HTMLElement;
    list.scrollTop = 100;
    act(() => notifyResize!([], {} as ResizeObserver));
    expect(list.scrollTop).toBe(100);
  });

  describe('row pressed in the list', () => {
    let resize: () => void;
    let size: { height: number };
    const rows = fixtures.apartments.slice(0, 3);
    function setup() {
      size = { height: 400 };
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: ResizeObserverCallback) {
            resize = () => callback([], this as unknown as ResizeObserver);
          }
          observe() {}
          disconnect() {}
        },
      );
      const scrollTo = vi.fn();
      const page = (selected?: string) => (
        <div
          className="shell-panel-list"
          ref={(node) => {
            if (!node) return;
            Object.defineProperties(node, {
              clientHeight: { configurable: true, get: () => size.height },
              clientWidth: { configurable: true, value: 360 },
            });
            node.scrollTo = scrollTo;
          }}
        >
          <ApartmentList
            apartments={rows}
            selected={selected}
            onSelect={() => {}}
          />
        </div>
      );
      const view = render(page());
      return {
        scrollTo,
        select: (index: number) => view.rerender(page(rows[index]!.id)),
        press: (index: number) => {
          fireEvent.click(
            screen.getByRole('button', {
              name: `목록 단지 ${rows[index]!.name}`,
            }),
          );
          view.rerender(page(rows[index]!.id));
        },
      };
    }

    it('stays where it is, and the next map choice is centered', () => {
      const { press, select, scrollTo } = setup();
      press(1);
      expect(scrollTo).not.toHaveBeenCalled();
      select(2);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      select(1);
      expect(scrollTo).toHaveBeenCalledTimes(2);
    });

    it('ignores a desktop list resize such as the basis note appearing', () => {
      const { select, scrollTo } = setup();
      select(1);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      size.height = 370;
      act(() => resize());
      expect(scrollTo).toHaveBeenCalledTimes(1);
    });

    it('is still centered in the mobile sheet', () => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }));
      const { press, scrollTo } = setup();
      press(1);
      expect(scrollTo).toHaveBeenCalledTimes(1);
    });
  });
});
