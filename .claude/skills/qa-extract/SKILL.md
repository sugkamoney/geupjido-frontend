---
name: qa-extract
description: 기능 이름을 받아 Figma·백엔드 문서/OpenAPI·프런트 SDD에서 유즈케이스 카탈로그(qa/catalog/<feature>.yaml) 초안을 만든다. "유즈케이스 추출", "qa-extract", "카탈로그 갱신" 요청에 사용.
---

# qa-extract

인자: 기능 이름(예: `worldcup`). 결과: `qa/catalog/<feature>.yaml` 초안과 `qa/sources.lock.json` 갱신, 열린 질문 요약.
설계: `docs/superpowers/specs/2026-12-12-auto-qa-design.md` 6.1~6.3, 6.5. 형식 규칙은 `qa/scripts/catalog.mjs`가 검사한다.

## 1. 소스 읽기

1. **Figma** — `qa/sources.yaml`의 `features.<feature>.figmaNodes`부터 읽는다.
   - `create_session`(파일 키 `figma.fileKey`) → `get_metadata`로 구조·텍스트 노드 이름, 유즈케이스 설명 텍스트는 `get_screenshot`이나 `get_design_context`로 읽는다.
   - 모션: `get_motion_context`(recursive)·`get_interaction_context`. 비어 있으면 컴포넌트 설명 텍스트와 인수 기준만 모션 출처로 쓴다.
   - 목록 밖에서 관련 프레임을 찾으면 카탈로그에 넣지 말고 요약의 "추가 후보"로만 제안한다.
2. **백엔드 문서·API** — 기준 커밋을 정한다: `gh api repos/sugkamoney/geupjido-backend/commits/develop --jq .sha`.
   - 문서: `gh api "repos/sugkamoney/geupjido-backend/contents/docs/architecture/<file>.md?ref=<sha>" -H "Accept: application/vnd.github.raw"`.
   - OpenAPI: 격리 E2E 백엔드(`pnpm qa:backend:up`)의 `http://localhost:18080/v3/api-docs` 또는 백엔드 테스트 환경. 공유 개발 서버에는 쓰기 요청을 보내지 않는다.
3. **프런트 명세** — `docs/product/specs/<feature>/*.md`. 인수 기준은 번호로 인용한다(`ac: <feature>#<번호>`).
4. **프런트 코드** — `src/features/<feature>`는 흐름·화면 문구 위치·선택자를 찾는 데만 쓴다.
5. `qa/sources.lock.json`에 `figma: { fileKey, extractedAt, motionData }`, `backendDocs: { repo, sha }`, `frontend: { sha }`를 기록한다. `backend`(로컬 실행 버전)는 `qa:backend:up`이 쓴다.

## 2. 단계별 생성

1. 행위자·목표·화면 목록.
2. 유즈케이스 흐름: 주요(`main`)·대안(`alternate`)·예외(`exception`).
3. 항목마다 `given` / `when` / `then`. `then`은 소스 문장을 옮긴 관찰 가능한 결과만.
4. 소스끼리 다르거나 소스가 말하지 않으면 `then`에 넣지 않고 `open_questions`에 적고 `status: needs-review`. 엣지 하나만 해당하면 그 엣지에 `status: needs-review`와 `open_questions`를 둔다.
5. 엣지 확장 규칙(`edges[].technique`):
   - `boundary`: API·문서 수치 경계 앞뒤(예: 0·1·9·10판, 29·30판, 59·60판, 5건 미만/이상, 정확히 30%·70%).
   - `state`: 연속 클릭, 처리 중 닫기, 중간 뒤로 가기, 새로고침 후 이어하기.
   - `network`: API 문서의 상태 코드(404·409·429)와 공통 상태(빈 응답, 느린 응답, 500, 연결 실패). 백엔드가 만들 수 없는 장애는 테스트에서 `page.route`로 그 요청만 바꾼다.
   - `time`: 한국 자정, 다음 반영 시각.
   - `motion`: 아래 3절.
6. 상태·시간 제어(오늘 29판, 하루 한도, 자정, 방문자 10명 이상 비율 공개, 특정 데이터 시드)가 필요한 항목·엣지에는 `blocked: backend-control`.

## 3. 모션

`motion: [{ target, property, expected, tolerance, source }]`. `source`는 `figma:<node>`·`ac:<feature>#<n>`·`fe-doc:<경로>` 중 실제로 읽은 곳.
검사 방법은 테스트 작성 단계에서 정한다(`getComputedStyle`, `getAnimations()`, `page.clock`, `emulateMedia({ reducedMotion: 'reduce' })`).

## 4. 금지

- 프런트 코드에만 있는 값(타이머, 한도, 문구)을 `then`·`motion.expected`에 넣는 것 → 열린 질문으로.
- 출처 없는 항목·기대값.
- 이미 `approved`인 항목의 기대값을 직접 바꾸는 것 → 바꿀 내용을 열린 질문에 적고 `needs-review`로 돌린다.
- ID 재사용·변경. 없어진 동작은 `retired`.
- 새 항목을 `approved`로 만드는 것. 승인은 사람이 한다.

## 5. 마무리

1. 기존 카탈로그와 비교해 추가·변경·폐기 후보를 요약한다.
2. `pnpm qa:validate`가 통과해야 한다.
3. 열린 질문 목록과 추가 후보 프레임을 요약해 사용자에게 보여 주고 승인을 요청한다.
