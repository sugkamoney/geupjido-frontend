import type { Metric, PersonalityType } from '../api/contracts';

/** What the six types of the sixty-round result say, on screen and shared. */
export const PERSONALITY: Record<
  PersonalityType,
  {
    label: string;
    /** What m of n rounds showed on two lines, then what it means on a third. */
    description: (n: number, m: number) => string;
    /** The two lines under the name in the saved image. */
    share: [string, string];
    /** 218 × 188. */
    art: string;
  }
> = {
  LOCATION: {
    label: '입지 근본파',
    description: (n, m) =>
      `더 오래되거나 작거나 가격이 높은 단지여도\n${n}판 중 ${m}판에서 급지가 높은 쪽을 골랐어요.\n집은 결국 위치라고 생각하는 유형이에요.`,
    share: [
      '집은 결국 위치라고 생각하는 유형!',
      '단지보다 급지가 높은 쪽을 골랐어요',
    ],
    art: '/assets/worldcup/type-location.svg',
  },
  NEW_BUILD: {
    label: '신축 개척파',
    description: (n, m) =>
      `같은 권역에서 연식이 5년 이상 차이 난\n${n}판 중 ${m}판에서 더 새 단지를 골랐어요.\n오래 살 집이라면 새 집이 먼저인 유형이에요.`,
    share: ['새 집이 먼저죠!', '같은 권역이면 최근에 지은 단지를 골랐어요'],
    art: '/assets/worldcup/type-new-build.svg',
  },
  LARGE_COMPLEX: {
    label: '대단지 안정파',
    description: (n, m) =>
      `같은 권역에서 500세대 이상 차이 난\n${n}판 중 ${m}판에서 세대수가 더 많은 단지를 골랐어요.\n큰 단지가 주는 안정감을 중요하게 보는 유형이에요.`,
    share: ['큰 단지가 든든하죠!', '같은 권역이면 세대수가 많은 쪽을 골랐어요'],
    art: '/assets/worldcup/type-large-complex.svg',
  },
  HIDDEN_VALUE: {
    label: '숨은 가치 발굴파',
    description: (n, m) =>
      `같은 권역에서 넓이당 가격이 20% 이상 차이 난\n${n}판 중 ${m}판에서 가격이 더 낮은 단지를 골랐어요.\n같은 값에 더 실속 있는 집을 찾는 유형이에요.`,
    share: [
      '같은 값이면 실속이죠!',
      '같은 권역이면 넓이당 가격이 낮은 쪽을 골랐어요',
    ],
    art: '/assets/worldcup/type-hidden-value.svg',
  },
  SEOUL: {
    label: '서울 중심파',
    description: (n, m) =>
      `서울과 경기, 인천 단지가 만난\n${n}판 중 ${m}판에서 서울 쪽을 골랐어요.\n생활의 중심은 서울이라고 보는 유형이에요.`,
    share: [
      '생활의 중심은 서울이죠!',
      '서울과 경기, 인천 중 서울 쪽을 골랐어요',
    ],
    art: '/assets/worldcup/type-seoul.svg',
  },
  METRO_AREA: {
    label: '수도권 생활권파',
    description: (n, m) =>
      `서울과 경기, 인천 단지가 만난\n${n}판 중 ${m}판에서 경기, 인천 쪽을 골랐어요.\n서울 밖에서도 살기 좋은 곳을 찾는 유형이에요.`,
    share: [
      '서울 밖에도 살기 좋은 곳이 많죠!',
      '서울과 경기, 인천 중 경기, 인천 쪽을 골랐어요',
    ],
    art: '/assets/worldcup/type-metro-area.svg',
  },
};
export const METRIC_LABEL: Record<Metric['metric'], string> = {
  LOCATION: '입지',
  NEW_BUILD: '신축',
  LARGE_COMPLEX: '대단지',
  VALUE: '가치',
};
