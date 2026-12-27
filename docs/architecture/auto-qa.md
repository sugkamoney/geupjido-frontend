# 자동 QA(유즈케이스 E2E) 구조

> 상태: 백엔드 격리 E2E 환경 연결, 월드컵 새 창과 30·60판 결과, 내 선택 지도, 내 기록, 모바일 지도와 랭킹, 모바일 새 월드컵을 실제 백엔드로 확인 · 버전: 1.5 · 갱신: 2026-12-27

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
| `e2e/usecases/helpers/` | `uc()` annotation, 지도 훅 읽기, 모션 측정, 손가락으로 끌기, 월드컵 조작 |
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
- 프로젝트: desktop Chromium(1280×720), mobile Chromium(Pixel 7), tablet Chromium(1024×768, 터치). tablet은 이름이 `tablet*.spec.ts`인 파일만 돌고 다른 프로젝트는 그 파일을 돌지 않는다. 아직 tablet 유즈케이스는 없으며 태블릿 화면을 만드는 PR 6·7에서 더한다. `pnpm test:e2e`도 같은 프로젝트를 쓰고 `e2e/tablet.spec.ts`가 레일과 키보드를 확인한다. 세로는 테스트가 창을 768×1024로 바꿔 본다. 프로젝트 `dependencies`는 쓰지 않는다. desktop에 실패(알려진 결함 포함)가 하나라도 있으면 Playwright가 mobile 전체를 skip하기 때문이다.
- 격리 인스턴스 하나를 공유하고 제어 시각·대진 난수가 인스턴스 전체에 걸리므로 worker 1개로 실행한다. 모든 spec은 `e2e/usecases/fixtures.ts`의 `test`를 쓰고, 자동 fixture가 테스트마다 시작 전에 `POST /__e2e/reset`을 부른다. 그래서 테스트 사이 순서 의존이 없다. 각 테스트는 새 브라우저 context(새 익명 방문자)다.
- 상태·시간 조건은 `e2e/usecases/helpers/control.ts`의 제어 helper(`resetBackend`·`setClock`·`setProgress`·`setPairVisitors`·`setPublication`)로 만든다. `progress`·`pairs`는 현재 방문자 기준이라 테스트 페이지의 `page.request`로 부른다(쿠키는 host 기준이라 5173에서 받은 `gjd_uid`가 18080 호출에도 실린다).
- global setup이 `http://localhost:18080/actuator/health`를 5초 안에 확인하고, `POST /__e2e/reset`이 성공하는지(=e2e 프로필 격리 인스턴스인지) 확인한다. 아니면 바로 멈춘다.
- 시간 경계는 `e2e/usecases/helpers/clock.ts`의 `syncClock`으로 백엔드 제어 시각(고정)과 브라우저 `page.clock`(그 순간부터 실제 속도로 흐름)을 같은 순간에 맞춘다. 한국 자정 테스트는 23:59:00(1분 여유)에서 00:00:01로 옮긴다. 서버만 옮기면(브라우저는 전날) 선택이 실제 `404 GAME_NOT_FOUND`가 되는 경로를 볼 수 있다.
- 하루 한도·판수 경계는 `setProgress(page, 59|60)`으로 만든다. 판 충돌은 같은 쿠키의 `page.request`로 같은 판을 반대 단지로 먼저 확정해 실제 `409 VOTE_ALREADY_RECORDED`를 받는다.
- 백엔드가 만들 수 없는 장애(500·409 응답, 지연)는 `page.route`로 해당 요청만 바꾼다. 모션 시간은 `page.clock`으로 ±100ms를 확인한다.
- `QA_PORT`는 helper 자체 테스트처럼 실제 지도·백엔드를 쓰지 않는 실행에서 5173이 점유됐을 때만 바꾼다.

## 현재 상태와 알려진 한계

- 월드컵 카탈로그 20개가 모두 `approved`다. UC-WC-003-E5만 768~1100px의 평소 문구 출처가 없어 엣지 단위 `needs-review`다.
- 2026-12-27 모바일 월드컵이 탭 화면으로 바뀌어 모바일 기대값을 고치고 UC-WC-019(30판 결과)·020(60판 결과 공유)을 더했다. 바뀐 문장과 두 항목, `draft`이던 UC-WC-014를 사용자가 모두 승인했다.
  - UC-WC-014는 시드로 만들 수 없어 게임 시작 요청만 409로 바꾼다. 문구와 버튼은 출처가 없어 확인하지 않는다.
  - UC-WC-020은 `navigator.share`가 받은 값까지만 본다. 공유 창 자체는 실제 휴대폰에서 확인한다.
  - 768~1100px의 기존 화면은 두 프로젝트의 폭에 없어 fixture E2E만 본다.
- 2026-12-27 지도 카탈로그(`map-exploration.yaml`)의 첫 항목인 모바일 지도(UC-MAP-001, E1~E4)를 더했고 사용자가 모두 승인했다. 화살표를 묻던 열린 질문은 글자 `›`를 유지하는 것으로 닫았다.
  - 모바일 프로젝트에서만 돈다. [권역]을 누르면 가는 기본 위치 바로 옆에 시드 권역 `검증가`가 있어, 검색을 거치지 않고 실제 NAVER 지도의 라벨을 누른다.
  - 민심 급지가 나온 권역은 `setPublication`으로 만들고, 상태 조회 실패(E4)만 `page.route`로 만든 뒤 풀어 실제 응답으로 되돌린다.
  - 시트는 `helpers/touch.ts`의 `drag`로 끈다. CDP로 실제 터치를 넣으므로 Chromium에서만 쓸 수 있다.
  - 시드의 단지는 한 권역에 5곳뿐이라 390×844에서 끝까지 올리면 스크롤할 것이 없다. 이름 아래가 한 번에 스크롤되는 것은 E3의 360×640과 863×360에서 보고, 긴 목록은 fixture E2E(`e2e/mobile-map.spec.ts`)가 본다.
- 2026-12-27 모바일 랭킹에서 연 권역을 지도에서 보는 UC-MAP-002(E1~E4)와 테스트를 더했고 사용자가 승인했다. 격리 백엔드(`dcc5223`)에서는 통과했다(그 밖의 유즈케이스도 실패 0). 제어 API의 `setPublication`은 권역을 민심 급지로 바꾸면서 `zone.score`를 비워 두어 랭킹 API가 500이 된다. 그래서 랭킹을 여는 테스트는 발표를 쓰지 않고 시드의 초기 급지 권역으로 본다. 리포트에서 여는 경우는 fixture E2E(`e2e/mobile-lists.spec.ts`)가 본다.
- 2026-12-25 새 월드컵 창(1101px 이상)에 맞춰 데스크톱 기대값을 고쳤다. 기대값이 바뀐 UC-WC-001·003·004·005·012·013과 열린 질문에 답이 난 UC-WC-006·009·010·011, 새로 더한 UC-WC-008-E5·E6을 같은 날 사용자가 승인했다. 그때 UC-WC-003-E5와 UC-WC-014는 승인에서 뺐다.
- 2026-12-27 내 기록(UC-WC-018, E1~E8)을 더했고 사용자가 모두 승인했다. 격리 백엔드는 발행 일정이 꺼져 있어 `다음 반영`이 늘 `–`이므로 시각의 모양은 단위 테스트가 본다. `setProgress`는 모두 왼쪽을 고르므로 넘긴 판이 누적에 들어가는지는 화면에서 직접 넘겨 확인한다.
- 2026-12-26 내 선택 지도(UC-WC-017, E1~E5)를 더했고 사용자가 모두 승인했다. 격리 백엔드의 가상 권역은 경계 파일에 없어 지도에 그려지지 않으므로 기록에서 권역을 눌러 확인한다. 색과 지도 누르기는 fixture E2E와 단위 테스트가 본다.
- 2026-12-27 실행(백엔드 `dcc5223`, 모바일 새 월드컵 첫 실행, 모바일 지도와 합친 코드): desktop·mobile Chromium 142 통과·실패 0·40 건너뜀(프로젝트 전용 테스트), 보고서 통과 82·실패 0·알려진 결함 0.
  - 작업 폴더에 `.env.local`(NAVER Client ID)이 없으면 지도 자리에 오류 안내와 [다시 시도]가 나와, 지도를 보지 않는 테스트까지 같은 이름의 버튼이 둘이라 실패한다. 새 worktree에서는 이 파일부터 확인한다.
- 2026-12-27 실행(백엔드 `dcc5223`, 모바일 지도 첫 실행, `e2e/usecases/map-exploration`만): mobile Chromium 6 통과·실패 0·desktop 6 건너뜀. 제품 결함은 없었다. 제품 코드를 일부러 망가뜨린 빌드에서는 6개가 모두 실패하는 것도 확인했다. 월드컵 유즈케이스는 이번에 다시 돌리지 않았다.
- 2026-12-27 실행(백엔드 `dcc5223`, 내 기록 첫 실행): desktop·mobile Chromium 122 통과·1 실패·37 건너뜀. 고친 뒤 123 통과·실패 0·37 건너뜀(프로젝트 전용 테스트).
  - 1건(UC-WC-018-E5)은 테스트 문제였다. `setProgress`는 그 방문자의 이전 날 기록까지 지우고 새로 만들어, 둘째 날에 다시 부르면 누적이 120판이 아니라 60판이 된다. 여러 날의 기록을 볼 때는 둘째 날부터 제품 API로 판을 고른다.
- 2026-12-26 실행(백엔드 `dcc5223`, 내 선택 지도 첫 실행): desktop·mobile Chromium 114 통과·실패 0·28 건너뜀(프로젝트 전용 테스트). 내 선택 지도 6개는 desktop에서 모두 통과했다. 보고서 통과 57은 내 선택 지도를 승인하기 전에 센 수라 그 6개는 들어 있지 않다. 비교 기록 응답의 `cityName`이 채워져 오는 것도 확인했다.
- 2026-12-26 실행(백엔드 `8af2c59`, 새 창과 30·60판 결과 첫 실행): desktop·mobile Chromium 101 통과·7 실패·22 건너뜀(프로젝트 전용 테스트). 고친 뒤 108 통과·실패 0·22 건너뜀, 보고서 통과 57·실패 0·알려진 결함 0.
  - 6건은 제품 결함이었다. 60판을 마치면 `/progress`의 `roundsUntilNextMilestone`이 `null`인데 응답 검증이 `0`만 받아, 새 창은 결과 대신 한도 안내로 가고 1100px 이하는 진행을 읽지 못했다고 알렸다. 예시 데이터와 단위 테스트도 `0`을 써서 그전까지 드러나지 않았다. 검증·예시 데이터·테스트를 백엔드 계약에 맞췄다.
  - 1건(UC-WC-006-E1)은 테스트 문제였다. NAVER 지도 SDK가 자기 서버로 보내는 POST까지 새 게임 요청으로 세어 가끔 실패했다. 요청을 셀 때는 메서드만이 아니라 경로까지 본다.
- Podman으로 띄울 때는 `DOCKER_HOST`를 Podman 소켓으로 두고 `DOCKER_BUILDKIT=0`으로 `pnpm qa:backend:up`을 실행한다(standalone `docker-compose` 2.40에서 확인).
- 여러 화면을 함께 보는 테스트는 `helpers/worldcup.ts`가 창 크기로 휴대폰 화면·기존 화면·새 창의 선택자를 고르고, 기대값이 다른 곳은 `isScreen`·`isCompact`로 나눈다. 고른 결과가 0.45초만 보이는 새 창과 휴대폰에서는 `page.clock`을 멈추고 확인한다.
- 2026-12-19 경계 추가(사용자 승인): 비율 공개 9/10명 경계(UC-WC-003-E9), 실제 판 충돌 409(E10), 하루 한도 60판·59판 경계·한도 뒤 자정(UC-WC-012·E1~E3), 한국 자정(UC-WC-013·E1~E3). 한도 안내 문구는 출처가 없어 단언하지 않고 상태 안내와 카드 없음만 본다.
- UC-WC-010-E1(29·30·59·60판 진행 숫자)과 UC-WC-011(30판 결과)은 제어 API로 판 수를 만들어 테스트한다. 제어 API는 모두 왼쪽을 고르므로 30판 결과는 비교할 판이 충분한 모양만 볼 수 있다. 나머지 모양은 fixture E2E와 단위 테스트가 본다.
- 2026-12-19 실행(백엔드 `8af2c59`): desktop·mobile Chromium 80 통과·14 건너뜀(프로젝트 전용 테스트), 보고서 통과 44·실패 0·알려진 결함 0.
- 후속: 공개 상태(`setPublication`)로 바뀌는 화면은 월드컵이 아니라 지도 상태 카드·권역 상세 민심 급지라 별도 카탈로그(`map-exploration.yaml`)로 다룬다(2026-12-19 사용자 결정). 모바일은 UC-MAP-001과 UC-MAP-002가 보고, 데스크톱 항목은 아직 없다.
- 2026-12-15 첫 실행(백엔드 `8af2c59`): desktop·mobile Chromium 60 테스트 통과, 보고서 통과 34·실패 0·알려진 결함 0. 같은 결과를 두 번 연속 재현했다. 첫 실행 실패는 모두 테스트 문제였다(처리 중 닫기 테스트의 route 중복 처리, 첫 로드 타임라인 캐시, 선택 피드백 이름이 판 유형에 따라 권역명이 되는 경우).
- 대기였던 5개는 백엔드 시드·제어 API로 풀었다. UC-WC-003-E3·E4는 `setPairVisitors(9, 9)` 뒤 오른쪽을 골라 왼쪽 90%·오른쪽 10% 공개 판을 만든다. UC-WC-008-E2·E3·E4는 시드의 시작 불가 권역(검증미달: 대체 검증가, 검증고립: 대체 없음)을 쓰므로 제어 API가 필요 없다. 권역·대체 권역 이름은 API에서 읽고 코드에만 있는 안내 문구는 확인하지 않는다.
- mobile WebKit 미포함(HTTPS 동일 출처 필요, 백엔드 Caddy 절차 있음), 공유 서버 조회 확인 세트·CI 미편입.

## 변경 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| 0.1 | 2026-12-13 | 초안 |
| 0.2 | 2026-12-15 | PR #32 리뷰 반영: 실행 순서(dependencies 제거), 엣지 단위 needs-review, 승인·실행 대상 수 정리 |
| 0.3 | 2026-12-15 | 백엔드 격리 E2E 환경(compose.e2e.yml·18080·`/__e2e/*`) 연결, 테스트별 reset으로 순서 의존 제거, 첫 실행 결과와 대기 5개 해제 |
| 0.4 | 2026-12-19 | 시간·판수 제어 경계 10개 추가(비율 9명, 실제 409, 하루 한도, 한국 자정), 시계 맞추기 helper, publication 후속 분리 |
| 0.5 | 2026-12-25 | 새 월드컵 창과 30·60판 결과에 맞춰 기대값·테스트 수정, 바뀐 항목 승인(UC-WC-003-E5 제외), 두 화면을 고르는 helper 추가 |
| 0.6 | 2026-12-26 | 새 창과 30·60판 결과의 실제 백엔드 첫 실행 결과, 60판 진행 응답 결함 수정과 게임 시작 요청 세기 수정 기록 |
| 0.7 | 2026-12-26 | 내 선택 지도 유즈케이스(UC-WC-017)와 테스트 추가(`draft`, 격리 백엔드 실행 전) |
| 0.8 | 2026-12-26 | 내 선택 지도의 격리 백엔드 첫 실행 결과(실패 0), 실행한 백엔드 버전, 사용자 승인 기록 |
| 0.9 | 2026-12-27 | 내 기록 유즈케이스(UC-WC-018)와 테스트 추가(`draft`, 격리 백엔드 실행 전) |
| 1.0 | 2026-12-27 | 내 기록의 격리 백엔드 첫 실행 결과, 여러 날 기록을 만드는 방법, 사용자 승인 기록 |
| 1.1 | 2026-12-27 | 태블릿 프로젝트(`tablet-chromium`) 추가, 유즈케이스는 아직 없음 |
| 1.2 | 2026-12-27 | 모바일 지도 유즈케이스(UC-MAP-001) 승인과 격리 백엔드 첫 실행 결과, 손가락으로 끄는 helper 추가 |
| 1.3 | 2026-12-27 | 모바일 새 화면에 맞춘 기대값과 UC-WC-019·020, UC-WC-014 테스트 추가, 사용자 승인 기록(격리 백엔드 실행 전) |
| 1.4 | 2026-12-27 | 모바일 새 월드컵의 격리 백엔드 첫 실행 결과(실패 0), 새 worktree의 `.env.local` 확인 추가 |
| 1.5 | 2026-12-27 | 모바일 랭킹에서 지도로 가는 유즈케이스(UC-MAP-002)와 테스트 추가, 사용자 승인과 격리 백엔드 실행 결과(실패 0) |
