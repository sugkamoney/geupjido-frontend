import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const native = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
beforeEach(() => {
  draw.mockReset();
  draw.mockResolvedValue(new Blob(['image'], { type: 'image/png' }));
  // jsdom has no modal dialogs.
  native.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  native.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(async () => {
  cleanup();
  // The browser history settles after a sheet is gone.
  await act(() => new Promise<void>((done) => setTimeout(done, 30)));
  vi.unstubAllGlobals();
  delete native.showModal;
  delete native.close;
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
const untyped = {
  representativeType: null,
  representativeLabel: null,
  strength: null,
  shareImageAvailable: false,
} as const;
function show(typed = true, Share = ShareButton) {
  const say = vi.fn();
  render(
    <Share
      result={parseSixtyResult(sixtyRecord(typed ? {} : untyped))}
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
const WAYS = ['이미지 저장', '링크 복사'];
/** Copies to a clipboard that takes it, in a browser with or without `share`. */
function browser(share?: () => Promise<void>) {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', {
    clipboard: { writeText },
    ...(share && { share, canShare: () => true }),
  });
  return writeText;
}
const refused = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
const ways = () =>
  WAYS.filter((name) => screen.queryByRole('button', { name }));

describe.each([
  ['a phone', 390, ShareButton],
  ['a tablet', 1024, ShareLinks],
] as const)('without a share sheet on %s', (_, width, Share) => {
  beforeEach(() => {
    stubViewport(width, 768);
  });
  it.each([
    ['there is none', undefined],
    ['it is refused', refused],
  ])('offers both ways after a press when %s', async (_, share) => {
    browser(share);
    const say = show(true, Share);
    await settle();
    expect(button()).toBeVisible();
    expect(ways()).toEqual([]);
    await press();
    expect(button()).toBeVisible();
    expect(ways()).toEqual(WAYS);
    expect(say).not.toHaveBeenCalled();
  });
  it('offers nothing when the visitor closes the sheet', async () => {
    browser(() => Promise.reject(new DOMException('closed', 'AbortError')));
    show(true, Share);
    await settle();
    await press();
    expect(ways()).toEqual([]);
  });
  it('copies the link and gives the focus back', async () => {
    const writeText = browser();
    const say = show(true, Share);
    await settle();
    await press();
    fireEvent.click(button('링크 복사'));
    await settle();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(LINK.url);
    expect(say.mock.calls).toEqual([['링크를 복사했어요']]);
    expect(ways()).toEqual([]);
    expect(button()).toHaveFocus();
  });
  it('saves the image and gives the focus back', async () => {
    browser();
    URL.createObjectURL = () => 'blob:image';
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const say = show(true, Share);
    await settle();
    await press();
    fireEvent.click(button('이미지 저장'));
    await settle();
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
    expect(say.mock.calls).toEqual([['이미지를 저장했어요']]);
    expect(ways()).toEqual([]);
    expect(button()).toHaveFocus();
  });
  it.each([
    ['there is no sheet', undefined],
    ['the sheet is refused', refused],
  ])('copies the link at once without a type when %s', async (_, share) => {
    const writeText = browser(share);
    const say = show(false, Share);
    await settle();
    await press();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(LINK.url);
    expect(say.mock.calls).toEqual([['링크를 복사했어요']]);
    expect(ways()).toEqual([]);
  });
  it('says so when the link cannot be copied', async () => {
    vi.stubGlobal('navigator', {});
    const say = show(false, Share);
    await settle();
    await press();
    expect(say.mock.calls).toEqual([['이 화면에서는 복사가 막혀 있어요']]);
  });
});
it('offers both ways of a phone in a sheet with a title', async () => {
  browser();
  stubViewport(390, 844);
  show();
  await settle();
  await press();
  expect(screen.getByRole('dialog', { name: '공유하기' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '공유하기' })).toBeVisible();
});
describe('the menu of a tablet', () => {
  let view: ReturnType<typeof stubViewport>;
  const onKeyDown = vi.fn();
  beforeEach(async () => {
    browser();
    onKeyDown.mockClear();
    view = stubViewport(1024, 768);
    render(
      <div onKeyDown={onKeyDown}>
        <ShareLinks result={parseSixtyResult(sixtyRecord())} say={vi.fn()} />
        <button>다른 버튼</button>
      </div>,
    );
    await settle();
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button());
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(ways()).toEqual(WAYS);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('closes with a second press', async () => {
    await userEvent.click(button());
    expect(ways()).toEqual([]);
    await userEvent.click(button());
    expect(ways()).toEqual(WAYS);
  });
  it('closes with a press beside it, which still counts', async () => {
    await userEvent.click(button('다른 버튼'));
    expect(ways()).toEqual([]);
    expect(button('다른 버튼')).toHaveFocus();
  });
  it('closes alone with Escape, which the window does not hear', () => {
    button('링크 복사').focus();
    // `false`: the browser does not close the window either.
    expect(fireEvent.keyDown(button('링크 복사'), { key: 'Escape' })).toBe(
      false,
    );
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(ways()).toEqual([]);
    expect(button()).toHaveFocus();
    expect(fireEvent.keyDown(button(), { key: 'Escape' })).toBe(true);
    expect(onKeyDown).toHaveBeenCalledOnce();
  });
  it('leaves an Escape that ends a composition alone', () => {
    fireEvent.keyDown(button(), { key: 'Escape', isComposing: true });
    expect(ways()).toEqual(WAYS);
  });
  it('becomes the two buttons when the tablet turns to a desktop', () => {
    button('링크 복사').focus();
    view.resize(1366, 1024);
    expect(screen.queryByRole('button', { name: '공유하기' })).toBeNull();
    expect(ways()).toEqual(WAYS);
    expect(button('이미지 저장')).toHaveFocus();
    view.resize(1024, 1366);
    expect(ways()).toEqual([]);
    expect(button()).toHaveFocus();
  });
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
