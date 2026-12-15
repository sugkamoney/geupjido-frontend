import type { Grade } from './grade';

/**
 * 급지 숫자 규칙 (기획 11/29, 디자인 답 1-2): 소수 둘째 자리부터 버린 한 자리
 * 값으로 보여 주고, 색 구간도 그 값으로 정한다 (1.97 → `1.9`, 1급지 색).
 * 앱의 모든 급지 표시는 이 파일을 거친다.
 */
export function truncateTier(value: number) {
  // 1e-9: 4.1 * 10 = 40.99… 같은 부동소수 오차로 한 칸 내려가지 않게 한다.
  return Math.floor(value * 10 + 1e-9) / 10;
}

export function formatTier(value: number) {
  return truncateTier(value).toFixed(1);
}

/** 표시값의 정수부. 1~5 밖이거나 값이 없으면 색 구간이 없다. */
export function tierGrade(value: number | null | undefined): Grade | undefined {
  if (value === null || value === undefined) return undefined;
  const band = Math.floor(truncateTier(value));
  return band >= 1 && band <= 5 ? (band as Grade) : undefined;
}
