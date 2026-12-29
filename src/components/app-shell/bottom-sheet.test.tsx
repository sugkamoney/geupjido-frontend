import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import { BottomSheet } from './bottom-sheet';

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>상태 보기</button>
      {open && (
        <BottomSheet label="지도 상태" onClose={() => setOpen(false)}>
          <button>안의 버튼</button>
        </BottomSheet>
      )}
    </>
  );
}
const dialog = () => screen.queryByRole('dialog', { name: '지도 상태' });
const grabber = () => document.querySelector('.bottom-sheet-grabber')!;
function drag(from: number, to: number, end = 'pointerup', on = grabber()) {
  const send = (type: string, clientY: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientY });
    Object.defineProperty(event, 'pointerId', { value: 3 });
    fireEvent(on, event);
  };
  send('pointerdown', from);
  send('pointermove', to);
  send(end, to);
}
const native = HTMLDialogElement.prototype;
beforeEach(async () => {
  stubViewport(390, 844);
  // jsdom has no modal dialogs.
  native.showModal = function () {
    this.open = true;
  };
  native.close = function () {
    this.open = false;
  };
  render(<Page />);
  await userEvent.click(screen.getByRole('button', { name: '상태 보기' }));
  await settle();
  // jsdom has no pointer capture.
  Object.assign(grabber(), { setPointerCapture: () => {} });
});
afterEach(async () => {
  cleanup();
  await settle();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(native, 'showModal');
  Reflect.deleteProperty(native, 'close');
});

it.each<[string, () => unknown]>([
  ['a press on the dim', () => userEvent.click(dialog()!)],
  ['a drag of the grabber', () => drag(500, 541)],
  [
    'Escape',
    () => fireEvent(dialog()!, new Event('cancel', { cancelable: true })),
  ],
  ['the back button', () => history.back()],
])('closes with %s and gives the focus back', async (_, close) => {
  expect(dialog()).toBeVisible();
  await close();
  await settle();
  expect(dialog()).toBeNull();
  expect(screen.getByRole('button', { name: '상태 보기' })).toHaveFocus();
});

it('stays for a press inside, a short drag and a drag that is cut off', async () => {
  await userEvent.click(screen.getByRole('button', { name: '안의 버튼' }));
  drag(500, 540);
  drag(500, 300);
  drag(500, 700, 'pointercancel');
  await settle();
  expect(dialog()).toBeVisible();
});

it('stays when a press starts inside and ends on the dim', () => {
  const inside = screen.getByRole('button', { name: '안의 버튼' });
  fireEvent.pointerDown(inside);
  fireEvent.pointerUp(dialog()!);
  // The browser sends the click to what holds both ends: the dialog.
  fireEvent.click(dialog()!);
  expect(dialog()).toBeVisible();
});

it.each<[string, (sheet: HTMLElement) => unknown]>([
  ['a press on the dim', (sheet) => userEvent.click(sheet)],
  [
    'a drag of the grabber',
    (sheet) => {
      const own = sheet.querySelector('.bottom-sheet-grabber')!;
      // jsdom has no pointer capture.
      Object.assign(own, { setPointerCapture: () => {} });
      drag(500, 541, 'pointerup', own);
    },
  ],
  [
    'Escape',
    (sheet) => fireEvent(sheet, new Event('cancel', { cancelable: true })),
  ],
])('closes only the upper of two sheets with %s', async (_, close) => {
  const onLower = vi.fn();
  const onUpper = vi.fn();
  render(
    <BottomSheet label="아래 시트" onClose={onLower}>
      <BottomSheet label="위 시트" onClose={onUpper}>
        <button>위의 버튼</button>
      </BottomSheet>
    </BottomSheet>,
  );
  await close(screen.getByRole('dialog', { name: '위 시트' }));
  expect(onUpper).toHaveBeenCalledTimes(1);
  expect(onLower).not.toHaveBeenCalled();
});
