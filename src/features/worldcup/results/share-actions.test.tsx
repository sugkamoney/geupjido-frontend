import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sixtyRecord } from '../api/test-data';
import { parseSixtyResult } from '../api/validation';
import { ShareActions } from './share-actions';
import { drawShareImage } from './share-image';

vi.mock('./share-image', () => ({ drawShareImage: vi.fn() }));
const draw = vi.mocked(drawShareImage);
let saved: string[];
beforeEach(() => {
  saved = [];
  draw.mockReset();
  URL.createObjectURL = () => 'blob:image';
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(`${this.download} ${this.href}`);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const settle = () => act(async () => {});
function show(typed = true) {
  const say = vi.fn();
  render(
    <ShareActions
      result={parseSixtyResult(
        sixtyRecord(
          typed
            ? {}
            : {
                representativeType: null,
                representativeLabel: null,
                strength: null,
                shareImageAvailable: false,
              },
        ),
      )}
      say={say}
    />,
  );
  return say;
}
const save = () => screen.getByRole('button', { name: '이미지 저장' });
const copy = () => screen.getByRole('button', { name: '링크 복사' });

it('saves the image once for a double press and can save again', async () => {
  let done: (blob: Blob) => void = () => {};
  draw.mockImplementation(() => new Promise((resolve) => (done = resolve)));
  const say = show();
  fireEvent.click(save());
  fireEvent.click(save());
  expect(draw).toHaveBeenCalledTimes(1);
  expect(say).not.toHaveBeenCalled();
  done(new Blob());
  await settle();
  expect(saved).toEqual(['minsim-60-result.png blob:image']);
  expect(say.mock.calls).toEqual([['이미지를 저장했어요']]);
  fireEvent.click(save());
  expect(draw).toHaveBeenCalledTimes(2);
});
it('says that a failed image can be tried again', async () => {
  draw.mockRejectedValueOnce(new Error('no canvas'));
  draw.mockResolvedValueOnce(new Blob());
  const say = show();
  fireEvent.click(save());
  await settle();
  expect(say).toHaveBeenLastCalledWith(
    '이미지를 저장하지 못했어요. 다시 눌러 주세요',
  );
  expect(saved).toEqual([]);
  fireEvent.click(save());
  await settle();
  expect(say).toHaveBeenLastCalledWith('이미지를 저장했어요');
});
it('copies a link without the result', async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const say = show();
  fireEvent.click(copy());
  await settle();
  expect(writeText).toHaveBeenCalledWith(`${location.origin}/?worldcup=start`);
  expect(say).toHaveBeenCalledWith('링크를 복사했어요');
});
it.each([
  ['refused', { writeText: () => Promise.reject(new Error('denied')) }],
  ['missing', undefined],
])('says so when copying is %s', async (_, clipboard) => {
  vi.stubGlobal('navigator', { clipboard });
  const say = show();
  fireEvent.click(copy());
  await settle();
  expect(say).toHaveBeenCalledWith('이 화면에서는 복사가 막혀 있어요');
});
it('has only the link without a type', () => {
  show(false);
  expect(screen.queryByRole('button', { name: '이미지 저장' })).toBeNull();
  expect(copy()).toBeVisible();
});
