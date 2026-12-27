import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SIXTY_RESULTS, THIRTY_RESULTS } from './fixture-results';
import { Track } from './track';
import type { TrackResults } from './use-track-results';

afterEach(cleanup);

const show = (done?: number, results: TrackResults = {}) => {
  const { container } = render(<Track done={done} results={results} />);
  const one = (selector: string) =>
    container.querySelector<HTMLElement>(selector)!;
  return {
    container,
    thirty: one('.wct-thirty'),
    sixty: one('.wct-sixty'),
    bars: [...container.querySelectorAll<HTMLElement>('.wct-bar > b')].map(
      (bar) => bar.style.width,
    ),
  };
};

it('starts with two grey houses and the three stops of the day', () => {
  const { thirty, sixty, bars } = show(0);
  expect(thirty).toHaveTextContent(/^%$/);
  expect(thirty).toHaveAttribute('data-house', 'none');
  expect(sixty).toHaveTextContent(/^\?$/);
  expect(sixty).toHaveAttribute('data-house', 'none');
  for (const text of ['1판', '30판 결과', '60판 결과'])
    expect(screen.getByText(text)).toBeVisible();
  expect(bars).toEqual(['0%', '0%']);
  expect(
    screen.getByRole('img', {
      name: '오늘 60판 중 0판을 했어요. 30판 결과는 30판 뒤에, 60판 결과는 60판 뒤에 열려요.',
    }),
  ).toBeVisible();
});
it.each([
  [12, ['40%', '0%']],
  [30, ['100%', '0%']],
  [45, ['100%', '50%']],
  [60, ['100%', '100%']],
])('fills the bars at %i rounds', (done, bars) => {
  expect(show(done).bars).toEqual(bars);
});

describe('after thirty rounds', () => {
  it.each([
    ['r30', 'same'],
    ['r30-mixed', 'both'],
    ['r30-different', 'different'],
  ] as const)('rounds the percent of %s and takes its colour', (key, house) => {
    const { thirty } = show(30, {
      thirty: { ...THIRTY_RESULTS[key], alignedPercent: 69.6 },
    });
    expect(thirty).toHaveTextContent(/^70%$/);
    expect(thirty).toHaveAttribute('data-house', house);
  });
  it('says how many rounds could be compared when they were too few', () => {
    const { thirty } = show(30, { thirty: THIRTY_RESULTS['r30-few'] });
    expect(thirty).toHaveTextContent(/^8판$/);
    expect(thirty).toHaveAttribute('data-house', 'different');
  });
  it('stays grey without the result', () => {
    const { thirty } = show(30);
    expect(thirty).toHaveTextContent(/^%$/);
    expect(thirty).toHaveAttribute('data-house', 'none');
    expect(screen.getByText('30판 결과')).toHaveAttribute('data-on', 'true');
    expect(screen.getByText('60판 결과')).toHaveAttribute('data-on', 'false');
  });
});

describe('after sixty rounds', () => {
  it('shows the art of the type', () => {
    const { sixty } = show(60, { sixty: SIXTY_RESULTS.r60 });
    const art = sixty.querySelector('img')!;
    expect(art).toHaveAttribute('src', '/assets/worldcup/type-location.svg');
    expect([art.width, art.height]).toEqual([56, 48]);
    expect(sixty).toHaveTextContent(/^$/);
    expect(screen.getByRole('img', { name: /입지 근본파/ })).toBeVisible();
  });
  it('stays grey without a type', () => {
    const { sixty } = show(60, { sixty: SIXTY_RESULTS.none });
    expect(sixty).toHaveTextContent(/^\?$/);
    expect(sixty).toHaveAttribute('data-house', 'none');
  });
});

it('hides when the rounds of today are unknown', () => {
  expect(show(undefined).container).toBeEmptyDOMElement();
});
