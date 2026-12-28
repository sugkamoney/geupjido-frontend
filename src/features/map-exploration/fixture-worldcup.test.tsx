import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';

const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
beforeEach(() => {
  // jsdom has no element scrolling either; the timeline filter resets its list.
  Element.prototype.scrollTo = () => {};
  // jsdom has no modal dialog support.
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  stubViewport(1024, 768);
  localStorage.setItem('geupjido.worldcup.intro.v2', '1');
});
afterEach(() => {
  cleanup(); // Closes the dialog while the stub is still there.
  delete (Element.prototype as Partial<Element>).scrollTo;
  delete dialog.showModal;
  delete dialog.close;
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('plays the example worldcup without the server and links the own pick to its zone', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<ExplorationPage adapter={new FixtureMapAdapter()} />);
  fireEvent.click(screen.getByRole('button', { name: '월드컵' }));
  fireEvent.click(screen.getByRole('button', { name: '월드컵 시작' }));
  const pick = await screen.findByRole('button', {
    name: /청담 검토 단지, .* 이 단지 고르기$/,
  });
  await waitFor(() => expect(pick).toHaveAttribute('aria-disabled', 'false'));
  fireEvent.click(pick);
  await screen.findByText('1 / 10');
  fireEvent.click(screen.getByRole('button', { name: '월드컵 닫기' }));

  expect(screen.getByText('나', { exact: true })).toBeVisible();
  fireEvent.click(
    screen.getAllByRole('button', {
      name: '청담 청담 검토 단지 권역 상세',
    })[0]!,
  );
  expect(await screen.findByRole('heading', { name: '청담' })).toBeVisible();
  // The zone filter finds the own pick by the same zone.
  fireEvent.click(screen.getByRole('button', { name: '청담만' }));
  expect(screen.getByText('나', { exact: true })).toBeVisible();
  expect(fetcher).not.toHaveBeenCalled();
});
