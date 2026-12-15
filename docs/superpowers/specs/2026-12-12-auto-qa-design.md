# 자동 QA(유즈케이스 E2E) 설계

> 상태: 승인됨 · 버전: 1.0 · 최종 갱신: 2026-12-12
> 근거 리서치: [자동 QA 방법 리서치](../../learning/frontend/auto-qa-research.md)

## 1. 의도

실제 제품이 디자인·프런트·백엔드 명세대로 동작하는지 확인하는 시스템을 만든다.
세 소스를 합쳐 유즈케이스(주요 흐름과 엣지케이스)를 만들고, 그것을 실제 UI·실제 백엔드에
붙는 E2E 테스트로 실행한다.

지금 E2E는 fixture 지도와 손으로 만든 가짜 서버(`e2e/helpers/worldcup-server.ts`)로 돈다.
프런트가 우리가 지어낸 응답에 맞게 반응하는지는 보지만, 프런트와 실제 백엔드가 어긋나는 것은
잡지 못한다. 2026-12-12에 확인한 월드컵 30판 리포트처럼 디자인과 백엔드가 서로 다른 것을
정의하는 경우도 사람이 우연히 발견해야 했다.

## 2. 목표 · 비목표 · 반목표

목표

- 세 소스에서 출처를 단 유즈케이스 카탈로그를 만들고 사람이 승인한다.
- 승인된 유즈케이스를 결정적인 Playwright E2E로 만들어 실제 백엔드 테스트 환경에서 실행한다.
- 엣지케이스(경계값·상태 전이·네트워크·시간)와 모션 값 검사를 포함한다.
- 유즈케이스 → 테스트 → 최근 결과 표와 빈 곳(테스트 없는 유즈케이스, 열린 질문)을 보여 준다.
- 소스 간 어긋남을 열린 질문으로 드러낸다.

비목표

- 실행 시점마다 AI가 조작·판정하는 테스트. AI는 카탈로그 초안과 테스트 코드 작성·수리에만 쓴다.
- Figma 픽셀 비교를 통과 기준으로 쓰는 것.
- 기존 fixture E2E(`e2e/*.spec.ts`)를 대체하는 것. 기존 스위트는 프런트 단독 회귀용으로 유지한다.
- 백엔드 저장소 수정. 백엔드 테스트 환경은 요청 이슈로 전달한다.

반목표 (동작해도 실패로 본다)

- 현재 앱 동작을 정답으로 삼는 테스트. 기대값은 명세에서만 온다.
- LLM이 소스에 없는 기대값을 지어내는 것.
- 공유 개발 서버에 투표해 실제 민심 급지 데이터를 오염시키는 것.
- 사람이 승인하지 않은 유즈케이스가 테스트가 되는 것.

## 3. 제약

- 이 저장소는 백엔드를 수정하지 않는다(AGENTS.md).
- 공유 개발 API의 월드컵 투표는 민심 급지에 반영되고, 일반 월드컵은 하루 6게임 제한이 있으며,
  30·60판 결과는 한국 날짜 기준이다. 그래서 유즈케이스 스위트는 공유 서버에서 쓰기 동작을 하지 않는다.
- 배포된 프런트는 없다. 프런트는 로컬 빌드가 `/api` 프록시(`MAP_API_PROXY_TARGET`)로 백엔드에 붙는다.
- `gjd_uid` 쿠키는 HttpOnly·Secure·SameSite=Lax다. WebKit 실연동은 HTTPS 동일 출처가 필요하다.
- 제품 문서(`docs/product/`)는 사용자 경험만 정의하고, 기술 세부는 `docs/architecture/`에 둔다.

## 4. 고려한 방식

| 방식 | 내용 | 판단 |
|---|---|---|
| A. 유즈케이스 카탈로그 → 테스트 생성 | 별도 카탈로그에 출처·단계·기대값·엣지케이스·열린 질문을 두고, 승인된 항목만 E2E로 만든다 | **선택.** 테스트가 명세에 묶이고 소스 간 어긋남을 드러낸다. 새 구조가 가장 많다 |
| B. 기존 인수 기준을 카탈로그로 사용 | `acceptance-criteria.md` 항목에 ID를 붙이고 엣지케이스도 거기에 적는다 | 제품 문서가 기술 세부로 무거워지고, 프런트가 적은 범위만 덮는다 |
| C. Playwright 에이전트가 앱을 탐색 | planner가 실행 중인 앱을 눌러 보고 계획·테스트를 만든다 | 현재 동작을 정답으로 삼아 버그까지 굳힌다. 목적에 반한다 |

사용자가 **A를 고르고 B의 장점을 가져오기로** 했다(2026-12-12). 카탈로그 항목은 인수 기준
항목을 ID로 인용해 제품 문서는 읽기 쉽게 두고, 기술 세부는 카탈로그가 맡는다.

## 5. 사용자가 정한 것

- 목적은 변경 감시가 아니라 **실제 제품이 기대대로 동작하는지 확인**하는 것이다.
- 세 소스를 합쳐 **실제 E2E로 도는 유즈케이스 테스트**를 만든다.
- **백엔드가 테스트 환경을 담당한다**: 격리 인스턴스, 시드 데이터, 초기화, 시간·상태 제어.
  요청 이슈로 전달한다.
- 구조는 방식 A + B의 인수 기준 인용.
- 판정은 모델 없는 Playwright가 하고, AI는 작성·수리만 한다.
- 모션 값 검사를 포함한다. 흐름·시간·포커스·움직임 줄이기와 함께 매 실행 검사하고,
  중간 프레임 스크린샷은 핵심 전환에만 경고로 둔다.

## 6. 구조

```text
 소스(버전 고정)                  카탈로그(승인)              실행                     보고
 Figma ─┐                       qa/catalog/<feature>.yaml   e2e/usecases/<feature>/  qa/report/
 BE 문서·OpenAPI ─┼─ 추출 skill ─▶ UC-… 항목 + 열린 질문 ─▶ 생성 *.spec.ts ─▶ BE 테스트 환경 ─▶ 결과·빈 곳
 FE SDD·코드 ─┘   (AI 초안)        (사람 승인)               (AI 작성·사람 리뷰)   (Playwright 판정)
```

### 6.1 소스와 버전 고정

`qa/sources.lock.json`에 추출 당시 버전을 기록한다.

| 소스 | 읽는 방법 | 고정 값 |
|---|---|---|
| Figma | Figma MCP(`get_metadata`, `get_design_context`, `get_screenshot`, `get_motion_context`, `get_interaction_context`, 컴포넌트 설명 텍스트) | 파일 키, 추출 시각(MCP가 버전 ID를 주지 않으면 시각으로 대신) |
| 백엔드 문서 | `gh api`로 `sugkamoney/geupjido-backend` `docs/architecture/*` 읽기 | 커밋 SHA |
| 백엔드 API 스펙 | 백엔드 테스트 환경 또는 배포 커밋의 `/v3/api-docs` | 커밋 SHA |
| 프런트 명세 | `docs/product/specs/<feature>/*.md`, 관련 `src/features/<feature>` 코드 | 커밋 SHA |

- **프런트 코드는 흐름·화면·선택자를 찾는 데만 쓴다.** 기대값(`then`, 모션 값)은 Figma, 백엔드 문서·OpenAPI,
  프런트 SDD 문서에서만 온다. 코드에만 있는 값(타이머, 한도 등)은 `then`이 되지 않고 열린 질문으로 간다. (설계자 결정)
- 기능별 Figma 범위는 `qa/sources.yaml`에 기능 → 페이지·프레임 node ID 목록으로 둔다. 추출 skill은 그 목록부터 읽고,
  목록 밖에서 관련 프레임을 찾으면 추가 후보로만 제안한다. (설계자 결정)

### 6.2 유즈케이스 카탈로그

위치: `qa/catalog/<feature>.yaml` (예: `worldcup.yaml`). 항목 형식:

```yaml
- id: UC-WC-014
  title: 30판을 채우면 30판 결과를 볼 수 있다
  status: approved        # draft | approved | needs-review | retired
  kind: main              # main | alternate | exception | edge
  sources:
    - figma: VB4hekcKLXEAyuFPu4zhVU#1035:5397
    - api: GET /api/v1/worldcup/results/30
    - be-doc: docs/architecture/worldcup-thirty-round-result.md#조회-계약
    - ac: worldcup#6          # docs/product/specs/worldcup/acceptance-criteria.md 6번
  given: [오늘 일반 월드컵 29판 완료]
  when: [30번째 판에서 한쪽을 고른다]
  then: [30판 결과 진입이 보인다, 결과 상태가 READY/INSUFFICIENT/... 중 서버 값과 같다]
  edges:
    - id: UC-WC-014-E1
      technique: boundary   # boundary | state | network | time | motion | combo
      case: 29판에서는 결과를 요청하면 409이고 결과 진입이 보이지 않는다
  motion: []              # 해당 전환의 모션 기대값(아래 6.5)
  open_questions:
    - 디자인 "내 선택 리포트"와 백엔드 30판 결과(급지 순서 성향)가 다른 내용을 정의함
```

규칙

- 항목마다 출처가 하나 이상 있어야 한다. 출처 없는 항목과 기대값은 거부한다.
- 소스가 말하지 않거나 서로 다르면 `then`을 비우고 `open_questions`에 적으며 `status: needs-review`로 둔다.
- `ac:`로 인수 기준 번호를 인용한다. 제품 문서는 바꾸지 않는다(인수 기준 문서에 ID를 다는 일은 하지 않는다).
- ID는 한 번 발급하면 바꾸지 않는다. 없어진 동작은 `retired`로 남긴다.
- 승인은 사람이 PR 리뷰에서 `status`를 `approved`로 바꾸는 것이다.

### 6.3 추출 skill

Claude Code 프로젝트 skill로 만든다(위치 `.claude/skills/qa-extract/`). 인자는 기능 이름이다.

1. 6.1 소스를 읽고 `sources.lock.json`을 갱신한다.
2. 단계별로 생성한다: 행위자·목표·화면 → 유즈케이스 흐름(주요·대안·예외) → given/when/then → 열린 질문.
3. 엣지케이스는 규칙으로 확장한다.
   - 경계값: API·문서의 수치 경계 앞뒤(예: 0·1·9·10판, 29·30판, 59·60판, 정확히 30%·70%).
   - 상태 전이: 연속 클릭, 처리 중 닫기, 중간 뒤로 가기, 새로고침 후 이어하기.
   - 네트워크: API 문서의 상태 코드(404·409·429)와 공통 상태(빈 응답, 느린 응답, 500, 연결 실패).
   - 시간: 한국 자정, 다음 반영 시각.
   - 모션: 6.5.
4. 기존 카탈로그와 비교해 추가·변경·폐기 후보를 표시한다. 승인된 항목의 기대값은 직접 바꾸지 않고 `needs-review`로 돌린다.
5. 결과를 브랜치에 커밋할 수 있는 상태로 남기고, 열린 질문 목록을 요약한다.

### 6.4 테스트 생성과 실행

- 위치: `e2e/usecases/<feature>/*.spec.ts`. 테스트 제목은 `UC-WC-014 …`로 시작하고
  `test.info().annotations`에 `{ type: 'uc', description: 'UC-WC-014' }`를 넣는다.
- 생성은 Claude Code가 승인된 항목만으로 한다. Playwright Test Agents의 generator·healer를 써도 되지만,
  **healer가 assertion을 약하게 바꾸거나 skip한 변경은 사람이 검토한다.**
- 별도 Playwright 설정(`playwright.usecase.config.ts`)으로 실행한다. 기존 `playwright.config.ts`와 CI 단계는 건드리지 않는다.
  - 프런트: `VITE_MAP_PROVIDER=naver`로 빌드한 앱을 띄우고 `/api`를 백엔드 테스트 환경으로 전달한다.
  - 각 테스트는 백엔드 테스트 제어 API로 초기화·상태 설정을 한 뒤 UI로 시나리오를 수행한다. 제어 API가 생기기 전에는 6.9를 따른다.
  - 백엔드가 만들 수 없는 네트워크 장애(500, 느린 응답, 연결 실패)는 실제 백엔드 위에 `page.route`로 해당 요청만 바꿔 재현한다.
  - 시간은 백엔드 시간 제어와 브라우저 `page.clock`을 같은 시각으로 맞춘다.
- 지도: 실제 NAVER 지도를 쓴다. Client ID는 `.env.local`에서 읽고 문서·로그에 값을 남기지 않는다. canvas 안은 DOM으로 보이지 않으므로, 테스트 빌드에서만 지도 인스턴스의
  줌·중심과 앱이 그린 라벨·핀 상태를 읽는 훅을 노출한다. 스크린샷은 "지도가 그려지는가" 확인용 몇 장만 둔다.
- 판정은 Playwright만 한다. CI 재시도는 2회, 실패 시 trace를 남긴다.
- 실행 대상: 첫 버전은 desktop Chromium과 mobile Chromium. mobile WebKit은 백엔드 요청 6번(HTTPS 동일 출처)이
  준비되면 추가한다. 앱은 `127.0.0.1`이 아니라 `localhost`로 띄운다. NAVER Client ID 허용 도메인과
  개발 API CORS가 `localhost` 기준이기 때문이다. (설계자 결정)
- 승인된 테스트가 실제 제품 결함으로 실패하면 테스트를 고치거나 `fixme`로 바꾸지 않는다. 계속 실패로 두고,
  카탈로그 항목에 `known_issue: <이슈 링크>`를 달아 보고서가 "알려진 결함"으로 구분한다. 테스트를 skip·`fixme`로
  바꾸는 것은 사람이 승인한 경우에만 한다. (설계자 결정)

### 6.5 모션 값 검사

- Figma 파일에 모션·프로토타입 데이터가 없으면 컴포넌트 설명 텍스트와 인수 기준만 출처로 쓴다. 추출 skill은
  어느 출처를 썼는지 `motion.source`에 남긴다. (설계자 결정)
- 기대값 출처: Figma `get_motion_context`·`get_interaction_context`, 컴포넌트 설명 텍스트
  (예: 기준 토스트 2.4초 표시, 투표함 테두리 3초 한 바퀴·마우스 올림 1.5초), 프런트 인수 기준(예: 공개 비율 1.1초,
  비공개·reduced motion 0.6초, 별도 피드백 2.4초).
- 카탈로그 `motion:` 항목: `{ target, property, expected, tolerance, source }`.
- 검사: `getComputedStyle`의 `transition-duration`·`transition-timing-function`, `document.getAnimations()`의
  duration·easing, `page.clock`으로 표시·사라짐 시점, `emulateMedia({ reducedMotion: 'reduce' })`에서 생략 여부,
  닫은 뒤 포커스 복귀.
- 중간 프레임 스크린샷은 핵심 전환에만 두고 실패해도 경고로 보고한다.

### 6.6 보고

- Playwright JSON reporter 결과와 카탈로그를 합치는 스크립트(`qa/scripts/report.mjs`)가
  `qa/report/latest.md`를 만든다.
- 내용: 유즈케이스별 테스트·최근 결과, 테스트 없는 승인 항목, `needs-review` 항목, 열린 질문, 출처 버전.
- 승인된 주요·예외 흐름에 테스트가 없으면 실패로 표시한다. 엣지케이스 누락은 처음에는 경고로만 둔다.

### 6.7 공유 개발 서버 조회 확인

유즈케이스 스위트와 별도로, 공유 개발 서버에는 투표·시작 같은 쓰기 없이 지도·검색·랭킹·상태 조회만
확인하는 작은 세트를 둔다. 카탈로그 항목에 `smoke: read-only` 표시가 있는 것만 실행한다.

### 6.8 백엔드 요청 (이슈로 전달)

백엔드 저장소에 아래 내용을 요청 이슈로 올린다. 형식과 이름은 백엔드가 정한다.

1. 공유 개발 서버와 데이터가 섞이지 않는 격리 테스트 인스턴스(로컬 Docker 또는 CI에서 띄울 수 있는 형태).
2. 고정 시드: 권역·단지·급지·대표 거래·대진 후보. 시드 내용은 문서로 공개.
3. 테스트 전용 제어 API(테스트 프로필에서만 열림):
   - 전체 초기화
   - 서버 기준 현재 시각 설정(한국 자정, 다음 반영 시각 검증용)
   - 방문자 상태 설정: 오늘 완료 판 수(예: 29판), 하루 시작 한도 도달, 특정 판 이미 선택(409)
   - 급지 발행 상태 설정: 모으는 중·발행됨, 다음 반영 시각
4. 제어 API 계약 문서와 변경 시 알림(프런트 테스트가 의존한다).
5. 테스트 인스턴스의 `/v3/api-docs` 제공.
6. WebKit 쿠키 검증을 위한 HTTPS 동일 출처 구성 방법.

### 6.9 백엔드 테스트 환경 전 임시 실행

백엔드 테스트 환경이 생기기 전에는 백엔드 저장소를 로컬에서 그대로 띄워 실행한다(사용자 결정, 2026-12-12).

- 백엔드 README 방식: `docker compose up -d`(PostGIS 16, Redis 7) + `./gradlew bootRun`(Java 21), API는 `http://localhost:8080`.
  백엔드 저장소는 이 저장소 밖에 clone해 두고 읽기·실행만 한다. 수정하지 않는다.
- 커밋 SHA를 `qa/sources.lock.json`에 기록해 어느 백엔드 버전으로 돌렸는지 남긴다.
- 테스트 사이 초기화는 DB 볼륨을 지우고 다시 띄우는 방식만 쓴다. 제어 API가 없으므로 상태·시간을 조작하지 않는다.
- 이 단계에서 만드는 월드컵 유즈케이스는 **특별한 상태 없이 UI만으로 도달하는 흐름**이다:
  처음 시작, 고르기, 넘기기, 새로고침 후 이어하기, 10판 완료 후 다음 게임, 권역 단지 비교 시작, 타임라인 표시.
  29판·자정·하루 한도·409 같은 상태·시간 의존 엣지케이스는 카탈로그에만 두고 `blocked: backend-control`로 표시해 보고서가 대기로 보여 준다.
- 위험: 로컬 DB에 권역·단지·급지·대표 거래 데이터가 있어야 대진이 생긴다. 백엔드 저장소의 데이터 적재 방법을
  먼저 확인하고, 적재가 어렵거나 비공개 데이터가 필요하면 그 부분도 백엔드 요청(6.8 2번 시드)에 포함한다.
- 백엔드 테스트 환경이 준비되면 실행 대상만 바꾸고, `blocked` 항목을 풀어 테스트를 추가한다.

### 6.10 진행 순서

1. 백엔드 요청 이슈 등록.
2. 카탈로그 형식·추출 skill을 만들고 **월드컵**으로 첫 카탈로그를 뽑아 승인한다.
3. 백엔드를 로컬로 띄우는 절차를 확인하고(6.9), 유즈케이스용 Playwright 설정·helper·보고 스크립트를 만든다.
4. 상태 제어 없이 도달하는 월드컵 유즈케이스 E2E를 로컬 백엔드로 실행한다.
5. 백엔드 테스트 환경이 준비되면 실행 대상을 옮기고 `blocked` 엣지케이스를 추가한다.
6. 공유 서버 조회 확인 세트를 만든다.
7. 지도 탐색·검색·랭킹·리포트로 넓힌다.
8. 안정되면 CI에 넣는다. 처음에는 수동·야간 실행이며 병합을 막지 않는다. CI가 백엔드 테스트 인스턴스를
   띄울 수 있는지, 실제 NAVER Client ID를 CI에 둘 수 있는지는 이 단계에서 확인한다. 안 되면 로컬 실행 전용으로 둔다.

## 7. 빌더에게 맡기는 것

- 카탈로그 YAML의 세부 필드 이름과 검증 스크립트 구현.
- 추출 skill의 프롬프트 구성과 단계 분할 방식.
- 테스트 helper 구조(백엔드 제어 API 클라이언트, 지도 훅 읽기, 모션 측정 helper).
- 보고서의 세부 형식.
- 지도 훅의 이름과 노출 방식(테스트 빌드에서만 노출된다는 조건은 지킨다).

## 8. 관련 문서

- [자동 QA 방법 리서치](../../learning/frontend/auto-qa-research.md)
- [QA-FE-016](../../learning/frontend/q-and-a/QA-FE-016-auto-qa-approach.md), [QA-FE-017](../../learning/frontend/q-and-a/QA-FE-017-transition-and-motion-tests.md)
- [월드컵 인수 기준](../../product/specs/worldcup/acceptance-criteria.md), [월드컵 기술 구조](../../architecture/worldcup.md)
- 백엔드 [프런트 연동 안내](https://github.com/sugkamoney/geupjido-backend/blob/develop/docs/architecture/dev-api-frontend-handoff.md)
