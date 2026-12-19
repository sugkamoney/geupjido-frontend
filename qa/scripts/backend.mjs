// 사용: pnpm qa:backend:up | qa:backend:reset | qa:backend:wipe | qa:backend:down
// GJD_BACKEND_DIR의 백엔드 저장소(이 저장소 밖 clone)가 제공하는 격리 E2E 환경(compose.e2e.yml)을
// 실행·제어만 한다. 백엔드 파일은 바꾸지 않는다.
//   up    : compose.e2e.yml up -d --build --wait → health 확인 → 백엔드 커밋 기록
//   reset : POST /__e2e/reset (게임·투표·집계·제어 시각 초기화, 고정 시드는 유지)
//   wipe  : E2E 프로젝트 볼륨 삭제 후 다시 up (시드 SQL이 바뀌었을 때)
//   down  : E2E 프로젝트 컨테이너만 정지
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const COMPOSE_FILE = 'compose.e2e.yml';
export const COMPOSE_PROJECT = 'geupjido-e2e';
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const LOCK_FILE = fileURLToPath(
  new URL('../sources.lock.json', import.meta.url),
);

/** 격리 E2E API 주소. 백엔드 compose와 같은 E2E_API_PORT(기본 18080)를 쓴다. */
export function apiBaseUrl(env = process.env) {
  return `http://localhost:${env.E2E_API_PORT || 18080}`;
}

export function resolveBackendDir(env = process.env, repoRoot = REPO_ROOT) {
  const dir = env.GJD_BACKEND_DIR;
  if (!dir)
    throw new Error('GJD_BACKEND_DIR에 백엔드 저장소 경로를 지정하세요.');
  const abs = resolve(dir);
  const rel = relative(resolve(repoRoot), abs);
  if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel)))
    throw new Error(
      'GJD_BACKEND_DIR은 이 저장소 밖의 백엔드 clone이어야 합니다.',
    );
  return abs;
}

const BACKEND_REMOTE = /[/:]sugkamoney\/geupjido-backend(\.git)?$/;

/** docker 명령 전에 대상이 compose.e2e.yml이 있는 geupjido-backend clone인지 확인한다. */
export function assertBackendRepo(
  dir,
  {
    remoteUrl = () =>
      execFileSync('git', ['-C', dir, 'remote', 'get-url', 'origin'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    hasComposeFile = () => existsSync(resolve(dir, COMPOSE_FILE)),
  } = {},
) {
  let url;
  try {
    url = remoteUrl();
  } catch {
    url = '';
  }
  if (!BACKEND_REMOTE.test(url))
    throw new Error(
      `${dir}는 sugkamoney/geupjido-backend clone이 아닙니다(origin: ${url || '없음'}). GJD_BACKEND_DIR을 확인하세요.`,
    );
  if (!hasComposeFile())
    throw new Error(
      `${dir}에 ${COMPOSE_FILE}이 없습니다. 백엔드 clone을 main으로 갱신하세요.`,
    );
}

/** 항상 E2E compose 파일과 프로젝트만 대상으로 한다(기존 compose.yml 컨테이너·볼륨은 건드리지 않음). */
export function composeArgs(...args) {
  return ['-f', COMPOSE_FILE, '-p', COMPOSE_PROJECT, ...args];
}

export async function waitForHealth({
  url,
  fetchImpl = fetch,
  timeoutMs = 300_000,
  intervalMs = 2_000,
}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetchImpl(url);
      if (res.ok) return;
    } catch {
      // 아직 뜨는 중
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(
    `백엔드 health(${url})가 ${timeoutMs / 1000}초 안에 200이 되지 않았습니다.`,
  );
}

/** 격리 인스턴스의 게임·투표·집계·제어 시각을 초기화한다. 고정 시드 6권역·22단지는 유지된다. */
export async function resetBackend({
  baseUrl = apiBaseUrl(),
  fetchImpl = fetch,
} = {}) {
  let res;
  try {
    res = await fetchImpl(`${baseUrl}/__e2e/reset`, { method: 'POST' });
  } catch {
    throw new Error(
      `${baseUrl}에 격리 E2E 백엔드가 없습니다. pnpm qa:backend:up 후 다시 실행하세요.`,
    );
  }
  if (!res.ok)
    throw new Error(
      `POST /__e2e/reset이 ${res.status}로 실패했습니다. ${baseUrl}가 e2e 프로필 인스턴스인지 확인하세요.`,
    );
  return res.json();
}

export async function recordBackendVersion(lockFile, sha, startedAt) {
  let lock = {};
  try {
    lock = JSON.parse(await readFile(lockFile, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  // 같은 커밋으로 다시 띄울 때마다 커밋된 lock 파일이 바뀌지 않게, 커밋이 바뀔 때만 쓴다.
  if (lock.backend?.sha === sha) return;
  lock.backend = { sha, startedAt };
  await writeFile(lockFile, `${JSON.stringify(lock, null, 2)}\n`);
}

/** Docker Desktop의 `docker compose` 플러그인이 없으면 standalone `docker-compose`를 쓴다. */
function composeBinary() {
  try {
    execFileSync('docker', ['compose', 'version'], { stdio: 'ignore' });
    return ['docker', ['compose']];
  } catch {
    return ['docker-compose', []];
  }
}

function compose(dir, ...args) {
  const [bin, prefix] = composeBinary();
  execFileSync(bin, [...prefix, ...composeArgs(...args)], {
    cwd: dir,
    stdio: 'inherit',
  });
}

async function up(dir) {
  compose(dir, 'up', '-d', '--build', '--wait');
  const baseUrl = apiBaseUrl();
  await waitForHealth({ url: `${baseUrl}/actuator/health` });
  const sha = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  await recordBackendVersion(LOCK_FILE, sha, new Date().toISOString());
  console.log(`격리 E2E 백엔드 실행 중 (${sha.slice(0, 7)}), ${baseUrl}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  try {
    if (cmd === 'reset') {
      const r = await resetBackend();
      console.log(
        `초기화 완료: 시드 ${r.fixtureZoneCount}권역·${r.fixtureComplexCount}단지`,
      );
    } else {
      const dir = resolveBackendDir();
      assertBackendRepo(dir);
      if (cmd === 'up') await up(dir);
      else if (cmd === 'down') compose(dir, 'down');
      else if (cmd === 'wipe') {
        compose(dir, 'down', '--volumes');
        await up(dir);
      } else throw new Error('사용법: backend.mjs up|reset|wipe|down');
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
