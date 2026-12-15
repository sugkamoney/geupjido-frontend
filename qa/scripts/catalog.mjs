// 유즈케이스 카탈로그(qa/catalog/*.yaml) 읽기와 형식 검증.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';

export const STATUSES = ['draft', 'approved', 'needs-review', 'retired'];
// 엣지는 부모 상태를 따르고, 부모와 따로 검토하거나 폐기할 때만 status를 둔다.
export const EDGE_STATUSES = ['needs-review', 'retired'];
export const KINDS = ['main', 'alternate', 'exception', 'edge'];
export const SOURCE_KEYS = ['figma', 'api', 'be-doc', 'ac', 'fe-doc'];
export const TECHNIQUES = [
  'boundary',
  'state',
  'network',
  'time',
  'motion',
  'combo',
];
export const BLOCKED = ['backend-control'];
export const SMOKE = ['read-only'];
const ID_RE = /^UC-[A-Z]+-\d{3}$/;
const MOTION_FIELDS = ['target', 'property', 'expected', 'tolerance', 'source'];

export async function loadCatalog(dir) {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.yaml')).sort();
  const entries = [];
  for (const name of names) {
    const doc = parse(await readFile(join(dir, name), 'utf8'));
    if (doc == null) continue;
    if (!Array.isArray(doc)) throw new Error(`${name}: 최상위가 배열이 아님`);
    for (const item of doc) entries.push({ ...item, file: name });
  }
  return entries;
}

const list = (v) => (Array.isArray(v) ? v : []);

export function validateCatalog(entries) {
  const errors = [];
  const idFiles = new Map();
  for (const e of entries) {
    const key = e.id ?? '';
    idFiles.set(key, [...(idFiles.get(key) ?? []), e.file]);
  }

  for (const e of entries) {
    const err = (msg) => errors.push(`${e.file} ${e.id}: ${msg}`);
    if (typeof e.id !== 'string' || !ID_RE.test(e.id))
      err(`id 형식이 UC-<기능>-<세 자리>가 아님`);
    if (idFiles.get(e.id ?? '').length > 1)
      err(`id 중복 (${idFiles.get(e.id ?? '').join(', ')})`);
    if (!e.title) err('title 없음');
    if (!STATUSES.includes(e.status)) err(`status 값 오류: ${e.status}`);
    if (!KINDS.includes(e.kind)) err(`kind 값 오류: ${e.kind}`);

    const sources = list(e.sources);
    if (sources.length === 0) err('출처 없음');
    for (const s of sources) {
      const keys = s && typeof s === 'object' ? Object.keys(s) : [];
      if (keys.length !== 1 || !SOURCE_KEYS.includes(keys[0]))
        err(`출처 키 오류: ${JSON.stringify(s)}`);
    }

    if (e.status === 'approved') {
      if (list(e.then).length === 0) err('승인 항목에 then 없음');
      if (list(e.open_questions).length > 0)
        err('승인 항목에 열린 질문이 남아 있음');
    }
    if (e.blocked !== undefined && !BLOCKED.includes(e.blocked))
      err(`blocked 값 오류: ${e.blocked}`);
    if (e.smoke !== undefined && !SMOKE.includes(e.smoke))
      err(`smoke 값 오류: ${e.smoke}`);

    const edgeRe = new RegExp(`^${e.id}-E\\d+$`);
    for (const edge of list(e.edges)) {
      if (typeof edge?.id !== 'string' || !edgeRe.test(edge.id))
        err(`엣지 id ${edge?.id}는 ${e.id}-E<번호> 형식이어야 함`);
      if (!TECHNIQUES.includes(edge?.technique))
        err(`엣지 ${edge?.id} technique 값 오류: ${edge?.technique}`);
      if (!edge?.case) err(`엣지 ${edge?.id} case 없음`);
      if (edge?.status !== undefined && !EDGE_STATUSES.includes(edge.status))
        err(`엣지 ${edge.id} status 값 오류: ${edge.status}`);
      if (
        list(edge?.open_questions).length > 0 &&
        edge.status !== 'needs-review'
      )
        err(`엣지 ${edge.id}에 열린 질문이 있으면 status: needs-review여야 함`);
      if (edge?.blocked !== undefined && !BLOCKED.includes(edge.blocked))
        err(`엣지 ${edge.id} blocked 값 오류: ${edge.blocked}`);
    }

    for (const m of list(e.motion)) {
      const missing = MOTION_FIELDS.filter((f) => m?.[f] === undefined);
      if (missing.length) err(`motion 항목에 ${missing.join(', ')} 없음`);
    }
  }
  return errors;
}
