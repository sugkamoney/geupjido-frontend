// @vitest-environment node
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import {
  apiBaseUrl,
  assertBackendRepo,
  composeArgs,
  recordBackendVersion,
  resetBackend,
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

test('apiBaseUrl uses the isolated E2E port 18080 unless E2E_API_PORT is set', () => {
  expect(apiBaseUrl({})).toBe('http://localhost:18080');
  expect(apiBaseUrl({ E2E_API_PORT: '18081' })).toBe('http://localhost:18081');
});

test('composeArgs always targets compose.e2e.yml and the geupjido-e2e project only', () => {
  expect(composeArgs('up', '-d', '--build', '--wait')).toEqual([
    '-f',
    'compose.e2e.yml',
    '-p',
    'geupjido-e2e',
    'up',
    '-d',
    '--build',
    '--wait',
  ]);
});

test('waitForHealth polls the given URL until it returns 200', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (urls.length < 3) throw new Error('ECONNREFUSED');
    return { ok: true };
  };
  await waitForHealth({
    url: 'http://localhost:18080/actuator/health',
    fetchImpl,
    timeoutMs: 1000,
    intervalMs: 1,
  });
  expect(urls).toEqual(Array(3).fill('http://localhost:18080/actuator/health'));
});

test('waitForHealth fails after the timeout', async () => {
  const fetchImpl = async () => ({ ok: false });
  await expect(
    waitForHealth({ url: 'x', fetchImpl, timeoutMs: 20, intervalMs: 5 }),
  ).rejects.toThrow(/health/);
});

test('resetBackend POSTs /__e2e/reset on the isolated instance', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push([url, init.method]);
    return {
      ok: true,
      json: async () => ({ fixtureZoneCount: 6, fixtureComplexCount: 22 }),
    };
  };
  await expect(
    resetBackend({ baseUrl: 'http://localhost:18080', fetchImpl }),
  ).resolves.toEqual({ fixtureZoneCount: 6, fixtureComplexCount: 22 });
  expect(calls).toEqual([['http://localhost:18080/__e2e/reset', 'POST']]);
});

test('resetBackend explains how to start the backend when it is down or not the e2e profile', async () => {
  await expect(
    resetBackend({
      baseUrl: 'http://localhost:18080',
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
    }),
  ).rejects.toThrow(/qa:backend:up/);
  await expect(
    resetBackend({
      baseUrl: 'http://localhost:18080',
      fetchImpl: async () => ({ ok: false, status: 404 }),
    }),
  ).rejects.toThrow(/404/);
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

test('recordBackendVersion leaves the lock untouched when the backend sha is unchanged', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qa-lock-'));
  const lock = join(dir, 'sources.lock.json');
  const before = JSON.stringify({
    backend: { sha: 'def', startedAt: '2026-12-13T00:00:00Z' },
  });
  await writeFile(lock, before);
  await recordBackendVersion(lock, 'def', '2026-12-19T00:00:00Z');
  expect(await readFile(lock, 'utf8')).toBe(before);
});

test('assertBackendRepo accepts a geupjido-backend clone with compose.e2e.yml', () => {
  for (const url of [
    'https://github.com/sugkamoney/geupjido-backend.git',
    'git@github.com:sugkamoney/geupjido-backend.git',
    'https://github.com/sugkamoney/geupjido-backend',
  ])
    expect(() =>
      assertBackendRepo('/be', {
        remoteUrl: () => url,
        hasComposeFile: () => true,
      }),
    ).not.toThrow();
});

test('assertBackendRepo rejects another repository before touching docker', () => {
  expect(() =>
    assertBackendRepo('/other', {
      remoteUrl: () => 'https://github.com/sugkamoney/geupjido-frontend.git',
      hasComposeFile: () => true,
    }),
  ).toThrow(/geupjido-backend/);
  expect(() =>
    assertBackendRepo('/other', {
      remoteUrl: () => 'https://github.com/someone/geupjido-backend-fork.git',
      hasComposeFile: () => true,
    }),
  ).toThrow(/geupjido-backend/);
});

test('assertBackendRepo rejects a folder that is not a git clone or has no compose.e2e.yml', () => {
  expect(() =>
    assertBackendRepo('/x', {
      remoteUrl: () => {
        throw new Error('not a git repository');
      },
      hasComposeFile: () => true,
    }),
  ).toThrow(/geupjido-backend/);
  expect(() =>
    assertBackendRepo('/x', {
      remoteUrl: () => 'https://github.com/sugkamoney/geupjido-backend.git',
      hasComposeFile: () => false,
    }),
  ).toThrow(/compose\.e2e\.yml/);
});
