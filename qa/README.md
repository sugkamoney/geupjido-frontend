# qa — 유즈케이스 자동 QA

디자인(Figma)·백엔드 문서/OpenAPI·프런트 SDD에서 뽑은 유즈케이스를 실제 백엔드에 붙는 E2E로 실행한다.
설계: [docs/superpowers/specs/2026-12-12-auto-qa-design.md](../docs/superpowers/specs/2026-12-12-auto-qa-design.md)

## 폴더

- `catalog/<feature>.yaml` — 유즈케이스 카탈로그. 사람이 `status: approved`로 바꾼 항목만 테스트가 된다.
- `sources.yaml` — 기능별 Figma 노드 범위.
- `sources.lock.json` — 추출·실행 당시 소스 버전(Figma 추출 시각, 백엔드·프런트 커밋).
- `scripts/` — 검증·보고·로컬 백엔드 스크립트.
- `report/latest.md` — 최근 실행 보고서.

## 명령

```bash
pnpm qa:validate   # 카탈로그 형식 검사
pnpm qa:e2e        # 유즈케이스 E2E 실행 (로컬 백엔드 필요)
pnpm qa:report     # 결과와 카탈로그를 합쳐 report/latest.md 작성
```
