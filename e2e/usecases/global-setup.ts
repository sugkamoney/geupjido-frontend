import { e2eApiUrl } from './helpers/backend-url';

// 유즈케이스 스위트는 백엔드 격리 E2E 환경(localhost:18080)에만 붙는다.
// 꺼져 있으면 테스트마다 timeout을 기다리지 않고 바로 이유를 알리고 멈춘다.

export default async function globalSetup() {
  if (process.env.QA_SKIP_BACKEND_CHECK === '1') return;
  const E2E_API_URL = e2eApiUrl();
  let ok: boolean;
  try {
    const res = await fetch(`${E2E_API_URL}/actuator/health`, {
      signal: AbortSignal.timeout(5_000),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  if (!ok)
    throw new Error(
      `격리 E2E 백엔드(${E2E_API_URL})가 꺼져 있습니다. pnpm qa:backend:up 후 다시 실행하세요.`,
    );
  // e2e 프로필에만 있는 제어 API로 격리 인스턴스인지 확인한다(공유 서버에 쓰기 요청을 보내지 않기 위해).
  const reset = await fetch(`${E2E_API_URL}/__e2e/reset`, { method: 'POST' });
  if (!reset.ok)
    throw new Error(
      `${E2E_API_URL}/__e2e/reset이 ${reset.status}입니다. e2e 프로필 격리 인스턴스가 아니면 실행하지 않습니다.`,
    );
}
