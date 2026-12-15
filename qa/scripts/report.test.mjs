// @vitest-environment node
import { expect, test } from 'vitest';
import { buildReport, collectResults } from './report.mjs';

const entry = (overrides = {}) => ({
  file: 'worldcup.yaml',
  id: 'UC-WC-001',
  title: 't',
  status: 'approved',
  kind: 'main',
  sources: [{ ac: 'worldcup#1' }],
  given: [],
  when: ['w'],
  then: ['t'],
  edges: [],
  motion: [],
  open_questions: [],
  ...overrides,
});

const pwTest = (id, status, results) => ({
  annotations: [{ type: 'uc', description: id }],
  projectName: 'desktop-chromium',
  status,
  results: results ?? [
    { status: status === 'unexpected' ? 'failed' : 'passed' },
  ],
});

const pwJson = (specs, nested = []) => ({
  suites: [{ title: 'a.spec.ts', specs, suites: nested }],
});

const spec = (title, tests) => ({ title, tests });

const passed = (titles = ['t']) => ({ status: 'passed', titles });

test('reports flaky when a retry passed', () => {
  const json = pwJson([
    spec('UC-WC-001 t', [
      pwTest('UC-WC-001', 'flaky', [
        { status: 'failed' },
        { status: 'passed' },
      ]),
    ]),
  ]);
  expect(collectResults(json).get('UC-WC-001').status).toBe('flaky');
});

test('collects tests from nested suites and maps playwright statuses', () => {
  const json = pwJson(
    [spec('UC-WC-001 a', [pwTest('UC-WC-001', 'expected')])],
    [
      {
        title: 'inner',
        specs: [
          spec('UC-WC-002 b', [pwTest('UC-WC-002', 'unexpected')]),
          spec('UC-WC-003 c', [pwTest('UC-WC-003', 'skipped', [])]),
        ],
      },
    ],
  );
  const r = collectResults(json);
  expect(r.get('UC-WC-001')).toEqual({
    status: 'passed',
    titles: ['UC-WC-001 a'],
  });
  expect(r.get('UC-WC-002').status).toBe('failed');
  expect(r.get('UC-WC-003').status).toBe('skipped');
});

test('one failing project makes the id failed', () => {
  const json = pwJson([
    spec('UC-WC-001 t', [
      pwTest('UC-WC-001', 'expected'),
      pwTest('UC-WC-001', 'unexpected'),
    ]),
  ]);
  expect(collectResults(json).get('UC-WC-001').status).toBe('failed');
});

test('ignores tests without a uc annotation', () => {
  const json = pwJson([
    spec('helper', [{ annotations: [], status: 'expected', results: [] }]),
  ]);
  expect(collectResults(json).size).toBe(0);
});

test('all approved tests passing is not failing', () => {
  const r = buildReport([entry()], new Map([['UC-WC-001', passed()]]), {});
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(/통과 1/);
});

test('marks approved main/exception entries without a test as failing', () => {
  const r = buildReport([entry({ kind: 'main' })], new Map(), {});
  expect(r.failing).toBe(true);
  expect(r.markdown).toMatch(/테스트 없음.*UC-WC-001/s);
  const ex = buildReport([entry({ kind: 'exception' })], new Map(), {});
  expect(ex.failing).toBe(true);
});

test('an approved alternate entry without a test is only a warning', () => {
  const r = buildReport([entry({ kind: 'alternate' })], new Map(), {});
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(/경고.*UC-WC-001/s);
});

test('a missing edge test is only a warning', () => {
  const e = entry({
    edges: [{ id: 'UC-WC-001-E1', technique: 'boundary', case: 'c' }],
  });
  const r = buildReport([e], new Map([['UC-WC-001', passed()]]), {});
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(/경고.*UC-WC-001-E1/s);
});

test('a failed test makes the report failing', () => {
  const r = buildReport(
    [entry()],
    new Map([['UC-WC-001', { status: 'failed', titles: ['t'] }]]),
    {},
  );
  expect(r.failing).toBe(true);
  expect(r.markdown).toMatch(/## 실패[\s\S]*UC-WC-001/);
});

test('blocked items show as waiting, not missing', () => {
  const e = entry({
    blocked: 'backend-control',
    edges: [{ id: 'UC-WC-001-E1', technique: 'time', case: 'c' }],
  });
  const e2 = entry({
    id: 'UC-WC-002',
    edges: [
      {
        id: 'UC-WC-002-E1',
        technique: 'time',
        case: 'c',
        blocked: 'backend-control',
      },
    ],
  });
  const r = buildReport([e, e2], new Map([['UC-WC-002', passed()]]), {});
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(
    /## 대기[\s\S]*UC-WC-001[\s\S]*UC-WC-001-E1[\s\S]*UC-WC-002-E1/,
  );
  expect(r.markdown).not.toMatch(/## 테스트 없음/);
});

test('known_issue failures are listed as known defects and still failing', () => {
  const e = entry({ known_issue: 'https://github.com/o/r/issues/9' });
  const r = buildReport(
    [e],
    new Map([['UC-WC-001', { status: 'failed', titles: ['t'] }]]),
    {},
  );
  expect(r.failing).toBe(true);
  expect(r.markdown).toMatch(
    /## 알려진 결함[\s\S]*UC-WC-001[\s\S]*https:\/\/github.com\/o\/r\/issues\/9/,
  );
  expect(r.markdown).not.toMatch(/## 실패\n/);
});

test('flaky passes are listed but not failing', () => {
  const r = buildReport(
    [entry()],
    new Map([['UC-WC-001', { status: 'flaky', titles: ['t'] }]]),
    {},
  );
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(/## 불안정 통과[\s\S]*UC-WC-001/);
});

test('lists tests whose id is not in the catalog as orphans', () => {
  const r = buildReport(
    [entry(), entry({ id: 'UC-WC-002', status: 'draft' })],
    new Map([
      ['UC-WC-001', passed()],
      ['UC-WC-009', passed(['UC-WC-009 x'])],
      ['UC-WC-002', passed(['UC-WC-002 y'])],
    ]),
    {},
  );
  expect(r.markdown).toMatch(
    /## 카탈로그에 없는 테스트[\s\S]*UC-WC-009[\s\S]*UC-WC-002/,
  );
});

test('retired and draft entries are excluded', () => {
  const r = buildReport(
    [entry({ status: 'retired' }), entry({ id: 'UC-WC-002', status: 'draft' })],
    new Map(),
    {},
  );
  expect(r.failing).toBe(false);
  expect(r.markdown).not.toMatch(/## 테스트 없음/);
});

test('lists needs-review entries and open questions', () => {
  const r = buildReport(
    [
      entry({
        status: 'needs-review',
        then: [],
        open_questions: ['디자인과 백엔드가 다름'],
      }),
    ],
    new Map(),
    {},
  );
  expect(r.failing).toBe(false);
  expect(r.markdown).toMatch(
    /## 검토 필요[\s\S]*UC-WC-001[\s\S]*디자인과 백엔드가 다름/,
  );
});

test('prints source versions from the lock file', () => {
  const r = buildReport([entry()], new Map([['UC-WC-001', passed()]]), {
    backendDocs: { repo: 'sugkamoney/geupjido-backend', sha: 'abc1234' },
    frontend: { sha: 'def5678' },
  });
  expect(r.markdown).toMatch(
    /## 소스 버전[\s\S]*backendDocs[\s\S]*abc1234[\s\S]*def5678/,
  );
});

test('needs-review edges are listed for review, not as missing tests', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        status: 'needs-review',
        open_questions: ['평소 문구 출처 없음'],
      },
    ],
  });
  const r = buildReport([e], new Map([['UC-WC-001', passed()]]), {});
  expect(r.markdown).not.toMatch(/## 경고/);
  expect(r.markdown).toMatch(
    /## 검토 필요[\s\S]*UC-WC-001-E1[\s\S]*평소 문구 출처 없음/,
  );
});

test('a test for a needs-review edge is reported as outside the catalog', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        status: 'needs-review',
      },
    ],
  });
  const r = buildReport(
    [e],
    new Map([
      ['UC-WC-001', passed()],
      ['UC-WC-001-E1', passed(['UC-WC-001-E1 x'])],
    ]),
    {},
  );
  expect(r.markdown).toMatch(/## 카탈로그에 없는 테스트[\s\S]*UC-WC-001-E1/);
});

test('a test for a needs-review edge shows the edge status, not the parent status', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        status: 'needs-review',
      },
    ],
  });
  const r = buildReport(
    [e],
    new Map([
      ['UC-WC-001', passed()],
      ['UC-WC-001-E1', passed(['UC-WC-001-E1 x'])],
    ]),
    {},
  );
  expect(r.markdown).toMatch(/UC-WC-001-E1[^\n]*카탈로그 상태 needs-review/);
});
