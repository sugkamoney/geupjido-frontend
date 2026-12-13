// 유즈케이스 스위트는 로컬 백엔드(http://localhost:8080)에만 붙는다.
// 꺼져 있으면 테스트마다 timeout을 기다리지 않고 바로 이유를 알리고 멈춘다.
export const BACKEND_URL = 'http://localhost:8080';

export default async function globalSetup() {
  if (process.env.QA_SKIP_BACKEND_CHECK === '1') return;
  let ok: boolean;
  try {
    const res = await fetch(`${BACKEND_URL}/actuator/health`, {
      signal: AbortSignal.timeout(5_000),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  if (!ok)
    throw new Error(
      '로컬 백엔드가 꺼져 있습니다. pnpm qa:backend:up 후 다시 실행하세요.',
    );
}
