# qa — 유즈케이스 자동 QA

디자인(Figma)·백엔드 문서/OpenAPI·프런트 SDD에서 뽑은 유즈케이스를 실제 백엔드에 붙는 E2E로 실행한다.
설계: [docs/superpowers/specs/2026-12-12-auto-qa-design.md](../docs/superpowers/specs/2026-12-12-auto-qa-design.md)

## 폴더

- `catalog/<feature>.yaml` — 유즈케이스 카탈로그. 사람이 `status: approved`로 바꾼 항목만 테스트가 된다.
- `sources.yaml` — 기능별 Figma 노드 범위.
- `sources.lock.json` — 추출·실행 당시 소스 버전(Figma 추출 시각, 백엔드·프런트 커밋).
- `scripts/` — 검증·보고·로컬 백엔드 스크립트.
- `report/latest.md` — 최근 실행 보고서. 실행할 때마다 다시 만들므로 커밋하지 않는다(`.gitignore`).

## 명령

```bash
pnpm qa:validate   # 카탈로그 형식 검사
pnpm qa:e2e        # 유즈케이스 E2E 실행 (격리 E2E 백엔드 필요)
pnpm qa:report     # 결과와 카탈로그를 합쳐 report/latest.md 작성
```

## 로컬 백엔드

유즈케이스 E2E는 백엔드가 제공하는 **격리 E2E 환경**(백엔드 저장소 `compose.e2e.yml`, 프로젝트 `geupjido-e2e`)에 붙는다.
PostGIS·Redis·API가 모두 Docker로 뜨고 API만 `http://localhost:18080`에 열린다. 공유 개발 서버·외부 API 키를 쓰지 않는다.
포트를 바꾸려면 `.env.local`(또는 셸)에 `E2E_API_PORT`를 둔다. `qa:backend:*`와 `qa:e2e` 모두 `.env.local`을 읽으므로 같은 포트를 쓴다(셸 값 우선).

```bash
git clone https://github.com/sugkamoney/geupjido-backend.git ~/somewhere/geupjido-backend-e2e  # 이 저장소 밖, 수정하지 않음
# .env.local 에 GJD_BACKEND_DIR=<그 절대 경로>
pnpm qa:backend:up      # compose.e2e.yml up -d --build --wait, health 확인, 백엔드 커밋을 sources.lock.json에 기록
pnpm qa:backend:reset   # POST /__e2e/reset: 게임·투표·집계·제어 시각 초기화(고정 시드 유지)
pnpm qa:backend:wipe    # E2E 볼륨 삭제 후 다시 up (백엔드 시드 SQL이 바뀌었을 때)
pnpm qa:backend:down    # E2E 프로젝트 컨테이너만 정지
```

`docker compose` 플러그인이 없으면 standalone `docker-compose`를 쓴다.
고정 시드(가상 권역 6곳·단지 22곳)와 제어 API(`/__e2e/*`)는 백엔드 문서
`docs/architecture/worldcup-e2e-fixture.md`, `worldcup-e2e-control-api.md`가 원본이다.
2026-12-13 조사(빈 DB에 적재 경로 없음)는 백엔드 #245·#246·#250으로 해결됐다.
