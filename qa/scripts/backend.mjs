// 사용: pnpm qa:backend:up | qa:backend:reset | qa:backend:down
// GJD_BACKEND_DIR의 백엔드 저장소(이 저장소 밖 clone)를 로컬로 띄운다. 백엔드 파일은 바꾸지 않는다.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, openSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HEALTH_URL = 'http://localhost:8080/actuator/health';
const qa = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PID_FILE = qa('.backend.pid');
const LOG_FILE = qa('.backend.log');
const LOCK_FILE = qa('sources.lock.json');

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

export async function waitForHealth({
  fetchImpl = fetch,
  timeoutMs = 180_000,
  intervalMs = 2_000,
} = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetchImpl(HEALTH_URL);
      if (res.ok) return;
    } catch {
      // 아직 뜨는 중
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(
    `백엔드 health가 ${timeoutMs / 1000}초 안에 200이 되지 않았습니다.`,
  );
}

const BACKEND_REMOTE = /[/:]sugkamoney\/geupjido-backend(\.git)?$/;

/** compose down -v 같은 파괴적 명령 전에 대상이 geupjido-backend clone인지 확인한다. */
export function assertBackendRepo(
  dir,
  {
    remoteUrl = () =>
      execFileSync('git', ['-C', dir, 'remote', 'get-url', 'origin'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    hasCompose = () => existsSync(resolve(dir, 'compose.yml')),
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
  if (!hasCompose())
    throw new Error(
      `${dir}에 compose.yml이 없습니다. GJD_BACKEND_DIR을 확인하세요.`,
    );
}

// 데몬 없이 실행해야 gradle 프로세스 그룹을 끌 때 그 아래 앱(java)도 함께 꺼진다.
export const BOOT_RUN = ['./gradlew', ['bootRun', '--no-daemon']];

async function healthAnswers(fetchImpl) {
  try {
    return (await fetchImpl(HEALTH_URL)).ok;
  } catch {
    return false;
  }
}

export async function assertPortFree(fetchImpl = fetch) {
  if (await healthAnswers(fetchImpl))
    throw new Error(
      'localhost:8080에서 이미 다른 백엔드가 응답합니다. 끈 뒤 다시 실행하세요.',
    );
}

export async function waitForShutdown({
  fetchImpl = fetch,
  timeoutMs = 30_000,
  intervalMs = 500,
} = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await healthAnswers(fetchImpl))) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(
    `백엔드가 ${timeoutMs / 1000}초 안에 꺼지지 않았습니다. localhost:8080 프로세스를 확인하세요.`,
  );
}

export async function recordBackendVersion(lockFile, sha, startedAt) {
  let lock = {};
  try {
    lock = JSON.parse(await readFile(lockFile, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  lock.backend = { sha, startedAt };
  await writeFile(lockFile, `${JSON.stringify(lock, null, 2)}\n`);
}

const compose = (dir, ...args) =>
  execFileSync('docker', ['compose', ...args], { cwd: dir, stdio: 'inherit' });

async function stopBootRun() {
  if (!existsSync(PID_FILE)) return;
  const pid = Number(await readFile(PID_FILE, 'utf8'));
  try {
    process.kill(-pid, 'SIGTERM'); // gradle과 그 아래 java까지 프로세스 그룹으로 끈다.
  } catch (err) {
    if (err.code !== 'ESRCH') throw err;
  }
  await rm(PID_FILE, { force: true });
  await waitForShutdown();
}

async function up(dir) {
  if (existsSync(PID_FILE))
    throw new Error(
      '이미 실행 중입니다(qa/.backend.pid). pnpm qa:backend:down 후 다시 실행하세요.',
    );
  await assertPortFree();
  compose(dir, 'up', '-d', '--wait');
  const log = openSync(LOG_FILE, 'w');
  const child = spawn(BOOT_RUN[0], BOOT_RUN[1], {
    cwd: dir,
    detached: true,
    stdio: ['ignore', log, log],
    env: { ...process.env, SPRING_PROFILES_ACTIVE: 'local' },
  });
  child.unref();
  await writeFile(PID_FILE, String(child.pid));
  await waitForHealth();
  const sha = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  await recordBackendVersion(LOCK_FILE, sha, new Date().toISOString());
  console.log(
    `로컬 백엔드 실행 중 (${sha.slice(0, 7)}), 로그: qa/.backend.log`,
  );
}

async function down(dir, { volumes = false } = {}) {
  await stopBootRun();
  compose(dir, 'down', ...(volumes ? ['-v'] : []));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  try {
    const dir = resolveBackendDir();
    assertBackendRepo(dir);
    if (cmd === 'up') await up(dir);
    else if (cmd === 'down') await down(dir);
    else if (cmd === 'reset') {
      await down(dir, { volumes: true });
      await up(dir);
    } else throw new Error('사용법: backend.mjs up|reset|down');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
