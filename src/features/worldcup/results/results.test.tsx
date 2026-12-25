import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { thirtyRecord } from '../api/test-data';
import { parseThirtyResult } from '../api/validation';
import type { ThirtyResult } from '../api/contracts';
import { ThirtyResultCard } from './thirty-result';

afterEach(cleanup);

/** A title breaks its lines where the design does. */
const heading = (title: string) =>
  screen.getByRole('heading', {
    name: (name) => name.replace('\n', ' ') === title,
  });
const none = { tendency: null, alignedPercent: null } as const;
const later =
  '60판을 채우면 신축, 대단지, 가치까지 더해 내 급지 감각을 알려 드려요.';
const shapes: [
  string,
  Partial<ThirtyResult>,
  {
    title: string;
    text: string;
    house: [string, string, string];
    cells: [string, string][];
  },
][] = [
  [
    '같은 쪽',
    {
      tendency: 'ALIGNED',
      alignedPercent: 73.9,
      alignedRounds: 17,
      differentRounds: 6,
    },
    {
      title: '급지 순서와 같은 쪽을 주로 골랐어요',
      text: later,
      house: ['result-same', '같게 고른 비율', '74%'],
      cells: [
        ['같게 고른 판', '17판'],
        ['다르게 고른 판', '6판'],
        ['세지 않은 판', '7판'],
      ],
    },
  ],
  [
    // The server decides on the unrounded number.
    '둘 다',
    { tendency: 'MIXED', alignedPercent: 69.6 },
    {
      title: '급지 순서와 같은 쪽도, 다른 쪽도 골랐어요',
      text: later,
      house: ['result-both', '같게 고른 비율', '70%'],
      cells: [
        ['같게 고른 판', '16판'],
        ['다르게 고른 판', '7판'],
        ['세지 않은 판', '7판'],
      ],
    },
  ],
  [
    '다른 쪽',
    {
      tendency: 'DIFFERENT',
      alignedPercent: 0,
      alignedRounds: 0,
      differentRounds: 23,
    },
    {
      title: '급지 순서와 다른 쪽을 주로 골랐어요',
      text: later,
      house: ['result-different', '같게 고른 비율', '0%'],
      cells: [
        ['같게 고른 판', '0판'],
        ['다르게 고른 판', '23판'],
        ['세지 않은 판', '7판'],
      ],
    },
  ],
  [
    '비교한 판 적음',
    {
      ...none,
      state: 'INSUFFICIENT',
      selectedRounds: 23,
      skippedRounds: 7,
      comparableRounds: 8,
      alignedRounds: 5,
      differentRounds: 3,
      sameZoneRounds: 9,
      sameTierRounds: 6,
    },
    {
      title: '아직 선택 성향을 말하기에는 비교한 판이 적어요',
      text: later,
      house: ['result-different', '비교할 수 있었던 판', '8판'],
      cells: [
        ['같은 권역끼리', '9판'],
        ['급지가 같은 판', '6판'],
        ['넘긴 판', '7판'],
      ],
    },
  ],
  [
    '비교할 판 없음',
    {
      ...none,
      state: 'NO_COMPARABLE',
      selectedRounds: 12,
      skippedRounds: 18,
      comparableRounds: 0,
      alignedRounds: 0,
      differentRounds: 0,
      sameZoneRounds: 10,
      sameTierRounds: 2,
    },
    {
      title: '급지 순서와 비교할 수 있는 판이 없어요',
      text: later,
      house: ['result-none', '비교할 수 있었던 판', '0판'],
      cells: [
        ['같은 권역끼리', '10판'],
        ['급지가 같은 판', '2판'],
        ['넘긴 판', '18판'],
      ],
    },
  ],
  [
    '모두 넘김',
    {
      ...none,
      state: 'ALL_SKIPPED',
      selectedRounds: 0,
      skippedRounds: 30,
      comparableRounds: 0,
      alignedRounds: 0,
      differentRounds: 0,
      sameZoneRounds: 0,
    },
    {
      title: '30판을 모두 넘겼어요',
      text: '고른 판이 있어야 결과가 나와요. 마음이 가는 단지가 보이면 골라 보세요.',
      house: ['result-none', '고른 판', '0판'],
      cells: [
        ['고른 판', '0판'],
        ['넘긴 판', '30판'],
        ['오늘 남은 판', '30판'],
      ],
    },
  ],
];
it.each(shapes)('draws the thirty-round result: %s', (_, overrides, want) => {
  render(
    <ThirtyResultCard
      result={parseThirtyResult(
        thirtyRecord({ headline: '서버 문구는 쓰지 않음', ...overrides }),
      )}
      remaining={30}
    />,
  );
  expect(heading(want.title)).toBeVisible();
  expect(screen.getByText(want.text)).toBeVisible();
  const house = document.querySelector('.wcr-house')!;
  expect(house.querySelector('img')).toHaveAttribute(
    'src',
    `/assets/worldcup/${want.house[0]}.svg`,
  );
  expect(house).toHaveTextContent(want.house[1] + want.house[2]);
  expect(
    screen
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  ).toEqual(want.cells);
  expect(screen.queryByText('서버 문구는 쓰지 않음')).toBeNull();
});
