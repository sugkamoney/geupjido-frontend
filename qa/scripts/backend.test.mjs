// @vitest-environment node
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import {
  recordBackendVersion,
  resolveBackendDir,
  waitForHealth,
} from './backend.mjs';

test('requires GJD_BACKEND_DIR', () => {
  expect(() => resolveBackendDir({})).toThrow(
    'GJD_BACKEND_DIR에 백엔드 저장소 경로를 지정하세요.',
  );
});

test('rejects a GJD_BACKEND_DIR inside this repository', () => {
  expect(() =>
    resolveBackendDir({ GJD_BACKEND_DIR: '/repo/backend' }, '/repo'),
  ).toThrow(/저장소 밖/);
});

test('accepts an absolute path outside the repository', () => {
  expect(resolveBackendDir({ GJD_BACKEND_DIR: '/elsewhere/be' }, '/repo')).toBe(
    '/elsewhere/be',
  );
});

test('waitForHealth resolves once health returns 200', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls < 3) throw new Error('ECONNREFUSED');
    return { ok: true };
  };
  await waitForHealth({ fetchImpl, timeoutMs: 1000, intervalMs: 1 });
  expect(calls).toBe(3);
});

test('waitForHealth fails after the timeout', async () => {
  const fetchImpl = async () => ({ ok: false });
  await expect(
    waitForHealth({ fetchImpl, timeoutMs: 20, intervalMs: 5 }),
  ).rejects.toThrow(/health/);
});

test('recordBackendVersion keeps other lock keys and writes backend sha', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qa-lock-'));
  const lock = join(dir, 'sources.lock.json');
  await writeFile(lock, JSON.stringify({ frontend: { sha: 'abc' } }));
  await recordBackendVersion(lock, 'def', '2026-12-13T00:00:00Z');
  expect(JSON.parse(await readFile(lock, 'utf8'))).toEqual({
    frontend: { sha: 'abc' },
    backend: { sha: 'def', startedAt: '2026-12-13T00:00:00Z' },
  });
});

test('bootRun runs without the Gradle daemon so stopping the process group stops the app', async () => {
  const { BOOT_RUN } = await import('./backend.mjs');
  expect(BOOT_RUN).toEqual(['./gradlew', ['bootRun', '--no-daemon']]);
});

test('assertPortFree fails when something already answers health', async () => {
  const { assertPortFree } = await import('./backend.mjs');
  await expect(assertPortFree(async () => ({ ok: true }))).rejects.toThrow(
    /8080/,
  );
  await expect(
    assertPortFree(async () => {
      throw new Error('ECONNREFUSED');
    }),
  ).resolves.toBeUndefined();
});

test('waitForShutdown fails if health keeps answering', async () => {
  const { waitForShutdown } = await import('./backend.mjs');
  await expect(
    waitForShutdown({
      fetchImpl: async () => ({ ok: true }),
      timeoutMs: 20,
      intervalMs: 5,
    }),
  ).rejects.toThrow(/꺼지지/);
  let calls = 0;
  await waitForShutdown({
    fetchImpl: async () => {
      calls += 1;
      if (calls > 2) throw new Error('ECONNREFUSED');
      return { ok: true };
    },
    timeoutMs: 1000,
    intervalMs: 1,
  });
  expect(calls).toBe(3);
});

test('assertBackendRepo accepts a geupjido-backend clone with compose.yml', async () => {
  const { assertBackendRepo } = await import('./backend.mjs');
  for (const url of [
    'https://github.com/sugkamoney/geupjido-backend.git',
    'git@github.com:sugkamoney/geupjido-backend.git',
    'https://github.com/sugkamoney/geupjido-backend',
  ])
    expect(() =>
      assertBackendRepo('/be', {
        remoteUrl: () => url,
        hasCompose: () => true,
      }),
    ).not.toThrow();
});

test('assertBackendRepo rejects another repository before touching docker', async () => {
  const { assertBackendRepo } = await import('./backend.mjs');
  expect(() =>
    assertBackendRepo('/other', {
      remoteUrl: () => 'https://github.com/sugkamoney/geupjido-frontend.git',
      hasCompose: () => true,
    }),
  ).toThrow(/geupjido-backend/);
  expect(() =>
    assertBackendRepo('/other', {
      remoteUrl: () => 'https://github.com/someone/geupjido-backend-fork.git',
      hasCompose: () => true,
    }),
  ).toThrow(/geupjido-backend/);
});

test('assertBackendRepo rejects a folder that is not a git clone or has no compose.yml', async () => {
  const { assertBackendRepo } = await import('./backend.mjs');
  expect(() =>
    assertBackendRepo('/x', {
      remoteUrl: () => {
        throw new Error('not a git repository');
      },
      hasCompose: () => true,
    }),
  ).toThrow(/geupjido-backend/);
  expect(() =>
    assertBackendRepo('/x', {
      remoteUrl: () => 'https://github.com/sugkamoney/geupjido-backend.git',
      hasCompose: () => false,
    }),
  ).toThrow(/compose\.yml/);
});
