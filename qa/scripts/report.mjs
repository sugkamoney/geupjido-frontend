// 사용: pnpm qa:report — Playwright JSON 결과와 카탈로그를 합쳐 qa/report/latest.md를 쓴다.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from './catalog.mjs';

const STATUS_MAP = {
  expected: 'passed',
  unexpected: 'failed',
  flaky: 'flaky',
  skipped: 'skipped',
};
const RANK = { failed: 3, flaky: 2, passed: 1, skipped: 0 };

export function collectResults(playwrightJson) {
  const results = new Map();
  const visit = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const status = STATUS_MAP[t.status] ?? 'failed';
        for (const a of t.annotations ?? []) {
          if (a.type !== 'uc' || !a.description) continue;
          const prev = results.get(a.description);
          if (!prev) {
            results.set(a.description, { status, titles: [spec.title] });
            continue;
          }
          if (RANK[status] > RANK[prev.status]) prev.status = status;
          if (!prev.titles.includes(spec.title)) prev.titles.push(spec.title);
        }
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  };
  for (const s of playwrightJson.suites ?? []) visit(s);
  return results;
}

const line = (id, title, extra = '') =>
  `- ${id} ${title}${extra ? ` — ${extra}` : ''}`;

export function buildReport(entries, results, lock) {
  const active = entries.filter((e) => e.status === 'approved');
  const approvedIds = new Set();
  const s = {
    passed: [],
    failed: [],
    known: [],
    missing: [],
    flaky: [],
    skipped: [],
    waiting: [],
    warnings: [],
  };

  const place = (id, title, { blocked, required, knownIssue }) => {
    approvedIds.add(id);
    const r = results.get(id);
    if (!r) {
      if (blocked) s.waiting.push(line(id, title, `blocked: ${blocked}`));
      else if (required) s.missing.push(line(id, title));
      else s.warnings.push(line(id, title, '테스트 없음'));
      return;
    }
    const tests = r.titles.join(', ');
    if (r.status === 'failed') {
      if (knownIssue) s.known.push(line(id, title, `${knownIssue} (${tests})`));
      else s.failed.push(line(id, title, tests));
    } else if (r.status === 'flaky') s.flaky.push(line(id, title, tests));
    else if (r.status === 'skipped') s.skipped.push(line(id, title, tests));
    else s.passed.push(line(id, title));
  };

  for (const e of active) {
    place(e.id, e.title, {
      blocked: e.blocked,
      required: e.kind === 'main' || e.kind === 'exception',
      knownIssue: e.known_issue,
    });
    for (const edge of e.edges ?? []) {
      if (edge.status) continue; // needs-review·retired 엣지는 테스트 대상이 아니다.
      place(edge.id, edge.case, {
        blocked: edge.blocked ?? e.blocked,
        required: false,
        knownIssue: edge.known_issue ?? e.known_issue,
      });
    }
  }

  const statusById = new Map();
  for (const e of entries) {
    statusById.set(e.id, e.status);
    for (const edge of e.edges ?? [])
      statusById.set(edge.id, edge.status ?? e.status);
  }
  const orphans = [...results.entries()]
    .filter(([id]) => !approvedIds.has(id))
    .map(([id, r]) => {
      const st = statusById.get(id);
      return line(
        id,
        r.titles.join(', '),
        st ? `카탈로그 상태 ${st}` : '카탈로그에 없음',
      );
    });

  const live = entries.filter((e) => e.status !== 'retired');
  const review = [
    ...entries
      .filter((e) => e.status === 'needs-review')
      .map((e) => line(e.id, e.title)),
    ...live.flatMap((e) =>
      (e.edges ?? [])
        .filter((edge) => edge.status === 'needs-review')
        .map((edge) => line(edge.id, edge.case)),
    ),
  ];
  const questions = live.flatMap((e) => [
    ...(e.open_questions ?? []).map((q) => `- ${e.id}: ${q}`),
    ...(e.edges ?? [])
      .filter((edge) => edge.status !== 'retired')
      .flatMap((edge) =>
        (edge.open_questions ?? []).map((q) => `- ${edge.id}: ${q}`),
      ),
  ]);

  const versions = Object.entries(lock ?? {}).map(([key, value]) => {
    const detail =
      value && typeof value === 'object'
        ? Object.entries(value)
            .map(([k, v]) => `${k}=${v}`)
            .join(', ')
        : String(value);
    return `- ${key}: ${detail}`;
  });

  const failing =
    s.failed.length > 0 || s.known.length > 0 || s.missing.length > 0;
  const out = ['# 유즈케이스 QA 보고서', ''];
  out.push(
    `결과: ${failing ? '실패' : '통과'}`,
    '',
    `통과 ${s.passed.length} · 실패 ${s.failed.length} · 알려진 결함 ${s.known.length} · ` +
      `불안정 ${s.flaky.length} · 건너뜀 ${s.skipped.length} · 대기 ${s.waiting.length} · ` +
      `테스트 없음 ${s.missing.length}`,
    '',
  );
  const section = (title, items) => {
    if (items.length) out.push(`## ${title}`, '', ...items, '');
  };
  section('실패', s.failed);
  section('알려진 결함', s.known);
  section('테스트 없음', s.missing);
  section('불안정 통과', s.flaky);
  section('건너뜀', s.skipped);
  section('대기', s.waiting);
  section('경고', s.warnings);
  section('카탈로그에 없는 테스트', orphans);
  if (review.length || questions.length) {
    out.push('## 검토 필요', '');
    if (review.length) out.push(...review, '');
    if (questions.length) out.push('### 열린 질문', '', ...questions, '');
  }
  section('소스 버전', versions.length ? versions : ['- (기록 없음)']);
  return { markdown: out.join('\n'), failing };
}

const readJson = async (path, fallback) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw err;
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const qa = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
  const json = await readJson(qa('report/playwright.json'));
  const entries = await loadCatalog(qa('catalog'));
  const lock = await readJson(qa('sources.lock.json'), {});
  const { markdown, failing } = buildReport(
    entries,
    collectResults(json),
    lock,
  );
  await writeFile(qa('report/latest.md'), markdown);
  console.log(`qa/report/latest.md 작성 (${failing ? '실패' : '통과'})`);
  if (failing) process.exit(1);
}
