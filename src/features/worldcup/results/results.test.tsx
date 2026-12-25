import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { sixtyRecord, thirtyRecord } from '../api/test-data';
import { parseSixtyResult, parseThirtyResult } from '../api/validation';
import type { Metric, PersonalityType, ThirtyResult } from '../api/contracts';
import { PERSONALITY } from './personality';
import { SixtyResultCard } from './sixty-result';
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

const types: [PersonalityType, string, string, [string, string]][] = [
  [
    'LOCATION',
    '입지 근본파',
    '단지가 오래되거나 작아도 급지가 높은 쪽을 자주 골랐어요. 집은 결국 위치라고 생각하는 유형이에요.',
    ['집은 결국 위치라고 생각하는 유형!', '단지보다 급지가 높은 쪽을 골랐어요'],
  ],
  [
    'NEW_BUILD',
    '신축 개척파',
    '같은 권역이면 더 최근에 지은 단지를 자주 골랐어요. 오래 살 집이라면 새 집이 먼저인 유형이에요.',
    ['새 집이 먼저죠!', '같은 권역이면 최근에 지은 단지를 골랐어요'],
  ],
  [
    'LARGE_COMPLEX',
    '대단지 안정파',
    '같은 권역이면 세대수가 많은 단지를 자주 골랐어요. 큰 단지가 주는 안정감을 중요하게 보는 유형이에요.',
    ['큰 단지가 든든하죠!', '같은 권역이면 세대수가 많은 쪽을 골랐어요'],
  ],
  [
    'HIDDEN_VALUE',
    '숨은 가치 발굴파',
    '같은 권역이면 넓이당 가격이 낮은 단지를 자주 골랐어요. 같은 값에 더 실속 있는 집을 찾는 유형이에요.',
    ['같은 값이면 실속이죠!', '같은 권역이면 넓이당 가격이 낮은 쪽을 골랐어요'],
  ],
  [
    'SEOUL',
    '서울 중심파',
    '서울과 경기, 인천 단지가 붙으면 서울 쪽을 자주 골랐어요. 생활의 중심은 서울이라고 보는 유형이에요.',
    ['생활의 중심은 서울이죠!', '서울과 경기, 인천 중 서울 쪽을 골랐어요'],
  ],
  [
    'METRO_AREA',
    '수도권 생활권파',
    '서울과 경기, 인천 단지가 붙으면 경기, 인천 쪽을 자주 골랐어요. 서울 밖에서도 살기 좋은 곳을 찾는 유형이에요.',
    [
      '서울 밖에도 살기 좋은 곳이 많죠!',
      '서울과 경기, 인천 중 경기, 인천 쪽을 골랐어요',
    ],
  ],
];
const sixty = (overrides: Parameters<typeof sixtyRecord>[0]) =>
  render(<SixtyResultCard result={parseSixtyResult(sixtyRecord(overrides))} />);
it.each(types)('names and explains the type %s', (type, label, text, share) => {
  sixty({ representativeType: type, representativeLabel: label });
  expect(heading(label)).toBeVisible();
  expect(
    screen.getByText((value) => value.replace('\n', ' ') === text),
  ).toBeVisible();
  expect(PERSONALITY[type].share).toEqual(share);
  expect(document.querySelector('.wcr-art')).toHaveAttribute(
    'src',
    PERSONALITY[type].art,
  );
});
it('gives every type its own art', () => {
  expect(new Set(types.map(([type]) => PERSONALITY[type].art)).size).toBe(6);
});
it.each([
  ['CLEAR', '뚜렷한 경향'],
  ['EARLY', '가장 가까운 유형'],
] as const)('marks how clear the type is: %s', (strength, tag) => {
  sixty({ strength });
  expect(screen.getByText(tag)).toBeVisible();
});
const metric = (name: Metric['metric'], percent: number | null): Metric => ({
  metric: name,
  eligibleRounds: percent === null ? 1 : 10,
  supportingRounds: percent === null ? 1 : Math.round(percent / 10),
  minimumRounds: 5,
  state: percent === null ? 'INSUFFICIENT' : 'READY',
  percent,
});
it('shows the four metrics without a percent sign and says which lack rounds', () => {
  sixty({
    metrics: [
      metric('LOCATION', 62.5),
      metric('NEW_BUILD', 0),
      metric('LARGE_COMPLEX', 100),
      metric('VALUE', null),
    ],
  });
  expect(
    screen
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  ).toEqual([
    ['입지', '63'],
    ['신축', '0'],
    ['대단지', '100'],
    ['가치', '아직 판이 부족해요'],
  ]);
  expect(
    Array.from(
      document.querySelectorAll<HTMLElement>('.wcr-bar'),
      (bar) => bar.querySelector('b')?.style.width,
    ),
  ).toEqual(['62.5%', '0%', '100%', undefined]);
});
it('stands without a type, its tag and its art', () => {
  sixty({
    representativeType: null,
    representativeLabel: null,
    strength: null,
    shareImageAvailable: false,
  });
  expect(heading('오늘은 유형을 계산할 만한 선택이 없어요')).toBeVisible();
  expect(
    screen.getByText('유형을 가를 판이 모자랐어요. 내일 다시 할 수 있어요.'),
  ).toBeVisible();
  expect(screen.queryByText('뚜렷한 경향')).toBeNull();
  expect(screen.queryByText('가장 가까운 유형')).toBeNull();
  expect(document.querySelector('.wcr-art')).toBeNull();
  expect(screen.getAllByRole('term')).toHaveLength(4);
});
