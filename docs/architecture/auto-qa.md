# 자동 QA(유즈케이스 E2E) 구조

> 상태: 구조·월드컵 spec 작성, 백엔드 시드 대기로 실행 검증 전 · 버전: 0.2 · 갱신: 2026-12-15

설계: [자동 QA 설계](../superpowers/specs/2026-12-12-auto-qa-design.md) · 계획: [구현 계획](../superpowers/plans/2026-12-12-auto-qa.md) · 결정: [ADR-014](../history/ADR-014-auto-qa-usecase-e2e.md)

## 목적

디자인(Figma)·백엔드 문서/OpenAPI·프런트 SDD에서 출처를 단 유즈케이스를 뽑고, 사람이 승인한 항목만
실제 앱과 실제 백엔드에 붙는 Playwright E2E로 실행한다. 판정은 모델 없이 Playwright가 하고, AI는 카탈로그 초안과
테스트 작성·수리만 한다. 기존 fixture E2E(`e2e/*.spec.ts`, `pnpm test:e2e`)는 프런트 단독 회귀용으로 그대로 둔다.

## 폴더

| 위치 | 역할 |
|---|---|
| `qa/catalog/<feature>.yaml` | 유즈케이스 카탈로그. `status: approved`만 테스트 대상 |
| `qa/sources.yaml` | 기능별 Figma 노드 범위 |
| `qa/sources.lock.json` | 추출·실행 당시 Figma 추출 시각, 백엔드 문서·실행 커밋, 프런트 커밋 |
| `qa/scripts/catalog.mjs`·`validate.mjs` | 카탈로그 로더와 형식 검사 |
| `qa/scripts/report.mjs` | Playwright JSON + 카탈로그 → `qa/report/latest.md` |
| `qa/scripts/backend.mjs` | 백엔드 격리 E2E 환경(`compose.e2e.yml`) 실행·초기화(`GJD_BACKEND_DIR`, 이 저장소 밖 clone) |
| `.claude/skills/qa-extract/` | 카탈로그 초안 추출 절차(Claude Code skill) |
| `playwright.usecase.config.ts` | 유즈케이스 전용 설정 |
| `e2e/usecases/helpers/` | `uc()` annotation, 지도 훅 읽기, 모션 측정, 월드컵 조작 |
| `e2e/usecases/<feature>/` | 유즈케이스 spec |

## 명령

```bash
pnpm qa:validate         # 카탈로그 형식 검사
pnpm qa:backend:up       # compose.e2e.yml up --build --wait(localhost:18080), health 대기, 백엔드 커밋 기록
pnpm qa:backend:reset    # POST /__e2e/reset (게임·투표·집계·제어 시각 초기화, 고정 시드 유지)
pnpm qa:backend:wipe     # E2E 볼륨 삭제 후 up (백엔드 시드 SQL 변경 시)
pnpm qa:backend:down     # E2E 프로젝트만 정지
pnpm qa:e2e              # 유즈케이스 E2E (테스트마다 /__e2e/reset)
pnpm qa:report           # qa/report/latest.md 작성, 실패가 있으면 exit 1
```

## 카탈로그 규칙

- ID `UC-<기능>-<세 자리>`, 엣지 `<부모 ID>-E<번호>`. 발급 뒤 바꾸지 않고, 없어진 동작은 `retired`.
- 출처(`figma`·`api`·`be-doc`·`ac`·`fe-doc`)가 하나 이상 있어야 한다. 프런트 코드에만 있는 값은 `then`이 되지 않고 열린 질문으로 간다.
- 소스가 서로 다르면 `then`을 비우고 `needs-review`. 승인 항목에는 `then`이 있고 열린 질문이 없어야 한다.
- 엣지는 부모 상태를 따른다. 부모와 따로 검토하거나 폐기할 때만 엣지에 `status: needs-review|retired`와 `open_questions`를 두고, 그 엣지는 테스트 대상이 아니다.
- 상태·시간 제어가 필요한 항목은 `blocked: backend-control`로 두고 보고서가 "대기"로 보여 준다.
- 실제 제품 결함으로 실패하는 승인 테스트는 고치거나 skip하지 않고 `known_issue: <이슈 링크>`를 단다.

## 실행 환경

- 백엔드: 백엔드 저장소가 제공하는 격리 E2E 환경(`compose.e2e.yml`, 프로젝트 `geupjido-e2e`, `e2e` 프로필)을 `http://localhost:18080`(`E2E_API_PORT`)에 띄운다. 고정 가상 시드(권역 6곳·단지 22곳)와 제어 API(`/__e2e/*`)가 있다. 공유 개발 서버·운영 API에는 붙지 않는다.
- 앱: `VITE_MAP_PROVIDER=naver VITE_E2E_HOOKS=1` 프로덕션 빌드를 `vite preview`로 `http://localhost:5173`에 띄운다.
  NAVER Client ID 등록 origin과 백엔드 E2E CORS 허용 출처(5173·5175)가 `localhost` 기준이라 `127.0.0.1`을 쓰지 않는다. `/api`는 `MAP_API_PROXY_TARGET=http://localhost:18080`으로 프록시한다(`.env.local`의 값보다 우선). 페이지와 같은 출처라 `gjd_uid` 쿠키가 그대로 쓰인다.
- 지도 훅: `VITE_E2E_HOOKS=1` 빌드에서만 `window.__GJD_MAP__ = { kind, camera(), status() }`를 노출한다. 일반 빌드에는 없다.
- 프로젝트: desktop Chromium(1280×720), mobile Chromium(Pixel 7). 프로젝트 `dependencies`는 쓰지 않는다. desktop에 실패(알려진 결함 포함)가 하나라도 있으면 Playwright가 mobile 전체를 skip하기 때문이다.
- 격리 인스턴스 하나를 공유하고 제어 시각·대진 난수가 인스턴스 전체에 걸리므로 worker 1개로 실행한다. 모든 spec은 `e2e/usecases/fixtures.ts`의 `test`를 쓰고, 자동 fixture가 테스트마다 시작 전에 `POST /__e2e/reset`을 부른다. 그래서 테스트 사이 순서 의존이 없다. 각 테스트는 새 브라우저 context(새 익명 방문자)다.
- 상태·시간 조건은 `e2e/usecases/helpers/control.ts`의 제어 helper(`resetBackend`·`setClock`·`setProgress`·`setPairVisitors`·`setPublication`)로 만든다. `progress`·`pairs`는 현재 방문자 기준이라 테스트 페이지의 `page.request`로 부른다(쿠키는 host 기준이라 5173에서 받은 `gjd_uid`가 18080 호출에도 실린다).
- global setup이 `http://localhost:18080/actuator/health`를 5초 안에 확인하고, `POST /__e2e/reset`이 성공하는지(=e2e 프로필 격리 인스턴스인지) 확인한다. 아니면 바로 멈춘다.
- 백엔드가 만들 수 없는 장애(500·409 응답, 지연)는 `page.route`로 해당 요청만 바꾼다. 모션 시간은 `page.clock`으로 ±100ms를 확인한다.
- `QA_PORT`는 helper 자체 테스트처럼 실제 지도·백엔드를 쓰지 않는 실행에서 5173이 점유됐을 때만 바꾼다.

## 현재 상태와 알려진 한계

- 월드컵 카탈로그 16개 중 9개 승인. 승인 대상은 엣지 포함 34개다(엣지 단위 `needs-review`인 UC-WC-003-E5 제외, 평소 문구 출처 없음). 이 중 5개(UC-WC-003-E3·E4, UC-WC-008-E2·E3·E4)는 `backend-control` 대기라 실행 대상은 29개다, 4개 `needs-review`(10판 완료 화면, 카드 급지·가격 문구, 진행 표시 문구, 30판 결과).
- **로컬 백엔드 데이터가 없어 아직 한 번도 실행하지 못했다.** 적재에는 공공데이터포털·VWorld API 키와 Git 제외 원본이 필요하고 고정 시드가 없다([조사](../../qa/README.md#로컬-백엔드)). 사용자 결정으로 임시 시드 없이 백엔드 시드를 기다린다([요청](auto-qa-backend-request.md), [백엔드 #245](https://github.com/sugkamoney/geupjido-backend/issues/245)). 시드가 오면 첫 실행에서 선택자·타이밍을 고칠 수 있다.
- mobile WebKit 미포함(HTTPS 동일 출처 필요), 상태·시간 엣지 대기, 공유 서버 조회 확인 세트·CI 미편입.

## 변경 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| 0.1 | 2026-12-13 | 초안 |
| 0.2 | 2026-12-15 | PR #32 리뷰 반영: 실행 순서(dependencies 제거), 엣지 단위 needs-review, 승인·실행 대상 수 정리 |
