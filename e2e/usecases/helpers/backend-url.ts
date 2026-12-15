// 백엔드 격리 E2E 환경(compose.e2e.yml)의 API 주소. 백엔드와 같은 E2E_API_PORT(기본 18080)를 쓴다.
// 공유 개발 서버·운영 API로 바꾸지 않는다: 제어 API(/__e2e/*)와 투표 쓰기가 이 주소로 간다.
export const E2E_API_URL = `http://localhost:${process.env.E2E_API_PORT || 18080}`;
