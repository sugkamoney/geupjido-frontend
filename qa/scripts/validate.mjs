// 사용: pnpm qa:validate — qa/catalog/*.yaml 형식을 검사한다.
import { fileURLToPath } from 'node:url';
import { loadCatalog, validateCatalog } from './catalog.mjs';

const dir = fileURLToPath(new URL('../catalog', import.meta.url));
const entries = await loadCatalog(dir);
const errors = validateCatalog(entries);
if (errors.length) {
  for (const e of errors) console.error(e);
  console.error(`카탈로그 오류 ${errors.length}건`);
  process.exit(1);
}
console.log(`카탈로그 OK (${entries.length}개)`);
