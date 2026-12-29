import type { SixtyResult } from '../api/contracts';
import { METRIC_LABEL, PERSONALITY } from './personality';

/** The design is 360 × 640; the file is three times that. */
const WIDTH = 360;
const HEIGHT = 640;
const SCALE = 3;
const FAMILY = 'Pretendard, system-ui, sans-serif';
const COPY = {
  title: '오늘의 급지 성향은',
  fewRounds: ['아직 판이', '부족해요'],
  prompt: '두 단지 중 더 살고 싶은 곳 고르기',
  brand: '민심급지도',
} as const;
/** A canvas reads no CSS variables: these are the tokens the design names. */
const COLOR = {
  background: '#f4f5f7',
  surface: '#ffffff',
  line: '#e6e8ec',
  primary: '#16181c',
  secondary: '#5f6570',
  blue: '#0368d2',
};

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
/** Draws the result of a day that has a type as a PNG of 1080 × 1920. */
export async function drawShareImage(result: SixtyResult): Promise<Blob> {
  const type = PERSONALITY[result.representativeType!];
  // A canvas does not wait for a web font by itself, and the font comes in
  // pieces: ask for every letter drawn below.
  const letters = [
    COPY.title,
    type.label,
    ...type.share,
    ...Object.values(METRIC_LABEL),
    ...COPY.fewRounds,
    '0123456789',
    COPY.prompt,
    COPY.brand,
  ].join('');
  await Promise.all(
    [400, 500, 600, 700, 800].map((weight) =>
      document.fonts.load(`${weight} 40px Pretendard`, letters),
    ),
  );
  const [symbol, art] = await Promise.all([
    load('/assets/images/shell-symbol.svg'),
    load(type.art),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SCALE;
  canvas.height = HEIGHT * SCALE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  context.scale(SCALE, SCALE);
  const text = (
    value: string,
    x: number,
    baseline: number,
    size: number,
    weight: number,
    color = COLOR.secondary,
    align: CanvasTextAlign = 'center',
  ) => {
    context.font = `${weight} ${size}px ${FAMILY}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, baseline);
  };
  context.fillStyle = COLOR.background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(symbol, 24, 20.8, 30, 32.1);

  const center = WIDTH / 2;
  text(COPY.title, center, 90, 17, 600);
  const [size, room] = [44, 312];
  context.font = `800 ${size}px ${FAMILY}`;
  const { width } = context.measureText(type.label);
  const fitted = width > room ? Math.floor((size * room) / width) : size;
  text(type.label, center, 141, fitted, 800, COLOR.primary);
  text(type.share[0], center, 177, 15, 400);
  text(type.share[1], center, 199, 15, 400);
  context.drawImage(art, 40, 225, 280, 242);

  context.fillStyle = COLOR.surface;
  context.beginPath();
  context.roundRect(20, 466, 320, 104, 12);
  context.fill();
  result.metrics.forEach(({ metric, percent }, i) => {
    const x = 60 + i * 80;
    if (i) {
      context.fillStyle = COLOR.line;
      context.fillRect(20 + i * 80, 490, 1, 56);
    }
    text(METRIC_LABEL[metric], x, 503, 13, 500);
    if (percent === null) {
      text(COPY.fewRounds[0], x, 526, 12, 500);
      text(COPY.fewRounds[1], x, 542, 12, 500);
    } else {
      const color = i ? COLOR.primary : COLOR.blue;
      text(String(Math.round(percent)), x, 538, 26, 700, color);
    }
  });
  text(COPY.prompt, 24, 617, 12, 500, COLOR.secondary, 'left');
  text(COPY.brand, 336, 618, 14, 700, COLOR.primary, 'right');
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No image'))),
      'image/png',
    ),
  );
}
