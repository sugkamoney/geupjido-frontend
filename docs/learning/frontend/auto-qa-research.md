# 자동 QA 방법 리서치

> 상태: 리서치 완료, 구조 설계·1차 구현 반영 · 버전: 1.1 · 최종 갱신: 2026-12-15

디자인(Figma)·백엔드(OpenAPI·문서)·프런트(코드·SDD 문서)에서 유즈케이스와 엣지케이스를
뽑아 스스로 QA하는 시스템을 만들기 전에, 자동 QA를 어떻게 운영하는지 조사한 결과다.
2026-12 기준 공개 문서·엔지니어링 블로그·논문을 바탕으로 했다. 벤더·단일 저자 수치는
방향 참고용이며 서로 어긋나는 경우가 있다.

## 1. 핵심 결론

**AI는 테스트를 쓰고 고치는 데 쓰고, 통과·실패 판정은 결정적인 테스트 코드가 한다.**

| 방식 | 내용 | 판단 |
|---|---|---|
| A. 에이전트가 결정적 테스트를 작성 | 에이전트가 앱을 탐색해 계획과 Playwright 코드를 만들고, 사람이 PR처럼 검토한다. CI 판정은 모델 없는 Playwright가 한다. | 기본 구조. 빨간 빌드는 모델 변덕이 아니라 제품 변화다. |
| B. 에이전트가 매 실행을 수행·판정 | 자연어 목표로 매번 에이전트가 조작·판정한다. | Slack 측정에서 같은 행동 순서를 따른 실행이 약 20%, 1회 약 $15–30·5–11분. 병합 게이트로는 부적합하고 야간 탐색용. |
| 혼합: 기록 후 재생 | 에이전트 행동을 기록해 결정적으로 재생하고, 단계가 깨질 때만 추론한다. (Momentic step cache, Stagehand `observe()` 재생) | 필요하면 나중에 검토 |

상용 도구도 수명이 긴 곳(QA Wolf, Checksum, Momentic)은 모두 **우리가 소유하는 코드·YAML**을
산출하고 AI는 작성·수리 시점에만 쓴다. Octomind는 2026-05 말 서비스를 종료했고, 내보낸
Playwright 코드만 계속 동작한다. 따라서 이식 가능한 테스트 코드를 남기는 방식을 고른다.

## 2. AI 기반 QA 도구

### Playwright Test Agents와 MCP

- Playwright 1.56부터 planner(앱 탐색 → Markdown 테스트 계획), generator(계획 → 테스트 파일),
  healer(실패 테스트 재현·수리) 세 에이전트 정의를 제공한다. 별도 런타임이 아니라
  `npx playwright init-agents --loop=claude` 등으로 코딩 에이전트에 설치하는 프롬프트·도구 묶음이다.
- planner는 인증·fixture·준비를 담은 `seed.spec.ts`가 필요하다. 결과는 일반 코드라 리뷰할 수 있다.
- healer는 기능이 실제로 깨졌다고 판단하면 테스트를 skip할 수 있다. **assertion 약화나 skip은
  반드시 사람이 검토한다.** 실제 회귀를 "고쳐서" 숨길 수 있기 때문이다.
- Playwright MCP는 픽셀이 아니라 접근성 트리 스냅샷으로 조작한다. **`<canvas>` 안은 보지 못한다.**
  Microsoft는 토큰 비용 때문에 코딩 에이전트에는 Playwright CLI + skill을 권하고, MCP는 탐색·장기
  자율 루프용으로 둔다.

### 브라우저 에이전트 프레임워크

| 도구 | 특징 |
|---|---|
| Stagehand | Playwright 위 `act`/`observe`/`extract`. `observe()` 결과 재생은 추론 없이 결정적. 한 실험에서 canvas 지도 과제 0/16 |
| browser-use | 오픈소스 Python 에이전트. 과제 완료용이며 assertion 기반 테스트용은 아님 |
| Claude in Chrome / computer use | 화면 기반이라 canvas도 본다. 개발 중 검증용이며 CI 실행기는 아님 |
| OpenAI computer use | 호스팅 브라우저에서 실행 |

벤치마크는 서로 어긋난다(성공률 32–90%). 공통점은 비용이 모델 크기보다 **턴 수와 매 턴 다시
보내는 스냅샷·스크린샷**에서 나온다는 것이다(Slack 측정 흐름당 3.5–7M 토큰).

### 상용 도구

| 도구 | 방식 |
|---|---|
| QA Wolf | 관리형. AI가 작성·유지하고 사람이 검증한 버그만 보고. 내보낼 수 있는 Playwright 코드 |
| Momentic | 저장소 YAML + 런타임 AI 단계. 단계별 자동 수리, 탐색 에이전트 Mo |
| Checksum | 코드·탐색·녹화로 테스트를 만들고 Playwright/Cypress PR로 전달 |
| Meticulous | 세션·네트워크를 녹화해 PR마다 재생. canvas 지원은 확인되지 않음 |
| Reflect, testRigor | 매 실행 AI 해석. 유연하지만 비결정적 |
| Octomind | 2026-05 종료 |

## 3. 소스에서 테스트 케이스 뽑기

### 3.1 Figma

- Figma MCP는 `get_metadata`(구조), `get_design_context`(코드·맥락), `get_variable_defs`(변수),
  `get_screenshot`, `get_comments`, `get_motion_context`·`get_interaction_context`(모션·프로토타입 전환)를 제공한다.
  CI에서 버전을 고정해 추출할 때는 REST API(`GET file nodes`, variables endpoints)를 쓴다.
- 뽑을 것: 프레임과 컴포넌트 variant(`state=error|loading|empty`는 그대로 상태 목록), 문구, 프로토타입
  흐름(상태 전이), 주석·설명 텍스트(문서화되지 않은 규칙), 모션 값.
- Figma에는 오류·빈 상태·409·429 화면이 거의 없다. **LLM이 그 화면의 기대값을 지어내지 않게 하고,
  디자이너 질문으로 넘긴다.**
- 추출 품질은 파일 구성(변수·컴포넌트·auto layout·의미 있는 레이어 이름)에 달려 있다.

### 3.2 LLM으로 유즈케이스·인수 기준 만들기

- 한 번에 생성하기보다 단계별(요구사항 → 유즈케이스 흐름 → 테스트 명세 → 코드)이 낫다.
  RAG 기반 생성이 수동 기준보다 적은 케이스로 요구사항을 모두 덮은 연구가 있다.
- 추적성은 사후 복원이 아니라 **추출 시점에 ID를 발급**한다. 요구사항마다 `REQ-…` ID와 출처
  (Figma node·파일 버전, OpenAPI operation, 문서 경로·앵커)를 붙이고, 테스트 제목이나 annotation에
  ID를 넣는다. 리포트와 카탈로그를 합쳐 "요구사항 → 테스트 → 최근 결과" 표와 빈 곳을 만든다.
- 출처가 없는 항목과 실제 카탈로그 ID에 연결되지 않은 테스트는 거부한다.

### 3.3 엣지케이스 기법

LLM은 제약을 찾고, 케이스 나열은 알고리즘이 한다.

| 기법 | 대상 | 도구 |
|---|---|---|
| 동등 분할 | 유효·무효·빈 값·권한 클래스 | LLM 초안 + 사람 확인 |
| 경계값 분석 | `min/max`, `enum`, 페이지 크기 등에서 min-1·min·max·max+1 | OpenAPI 스키마 스크립트, Schemathesis coverage phase |
| 상태 전이·모델 기반 | 화면 흐름, 백엔드 자원 수명 주기 | fast-check model-based testing, XState 경로 생성, Schemathesis stateful |
| 속성 기반 | 포맷/파싱 왕복, 리듀서가 깨지지 않음 등 불변식 | fast-check |
| 조합(pairwise) | variant × viewport × 상태 | Microsoft PICT |

### 3.4 API 계약·퍼징

| 도구 | 역할 |
|---|---|
| Schemathesis | OpenAPI로 요청을 생성해 5xx·문서에 없는 상태 코드·스키마 위반을 찾고 재현 `curl`을 준다 |
| Pact | 프런트가 실제로 쓰는 요청·응답을 계약으로 기록하고 제공자가 검증 |
| openapi-typescript `--check` + `tsc` | 커밋된 타입이 스펙보다 오래되면 실패 |
| oasdiff | 스펙 버전 간 breaking change 감지 |

Schemathesis는 "백엔드가 자기 문서대로 동작하는가", Pact는 "이 프런트의 기대가 여전히 맞는가"를
본다. 문서에만 있는 업무 규칙(예: "이미 고른 판은 409")은 스키마에 없으므로 카탈로그로 뽑아
stateful 시나리오나 custom check로 만든다.

### 3.5 MSW로 결정적인 엣지 상태 만들기

- `server.use(...)` 런타임 덮어쓰기, `{ once: true }`, `delay()`·`delay('infinite')`,
  `HttpResponse.error()`로 빈 응답·오류·409·429·느린 응답·연속 시퀀스(429 → 200)를 만든다.
- 핸들러 하나를 Vitest·Storybook·Playwright가 같이 쓴다.
- 핸들러 응답을 생성 타입으로 묶고 스키마로 검증해 mock이 실제 백엔드와 어긋나지 않게 한다.

## 4. 디자인과 구현 비교

- 기준선 대비 회귀(Playwright `toHaveScreenshot`, Chromatic, Percy, Applitools, Argos)와
  **Figma 적합성**은 다른 문제다. 후자가 더 어렵고 덜 성숙했다.
- Figma 적합성 도구: Applitools Figma 기준선, uiMatch(실험적 0.x, 픽셀·ΔE2000 색·레이아웃·문구 비교),
  design-compare MCP(구조 비교), 직접 구성(Figma 이미지 export + Playwright 렌더 + pixelmatch).
- **Figma 대비 픽셀 비교는 잡음이 크다.** 렌더 엔진·폰트·안티앨리어싱·자리 표시 데이터·프레임 크기 차이 때문이다.
  변수·computed style(색·간격·모서리·글꼴) 비교가 더 안정적이고, 픽셀 차이는 허용 범위를 둔 경고로 쓴다.
- 비교 전에 viewport·상태·테마·경로·콘텐츠를 맞춘다. 같은 상태가 아니면 비교하지 않는다고 표시한다.
- 정적 프레임은 동적 데이터·애니메이션·hover·focus·그리지 않은 breakpoint·접근성을 덮지 못한다.

## 5. 전환과 모션 테스트

리서치 권장 결정성 체크리스트는 스크린샷 안정을 위해 애니메이션을 끄라고 한다. 그래서 모션 자체를
보는 층은 따로 둔다.

| 종류 | 방법 | 실행 |
|---|---|---|
| 화면·상태 흐름 | Playwright 흐름 테스트, 상태 모델 경로(잘못된 전이 포함) | PR마다 |
| 시간 동작 | `page.clock`으로 시간을 앞당겨 표시·사라짐 확인 | PR마다 |
| 모션 값 | `getComputedStyle`의 `transition-duration`·`timing-function`, `document.getAnimations()`의 duration·easing을 디자인 값과 비교 | PR마다, 디자인 적합성 검사의 일부 |
| 포커스 이동 | 모달 focus trap, 닫은 뒤 트리거로 복귀, axe 접근성 검사 | PR마다 |
| 움직임 줄이기 | `emulateMedia({ reducedMotion: 'reduce' })`에서 애니메이션 생략 확인 | PR마다 |
| 중간 프레임 | Web Animations API로 일시정지 후 스크린샷 | 핵심 전환만, 경고 |
| 지도 이동 | 최종 줌·중심 + 줌 변경 이벤트 순서·소요 시간 범위 | PR마다 |

모션 기대값은 Figma MCP `get_motion_context`·`get_interaction_context`와 컴포넌트 설명 텍스트에서 뽑는다.

## 6. Canvas 지도 테스트

DOM 스냅샷 기반 에이전트는 지도 내용을 보지 못한다. 신호 대비 불안정성이 좋은 순서다.

1. **테스트 훅**: 테스트 빌드에서만 지도 인스턴스를 노출하고 픽셀 대신 상태(줌·중심·표시 객체)를 확인한다.
   Mapbox `testMode`, MapLibre용 geowright처럼 SDK가 지원하는 경우가 있다.
2. **canvas만 스크린샷**: 소프트웨어 GL(`--use-gl=angle --use-angle=swiftshader`), 고정 폰트·viewport·위치,
   `maxDiffPixelRatio` 약 0.01–0.03. "바탕과 레이어가 그려지는가" 정도에만 쓴다.
   `idle`만으로는 한 프레임 일찍 찍힐 수 있으니 렌더 완료 조건을 함께 본다.
3. **타일·스타일 응답 mock**: 외부 공급자·토큰·네트워크 의존을 없앤다.
4. **단위 테스트에서 SDK mock**: WebGL 없이 컴포넌트를 검사한다.
5. **화면 기반 에이전트**: 탐색·시각 확인용이며 게이트로 쓰지 않는다.

## 7. 급지도에 적용

### 현재 갖춘 것

- Playwright 1.64, MSW 3, openapi-typescript 7, Vitest, Testing Library가 이미 있고 E2E spec 13개가 있다.
- 월드컵·지도 E2E 일부가 이미 `page.clock`과 `emulateMedia({ reducedMotion })`을 쓴다.
- NAVER 지도 SDK 실패는 `page.route`로 재현한다(`e2e/naver-error.spec.ts`).

### 비어 있던 것 (2026-12-12 리서치 당시)

아래는 리서치 당시 상태다. 지도 테스트 훅·유즈케이스 카탈로그·모션 값 검사는 이후 [자동 QA 구조](../../architecture/auto-qa.md)에서 만들었다.


- 생성 타입의 원본이 `docs/architecture/api/openapi-2026-11-20.json`으로 고정돼 있어 2026-12-12 백엔드에 추가된
  `results/30`·`results/60`이 없다. 스펙 드리프트 검사가 필요하다는 실제 사례다.
- 지도 테스트 훅, Figma 비교, 유즈케이스 카탈로그·추적성, 모션 값 검사가 없다.
- NAVER 지도는 Mapbox `testMode`나 geowright 같은 공식 테스트 지원이 확인되지 않았다.
  `naver.maps.Map`의 줌·중심과 앱이 그린 라벨 상태를 직접 노출하는 훅이 필요하며, 타일 mock 가능 여부는
  구조 설계 때 검증한다.

### 현재 방향

지금 구조와 실행 방식은 [자동 QA 구조](../../architecture/auto-qa.md)가 기준이다. 근거는 [자동 QA 설계](../../superpowers/specs/2026-12-12-auto-qa-design.md)와 [구현 계획](../../superpowers/plans/2026-12-12-auto-qa.md), 결정은 [ADR-014](../../history/ADR-014-auto-qa-usecase-e2e.md)에 있다.

- 기본 구조는 1절 A(에이전트가 결정적 테스트를 작성)다. 야간 AI 탐색은 막지 않는 보고용 후보로 남아 있다.
- 갖춘 것: 출처를 단 유즈케이스 카탈로그(`qa/catalog/`)와 사람 승인, 카탈로그 검증·보고서 스크립트, 지도 테스트 훅(`window.__GJD_MAP__`), 모션 값 검사 helper, 로컬 백엔드에 붙는 유즈케이스 E2E(월드컵부터).
- **모션 값 검사를 포함한다**(2026-12-12 결정). 기대값 출처는 지금 인수 기준이다(Figma 모션 데이터가 비어 있음). 중간 프레임 스크린샷은 핵심 전환에만 경고로 둔다.
- 실행: 처음에는 로컬에서 수동·야간으로 돌리고 병합을 막지 않는다. CI에는 아직 넣지 않았다(설계 6.10 8단계). 유즈케이스 E2E는 백엔드 시드([geupjido-backend#245](https://github.com/sugkamoney/geupjido-backend/issues/245))를 기다리느라 아직 실행되지 않았다.

## 출처

- Playwright: [Test Agents](https://playwright.dev/docs/test-agents), [MCP](https://playwright.dev/docs/getting-started-mcp),
  [CLI](https://playwright.dev/docs/getting-started-cli), [Mock](https://playwright.dev/docs/mock),
  [Clock](https://playwright.dev/docs/clock), [Snapshots](https://playwright.dev/docs/test-snapshots),
  [CI](https://playwright.dev/docs/ci), [Docker](https://playwright.dev/docs/docker)
- [Slack: Agentic testing in the E2E stack](https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack)
- [Currents: Agentic E2E testing in CI](https://currents.dev/posts/agentic-e2e-testing-with-playwright-what-holds-up-in-ci)
- 에이전트 프레임워크: [Stagehand](https://docs.stagehand.dev/v4/basics/act), [browser-use](https://github.com/browser-use/browser-use),
  [Claude in Chrome](https://code.claude.com/docs/en/chrome), [WebdriverIO benchmark](https://github.com/webdriverio/benchmark),
  [LangChain browser-use 최적화](https://www.langchain.com/blog/how-we-optimized-browser-use-for-deep-agents)
- 상용 도구: [QA Wolf](https://www.qawolf.com/education/managed-testing-services), [Momentic](https://momentic.ai/docs/core-concepts/agentic-testing),
  [Checksum](https://checksum.ai/docs/product-overview), [Meticulous](https://www.meticulous.ai/blog/technology-deep-dive)
- Figma: [MCP tools](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts), [REST file endpoints](https://developers.figma.com/docs/rest-api/file-endpoints)
- 테스트 생성 연구: [RAG 기반 테스트 생성](https://ieeexplore.ieee.org/document/11173474), [유즈케이스 명세](https://onlinelibrary.wiley.com/doi/full/10.1049/sfw2/6714956)
- 엣지케이스: [fast-check model-based](https://fast-check.dev/docs/advanced/model-based-testing), [PICT](https://github.com/microsoft/pict)
- API 계약: [Schemathesis](https://schemathesis.readthedocs.io/en/latest/), [Pact](https://docs.pact.io/),
  [openapi-typescript](https://openapi-ts.dev/introduction), [oasdiff](https://github.com/oasdiff/oasdiff)
- MSW: [Network behavior overrides](https://mswjs.io/docs/best-practices/network-behavior-overrides), [delay](https://mswjs.io/docs/api/delay)
- 디자인 비교: [Applitools Figma](https://applitools.com/solutions/figma), [uiMatch](https://github.com/kosaki08/uimatch),
  [design-compare](https://github.com/TomokiMatsubuchi/design-compare),
  [OpenAI design-qa skill](https://github.com/openai/plugins/blob/main/plugins/product-design/skills/design-qa/SKILL.md)
- 지도: [Mapbox testing](https://docs.mapbox.com/mapbox-gl-js/guides/browsers-and-testing), [geowright](https://github.com/geowright/geowright),
  [SwiftShader](https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md)

## 변경 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| 1.0 | 2026-12-12 | 리서치 완료 |
| 1.1 | 2026-12-15 | 7절 현재 방향과 상태를 1차 구현 기준으로 정정, 자동 QA 구조 문서 연결 |
