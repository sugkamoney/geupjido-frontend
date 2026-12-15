import { existsSync } from 'node:fs';

// 백엔드 격리 E2E 환경(compose.e2e.yml)의 API 주소. 백엔드와 같은 E2E_API_PORT(기본 18080)를 쓴다.
// 공유 개발 서버·운영 API로 바꾸지 않는다: 제어 API(/__e2e/*)와 투표 쓰기가 이 주소로 간다.

let loaded = false;

/**
 * qa:backend:*(node --env-file-if-exists=.env.local)와 같은 값을 보도록 .env.local을 한 번 읽는다.
 * 이미 셸에 있는 값은 덮어쓰지 않는다(process.loadEnvFile 동작).
 */
export function loadLocalEnv(file = '.env.local') {
  if (loaded) return;
  loaded = true;
  if (existsSync(file)) process.loadEnvFile(file);
}

/** import 시점이 아니라 호출 시점에 읽어 .env.local의 E2E_API_PORT가 반영되게 한다. */
export function e2eApiUrl(env: NodeJS.ProcessEnv = process.env) {
  loadLocalEnv();
  return `http://localhost:${env.E2E_API_PORT || 18080}`;
}
