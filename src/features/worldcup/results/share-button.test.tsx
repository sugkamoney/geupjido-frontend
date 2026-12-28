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
import { stubViewport } from '../../../test/viewport';
import { ShareButton, ShareLinks } from './share-button';
import { drawShareImage } from './share-image';

vi.mock('./share-image', () => ({ drawShareImage: vi.fn() }));
const draw = vi.mocked(drawShareImage);
const LINK = {
  title: '민심급지도',
  url: `${location.origin}/?worldcup=start`,
};
beforeEach(() => {
  draw.mockReset();
  draw.mockResolvedValue(new Blob(['image'], { type: 'image/png' }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const settle = () => act(async () => {});
const sharing = (
  share: (data: ShareData) => Promise<void> = () => Promise.resolve(),
  canShare: (data: ShareData) => boolean = () => true,
) => {
  const spy = vi.fn(share);
  vi.stubGlobal('navigator', { share: spy, canShare });
  return spy;
};
function show(typed = true) {
  const say = vi.fn();
  render(
    <ShareButton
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
const button = (name = '공유하기') => screen.getByRole('button', { name });
const press = async () => {
  fireEvent.click(button());
  await settle();
};

it('shares the image it drew beforehand and the start link', async () => {
  const share = sharing();
  const say = show();
  expect(draw).toHaveBeenCalledOnce();
  await settle();
  await press();
  expect(draw).toHaveBeenCalledOnce();
  const { files, ...rest } = share.mock.calls[0]![0];
  expect(rest).toEqual(LINK);
  expect(files).toHaveLength(1);
  expect(files![0]).toMatchObject({
    name: 'minsim-60-result.png',
    type: 'image/png',
  });
  expect(say).not.toHaveBeenCalled();
});
it('shares only the link without a type', async () => {
  const share = sharing();
  show(false);
  await settle();
  await press();
  expect(draw).not.toHaveBeenCalled();
  expect(share).toHaveBeenCalledExactlyOnceWith(LINK);
});
it('does not wait for an image that is still being drawn', () => {
  draw.mockReturnValue(new Promise(() => {}));
  const share = sharing();
  show();
  fireEvent.click(button());
  expect(share).toHaveBeenCalledExactlyOnceWith(LINK);
});
it('shares only the link when the image cannot be drawn', async () => {
  draw.mockRejectedValue(new Error('no canvas'));
  const share = sharing();
  show();
  await settle();
  await press();
  expect(share).toHaveBeenCalledExactlyOnceWith(LINK);
});
it('shares only the link when the browser refuses files', async () => {
  const share = sharing(undefined, () => false);
  show();
  await settle();
  await press();
  expect(share).toHaveBeenCalledExactlyOnceWith(LINK);
});
it('says nothing when the visitor closes the sheet', async () => {
  sharing(() => Promise.reject(new DOMException('closed', 'AbortError')));
  const say = show();
  await settle();
  await press();
  expect(say).not.toHaveBeenCalled();
  expect(button()).toBeVisible();
});
it('opens one sheet for a double press and can share again', async () => {
  let close: () => void = () => {};
  const share = sharing(() => new Promise((resolve) => (close = resolve)));
  show();
  await settle();
  fireEvent.click(button());
  fireEvent.click(button());
  expect(share).toHaveBeenCalledOnce();
  close();
  await settle();
  fireEvent.click(button());
  expect(share).toHaveBeenCalledTimes(2);
});
it('has the two buttons of the window without a share sheet', async () => {
  vi.stubGlobal('navigator', {});
  show();
  await settle();
  expect(screen.queryByRole('button', { name: '공유하기' })).toBeNull();
  expect(button('이미지 저장')).toBeVisible();
  expect(button('링크 복사')).toBeVisible();
});
it('changes to the two buttons when the sheet fails, with the focus', async () => {
  sharing(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
  show();
  await settle();
  await press();
  expect(screen.queryByRole('button', { name: '공유하기' })).toBeNull();
  expect(button('이미지 저장')).toHaveFocus();
  expect(button('링크 복사')).toBeVisible();
});
it.each([
  ['a desktop', 1280, ['이미지 저장', '링크 복사']],
  ['a tablet', 1279, ['공유하기']],
  ['the narrowest tablet', 768, ['공유하기']],
])('stands beside the description of %s', async (_, width, names) => {
  sharing();
  stubViewport(width, 800);
  render(<ShareLinks result={parseSixtyResult(sixtyRecord())} say={vi.fn()} />);
  await settle();
  expect(screen.getAllByRole('button').map((node) => node.textContent)).toEqual(
    names,
  );
});
it('has both ways beside the description when the sheet fails', async () => {
  sharing(() => Promise.reject(new Error('no')));
  stubViewport(1024, 768);
  render(<ShareLinks result={parseSixtyResult(sixtyRecord())} say={vi.fn()} />);
  await settle();
  await press();
  expect(button('이미지 저장')).toHaveFocus();
  expect(button('링크 복사')).toBeVisible();
});
it('keeps the focus on what shares when a large tablet turns', async () => {
  sharing();
  const view = stubViewport(1366, 1024);
  render(
    <>
      <ShareLinks result={parseSixtyResult(sixtyRecord())} say={vi.fn()} />
      <button>다른 버튼</button>
    </>,
  );
  await settle();
  button('링크 복사').focus();
  view.resize(1024, 1366);
  expect(button()).toHaveFocus();
  view.resize(1366, 1024);
  expect(button('이미지 저장')).toHaveFocus();
  // It takes no focus that was not there.
  button('다른 버튼').focus();
  view.resize(1024, 1366);
  expect(button('다른 버튼')).toHaveFocus();
  button('다른 버튼').blur();
  view.resize(1366, 1024);
  expect(document.body).toHaveFocus();
});
