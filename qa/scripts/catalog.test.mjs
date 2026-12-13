// @vitest-environment node
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadCatalog, validateCatalog } from './catalog.mjs';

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

test('accepts a minimal approved entry', () => {
  expect(validateCatalog([entry()])).toEqual([]);
});

test('rejects an entry without sources', () => {
  expect(validateCatalog([entry({ sources: [] })])[0]).toMatch(
    /UC-WC-001: 출처 없음/,
  );
});

test('rejects bad id format', () => {
  expect(validateCatalog([entry({ id: 'WC-1' })])[0]).toMatch(/id 형식/);
});

test('rejects duplicate ids across files', () => {
  const errs = validateCatalog([
    entry({ file: 'a.yaml' }),
    entry({ file: 'b.yaml' }),
  ]);
  expect(errs.filter((e) => /중복/.test(e))).toHaveLength(2);
});

test('approved entry needs then and no open questions', () => {
  expect(validateCatalog([entry({ then: [] })])[0]).toMatch(
    /승인 항목에 then 없음/,
  );
  expect(validateCatalog([entry({ open_questions: ['?'] })])[0]).toMatch(
    /승인 항목에 열린 질문/,
  );
});

test('draft entry may have empty then and open questions', () => {
  expect(
    validateCatalog([
      entry({ status: 'needs-review', then: [], open_questions: ['?'] }),
    ]),
  ).toEqual([]);
});

test('edge ids extend the parent id and use a known technique', () => {
  const bad = entry({
    edges: [{ id: 'UC-WC-002-E1', technique: 'guess', case: 'x' }],
  });
  expect(validateCatalog([bad]).join('\n')).toMatch(/엣지 id.*UC-WC-001-E/);
  expect(validateCatalog([bad]).join('\n')).toMatch(/technique/);
});

test('rejects unknown status, kind, source key and blocked value', () => {
  expect(validateCatalog([entry({ status: 'done' })]).join()).toMatch(/status/);
  expect(validateCatalog([entry({ kind: 'happy' })]).join()).toMatch(/kind/);
  expect(
    validateCatalog([entry({ sources: [{ code: 'src/x.ts' }] })]).join(),
  ).toMatch(/출처 키/);
  expect(validateCatalog([entry({ blocked: 'later' })]).join()).toMatch(
    /blocked/,
  );
  expect(
    validateCatalog([
      entry({
        edges: [
          { id: 'UC-WC-001-E1', technique: 'time', case: 'c', blocked: 'x' },
        ],
      }),
    ]).join(),
  ).toMatch(/blocked/);
});

test('rejects motion items missing required fields', () => {
  expect(
    validateCatalog([entry({ motion: [{ target: 'toast' }] })]).join(),
  ).toMatch(/motion/);
});

test('error messages are prefixed with file and id', () => {
  expect(validateCatalog([entry({ sources: [] })])[0]).toMatch(
    /^worldcup\.yaml UC-WC-001: /,
  );
});

test('loadCatalog merges files and tags each entry with its file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qa-catalog-'));
  await writeFile(join(dir, 'a.yaml'), '- id: UC-A-001\n  title: a\n');
  await writeFile(join(dir, 'b.yaml'), '- id: UC-B-001\n  title: b\n');
  await writeFile(join(dir, 'note.txt'), 'ignored');
  const entries = await loadCatalog(dir);
  expect(entries.map((e) => [e.file, e.id])).toEqual([
    ['a.yaml', 'UC-A-001'],
    ['b.yaml', 'UC-B-001'],
  ]);
});

test('loadCatalog treats an empty file as no entries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qa-catalog-'));
  await writeFile(join(dir, 'a.yaml'), '');
  expect(await loadCatalog(dir)).toEqual([]);
});

test('an edge may be needs-review with open questions inside an approved entry', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        status: 'needs-review',
        open_questions: ['?'],
      },
    ],
  });
  expect(validateCatalog([e])).toEqual([]);
});

test('edge open questions require edge status needs-review', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        open_questions: ['?'],
      },
    ],
  });
  expect(validateCatalog([e]).join()).toMatch(/엣지 UC-WC-001-E1.*열린 질문/);
});

test('edge status accepts only needs-review or retired', () => {
  const e = entry({
    edges: [
      {
        id: 'UC-WC-001-E1',
        technique: 'motion',
        case: 'c',
        status: 'approved',
      },
    ],
  });
  expect(validateCatalog([e]).join()).toMatch(/엣지 UC-WC-001-E1 status/);
});
