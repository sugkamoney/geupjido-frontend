import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sixtyRecord } from '../api/test-data';
import { parseSixtyResult } from '../api/validation';
import { drawShareImage } from './share-image';

/** Everything drawn, in order. jsdom has no canvas, fonts or image decoding. */
let log: string[];
let fonts: Map<string, string>;
/** The text each weight was loaded for. */
let loaded: Map<string, string>;
let blob: Blob | null;
beforeEach(() => {
  log = [];
  fonts = new Map();
  loaded = new Map();
  blob = new Blob(['png'], { type: 'image/png' });
  const context = {
    font: '',
    scale: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    measureText: (text: string) => ({ width: text.length * 50 }),
    drawImage: (image: { src: string }) => log.push(image.src),
    fillText(text: string) {
      log.push(text);
      fonts.set(text, this.font);
    },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(blob),
  );
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      decode = () => Promise.resolve();
    },
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      load: async (font: string, text: string) => {
        await Promise.resolve();
        const weight = font.split(' ')[0]!;
        log.push(`font ${weight}`);
        loaded.set(weight, text);
      },
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
});

it('draws the type at 1080 × 1920 once every weight is loaded', async () => {
  const result = parseSixtyResult(sixtyRecord());
  await expect(drawShareImage(result)).resolves.toBe(blob);
  const canvas = vi.mocked(HTMLCanvasElement.prototype.getContext).mock
    .contexts[0] as HTMLCanvasElement;
  expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
  expect(log.slice(0, 5)).toEqual(
    [400, 500, 600, 700, 800].map((weight) => `font ${weight}`),
  );
  expect(log.slice(5)).toEqual([
    '/assets/images/shell-symbol.svg',
    '오늘의 급지 성향은',
    '입지 근본파',
    '집은 결국 위치라고 생각하는 유형!',
    '단지보다 급지가 높은 쪽을 골랐어요',
    '/assets/worldcup/type-location.svg',
    '입지',
    '80',
    '신축',
    '63',
    '대단지',
    '0',
    '가치',
    '아직 판이',
    '부족해요',
    '두 단지 중 더 살고 싶은 곳 고르기',
    '민심급지도',
  ]);
});
// The font comes in pieces: a letter nobody asked for is drawn in another font.
it('loads the font for every letter it draws', async () => {
  await drawShareImage(parseSixtyResult(sixtyRecord()));
  expect(fonts.size).toBeGreaterThan(0);
  for (const [text, font] of fonts) {
    const letters = loaded.get(font.split(' ')[0]!) ?? '';
    expect([...text].filter((letter) => !letters.includes(letter))).toEqual([]);
  }
});
it('shrinks a name that does not fit', async () => {
  await drawShareImage(parseSixtyResult(sixtyRecord()));
  expect(fonts.get('입지 근본파')).toContain('800 44px');
  await drawShareImage(
    parseSixtyResult(
      sixtyRecord({
        representativeType: 'HIDDEN_VALUE',
        representativeLabel: '숨은 가치 발굴파',
      }),
    ),
  );
  expect(fonts.get('숨은 가치 발굴파')).toContain('800 30px');
});
it('fails when the browser cannot make the file', async () => {
  blob = null;
  await expect(
    drawShareImage(parseSixtyResult(sixtyRecord())),
  ).rejects.toThrow();
});
