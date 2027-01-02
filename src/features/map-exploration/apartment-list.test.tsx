import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { ApartmentList } from './apartment-list';
import { fixtures } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

const rows = fixtures.apartments.slice(0, 3);

/** The list in its shell; `scrolled` are the calls of what scrolls it. */
function start(scroller: string) {
  const scrolled = vi.fn();
  const measure = (node: HTMLElement | null) => {
    if (!node) return;
    Object.defineProperty(node, 'clientHeight', {
      configurable: true,
      value: 400,
    });
    node.scrollTo = (() => scrolled(node.className)) as HTMLElement['scrollTo'];
  };
  const page = (selected?: string, apartments = rows) => (
    <div className="shell-detail-body" ref={measure}>
      <div className="shell-panel-list" ref={measure}>
        <ApartmentList
          apartments={apartments}
          selected={selected}
          onSelect={() => {}}
        />
      </div>
    </div>
  );
  const view = render(page(undefined, []));
  return {
    show: (selected?: number, apartments = rows) =>
      view.rerender(
        page(
          selected === undefined ? undefined : rows[selected]!.id,
          apartments,
        ),
      ),
    press: (index: number) =>
      fireEvent.click(
        screen.getByRole('button', { name: `목록 단지 ${rows[index]!.name}` }),
      ),
    expectScrolls: (times: number) =>
      expect(scrolled.mock.calls).toEqual(Array(times).fill([scroller])),
  };
}

describe.each([
  ['desktop', 1280, 'shell-panel-list'],
  ['mobile', 390, 'shell-detail-body'],
] as const)('the selected row on %s', (_, width, scroller) => {
  it('is centered for a choice on the map, also when the list comes later', () => {
    stubViewport(width, 844);
    const { show, expectScrolls } = start(scroller);
    show(0, []);
    expectScrolls(0);
    show(0);
    expectScrolls(1);
    // New data for the same choice leaves the place alone.
    show(
      0,
      rows.map((row) => ({ ...row })),
    );
    expectScrolls(1);
    show(1);
    expectScrolls(2);
  });

  it('stays where it is when it was pressed, but not the next choice', () => {
    stubViewport(width, 844);
    const { show, press, expectScrolls } = start(scroller);
    show();
    press(1);
    show(1);
    expectScrolls(0);
    show(2);
    expectScrolls(1);
    show(1);
    expectScrolls(2);
  });
});

it('says so only where the price comes from presale or occupancy rights', () => {
  render(
    <ApartmentList
      apartments={[{ ...rows[0]!, rightsPrice: true }, rows[1]!]}
      onSelect={() => {}}
    />,
  );
  const row = (index: number) =>
    screen.getByRole('button', { name: `목록 단지 ${rows[index]!.name}` });
  expect(row(0)).toHaveTextContent('분양권·입주권 거래 기준');
  expect(row(1)).not.toHaveTextContent('분양권·입주권');
});
