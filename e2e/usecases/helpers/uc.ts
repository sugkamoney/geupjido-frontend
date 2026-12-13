/** 테스트를 유즈케이스(또는 엣지) ID에 묶는다. 보고 스크립트가 이 annotation으로 결과를 모은다. */
export function uc(id: string): {
  annotation: { type: 'uc'; description: string };
} {
  return { annotation: { type: 'uc', description: id } };
}
