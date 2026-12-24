# 월드컵 창과 30판·60판 결과 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PC 월드컵을 12/24 핸드오프의 1048×640 창으로 바꾸고, 30판·60판 결과와 60판 결과 공유를 붙인다.

**Architecture:** 서버 진행은 지금처럼 `use-live-worldcup.ts` 하나가 소유하고, 10판을 마칠 때 멈출 화면(`end`)만 더한다. 새 창은 이 상태를 그리는 화면이고, 결과 카드는 API 응답만 받는 독립 컴포넌트다. 예시 경로도 같은 hook을 쓰도록 예시 source를 메모리 안의 `WorldcupApi`로 바꾼다.

**Tech Stack:** React 19, TypeScript, Vitest/RTL, Playwright, 생성된 OpenAPI 타입, Canvas 2D(공유 이미지)

**Spec:** 12/24 핸드오프 `2-디자인-정리-프론트.md`의 "월드컵", `1-기획-정리.html`, `민심급지도-PC.html`(`?wc=intro|pick|end10|end20|end30|end60|r30|r60|none`), [Figma 03 월드컵](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU?node-id=1289-9501). 핸드오프는 저장소 밖에 있으므로 작업자에게 파일을 함께 준다. API는 백엔드 `docs/architecture/worldcup-ia-frontend-handoff.md`.

## Global Constraints

- 기준이 다르면 모양·크기는 Figma, 움직임은 HTML, 규칙·문구는 MD를 따른다. 결과 계산은 HTML이 아니라 **서버 값**을 쓴다.
- 새 창은 폭 1101px 이상에만 쓴다. 1100px 이하는 모바일·태블릿 작업 전까지 지금 화면과 흐름(10판마다 멈추지 않음, 60판 뒤 한도 안내)을 그대로 둔다.
- 새 런타임 의존성 없음. 색·간격은 기존 토큰을 쓰고, 없는 글자 스타일(Display/60·44·32 ExtraBold, Title/26·24 Bold)만 토큰에 더한다.
- 새 창의 급지는 모두 `initialTier`다. `null`이면 숫자를 비우고 `zoneTier`로 대신하지 않는다.
- 월드컵 안에서는 '리포트'라는 말을 쓰지 않는다.
- 진행판과 60판 결과의 [내 선택 지도] 버튼은 지도 화면이 생길 때 함께 넣는다. 눌러도 갈 곳이 없는 버튼은 만들지 않는다.
- 닫기·늦은 응답·재시도·포커스·IME·배경 스크롤 잠금은 지금 동작을 지킨다.
- 작업마다 `docs/`를 갱신하고 커밋은 `category: 한글 설명` 형식으로 한다.

## Review Focus

- 60번째 판을 자정 직전에 고르고 결과를 자정 뒤에 요청(404·409): 오류로 막히지 않고 날짜가 바뀌었다고 알린 뒤 오늘 대진으로 간다 (Task 6)
- 10판을 마친 직후 진행 조회 실패: 결과 화면만 건너뛰고 다음 대진으로 이어진다 (Task 2)
- 다른 탭에서 이미 60판을 마친 뒤 창 열기: 새 게임을 시작하지 않고 60판 결과를 연다 (Task 2)
- 결과 화면을 보는 중 창 폭이 1100px 이하로 바뀜: 빈 창이 되지 않고 다음 대진이나 한도 안내로 이어진다 (Task 3)
- 1280×600처럼 창보다 낮은 화면과 긴 단지명: 닫기와 버튼에 스크롤로 닿고 이름이 한 줄에 들어간다 (Task 3)

## 파일 구조

| 파일 (`src/features/worldcup/`) | 책임 |
| --- | --- |
| `api/{contracts,client,validation,test-data}.ts` | 결과 두 API와 `initialTier` |
| `fixture-api.ts` (신규) | 예시 경로용 메모리 `WorldcupApi` |
| `flow.ts` (신규) | 판 수로 다음 화면·진행판 값을 정하는 순수 함수 |
| `seen-results.ts` (신규) | 오늘 30판·60판 화면을 보았는지 기록 |
| `use-live-worldcup.ts` | 진행 상태. `end` 단계 추가 |
| `worldcup-dialog.tsx` | dialog 틀, 포커스, 폭에 따른 화면 선택 |
| `compact-play.tsx` (신규) | 지금의 `Play`·카드·`MyPicks`를 옮긴 것. 1100px 이하 |
| `window/{worldcup-window,progress-rail,match-cards,intro-steps,end-screens,house}.tsx`, `window/window.css` (신규) | 새 창 |
| `results/{thirty-result,sixty-result,share-actions}.tsx`, `results/{personality,share-image}.ts`, `results/results.css` (신규) | 결과와 공유 |

`use-worldcup.ts`와 그 테스트는 Task 2에서 지운다.

---

## PR 1: 데이터와 진행 상태 (화면 변화 없음)

### Task 1: 결과 API와 초기 급지

**Files:** Create `docs/architecture/api/openapi-2026-12-24.json` · Modify `package.json`(`api:generate` 입력), `map-exploration/api/generated.ts`(생성), `api/*`, `docs/architecture/{worldcup.md,api/INDEX.md}` · Test `api/client.test.ts`

**Interfaces:** Produces
- `GameCard`에 `zoneId: string | null`, `regionCode: string | null`, `initialTier: number | null`
- `ThirtyResult`: `state: 'READY' | 'INSUFFICIENT' | 'NO_COMPARABLE' | 'ALL_SKIPPED'`, `tendency: 'ALIGNED' | 'MIXED' | 'DIFFERENT' | null`, `alignedPercent: number | null`, 판 수 필드들
- `SixtyResult`: `representativeType: PersonalityType | null`, `strength: 'CLEAR' | 'EARLY' | null`, `shareImageAvailable: boolean`, `metrics: Metric[]`
- `WorldcupApi.result30(signal): Promise<ThirtyResult>`, `result60(signal): Promise<SixtyResult>`
- 테스트 데이터 `thirtyRecord(overrides?)`, `sixtyRecord(overrides?)`

- [ ] 개발 서버 OpenAPI를 저장하고 `pnpm api:generate`를 돌린다. 2026-12-24 기준 기존 스키마에서 바뀐 것은 `MatchCard`뿐이다. 다른 변경이 보이면 멈추고 보고한다.
- [ ] 실패하는 테스트를 쓴다: 네 `state`가 그대로 읽힘 / `READY`인데 `tendency`나 `alignedPercent`가 `null`이면 `WorldcupContractError` / `comparableRounds !== alignedRounds + differentRounds`면 오류 / `metrics`가 입지·신축·대단지·가치 순서의 4개가 아니면 오류 / `INSUFFICIENT` 지표에 `percent`가 있으면 오류 / 409 `RESULT_NOT_READY`가 `WorldcupApiError`로 옴 / `initialTier: null` 허용, 0.9와 6.0은 거부
- [ ] 구현하고 `pnpm vitest run src/features/worldcup/api`가 통과하는지 본 뒤 커밋한다.

### Task 2: 한 가지 진행 hook과 멈춤 단계

**Files:** Create `fixture-api.ts`, `flow.ts`, `seen-results.ts`와 각 `.test.ts` · Modify `use-live-worldcup.ts`, `use-live-worldcup.test.tsx`, `source.ts`, `live-source.ts`, `review-page.tsx`, `exploration-page.tsx`, `worldcup-dialog.tsx`, `e2e/worldcup.spec.ts` · Delete `use-worldcup.ts`, `use-worldcup.test.tsx`

**Interfaces:** Consumes Task 1. Produces
```ts
// flow.ts
export type WorldcupEnd = 'ten' | 'thirty' | 'sixty' | 'zone';
export type Cell = 'picked' | 'skipped' | 'current' | 'empty';
export function endAfter(done: number): WorldcupEnd | null; // 10→ten, 30→thirty, 60→sixty, 그 밖 null
export function toastAfter(done: number): 20 | 40 | 50 | null;
export function railGoal(done: number): { label: string; value: number; total: 30 };
export function railCells(game: Game): Cell[]; // 늘 10칸
// seen-results.ts — 저장이 막히면 페이지 메모리. 날짜가 다르면 안 본 것으로 본다
export function hasSeen(end: 'thirty' | 'sixty', date: string): boolean;
export function markSeen(end: 'thirty' | 'sixty', date: string): void;
// use-live-worldcup.ts
type WorldcupState = { /* 기존 필드 */ phase: /* 기존 */ | 'end'; end?: WorldcupEnd; toast?: 20 | 40 | 50; game?: Game; done?: number };
useLiveWorldcup(api, zoneId, onSuccess, { reduced, stops }, onRefresh) // 반환에 proceed(): void 추가
// source.ts
type WorldcupSource = { api: WorldcupApi; label: string; timeline: … };
```
`proceed()`는 `feedback`에서는 남은 시간을 건너뛰고, `end`에서는 다음 대진을 불러온다. `stops: false`면 지금 흐름 그대로다.

- [ ] `flow.ts` 테스트: `endAfter`(9·10·20·30·59·60), `toastAfter`(20·30·40·50), `railGoal(0)` = `30판 결과까지` 0/30, `railGoal(29)` = 29/30, `railGoal(30)` = `60판 결과까지` 0/30, `railGoal(60)` = 30/30
- [ ] `seen-results.ts` 테스트: 같은 날 두 번째는 본 것, 다음 날은 안 본 것, `localStorage`가 던져도 페이지 안에서 기억
- [ ] hook 테스트(`stops: true`). 일반 게임은 먼저 `progress`를 읽고, 10판을 마칠 때마다 다시 읽는다:
  - 10판째 → `end: 'ten'`, `proceed()` 전에는 POST가 없다
  - 20판째 → `toast: 20`과 함께 다음 게임으로 자동 진행
  - 30판째 → `end: 'thirty'` / 60판째 → `end: 'sixty'`이고 POST가 없다
  - 열 때 이미 60판 → `current`만 읽고 `end: 'sixty'`, POST 0회
  - 열 때 30판이고 30판 결과를 본 적 없음 → `end: 'thirty'`, 본 적 있음 → 바로 대진
  - 10판째 뒤 `progress` 실패 → 오류 화면 없이 다음 대진
  - 권역 비교 10판째 → `end: 'zone'`, `progress`를 읽지 않음
  - `feedback`에서 `proceed()` 두 번 → 한 판만 넘어감
  - `stops: false` → 기존 테스트가 모두 그대로 통과
- [ ] `fixture-api.ts`: 기존 `FixtureScenario` 7개를 지키고 `end10`·`end20`·`end30`·`end60`(각 판 직전), `r30`·`r60`·`none`을 더한다. 결과는 `thirtyRecord`·`sixtyRecord`와 같은 모양의 고정값이다.
- [ ] 예시 경로가 서버 타임라인을 읽지 않는지 확인한다. `exploration-page.tsx`의 `worldcupSource.api` 분기를 `live`로 바꾼다.
- [ ] `pnpm check`와 전체 E2E를 통과시키고 커밋한다. 이 PR에서 사용자 화면은 바뀌지 않는다.

---

## PR 2: 새 창과 판 고르기

### Task 3: 창 틀, 진행판, 단지 카드

**Files:** Create `compact-play.tsx`, `window/{worldcup-window,progress-rail,match-cards,house}.tsx`, `window/window.css`, `window/window.test.tsx`, `e2e/worldcup-window.spec.ts`, `public/assets/fonts/Pretendard-800.woff2`(기존 굵기와 같은 배포본), `public/assets/worldcup/` · Modify `worldcup-dialog.tsx`, `worldcup.css`, `figma-tokens.json`, `global.css`, `model.ts`, `source.ts`(`MatchCard.initialTier`)

**Interfaces:** Consumes Task 2의 상태와 `railCells`·`railGoal`. Produces
- `useWorldcupWindow(): boolean` (1101px 이상)
- `WorldcupWindow({ play, zone, onClose })` — `play`는 `useLiveWorldcup` 반환값. dialog가 hook을 소유해 폭이 바뀌어도 진행이 끊기지 않는다
- `ProgressRail({ cells, done, zoneName? })`, `House({ tone, children })`, `WindowButton({ tone: 'primary' | 'gray', … })`(200×48, 오른쪽 아래)
- `progressDelay(ratio, reduced, window)` — 새 창 700 / 비공개 450 / 동작 줄이기 600, 기존 화면 값은 그대로

- [ ] 단위 테스트: 카드가 버튼 하나이고 이름에 권역·구·단지·최근 거래·준공·세대수·면적이 들어감 / 고르기 전에는 `?`만, 고른 뒤 `초기 급지`와 숫자 / `initialTier: null`이면 숫자 없음 / 비율이 숨겨지면 `아직 고른 사람이 적어서 비율은 안 보여요.` / 질문 아래 문장 세 가지(다른 권역, 같은 권역, 단지 비교) / 권역 비교 진행판은 목표 막대가 없고 `{권역} 단지끼리예요. 하루 60판에서 빠져요.`
- [ ] E2E 1280×800: 창 1048×640이 가운데, 진행판 264, 카드 320×320 두 장(창 기준 왼쪽 312·680, 위 170), [둘 다 잘 모르겠어요] 200×48. 오차 1px
- [ ] E2E: 고른 뒤 창을 한 번 더 누르면 바로 다음 판이고 저장 요청은 한 번뿐이다. 긴 단지명은 26에서 17px까지 줄여 한 줄이다. 1280×600에서 닫기와 버튼에 닿는다. 결과 화면에서 1100px로 줄이면 대진이나 한도 안내가 나온다.
- [ ] 1100px 이하에서는 기존 월드컵 E2E가 수정 없이 통과한다. 데스크톱 프로젝트의 기존 기대값만 새 창에 맞춘다. 그림이 뜨기 전에 확인하던 `worldcup.spec.ts`의 그림 검사는 `expect.poll`로 바꾼다.
- [ ] 불러오는 중·전송 실패·충돌·빈 권역(대체 권역 안내) 상태를 새 창 안에 지금 문구로 옮기고 커밋한다.

### Task 4: 처음 설명, 10판 완료, 알림, 단지 비교 끝

**Files:** Create `window/intro-steps.tsx`, `window/end-screens.tsx` · Modify `worldcup-window.tsx`, `window.css`, `intro.ts`, `exploration-page.tsx`, `e2e/worldcup-window.spec.ts`

**Interfaces:** Consumes Task 3. Produces `IntroSteps({ onDone })`, `TenEnd({ cells, onNext })`, `RoundToast({ done })`, `ZoneEnd({ onClose })`, `SixtyBurst({ onNext })`

- [ ] 테스트: 설명 3장의 제목·설명은 HTML `?wc=intro`와 같고 마지막 버튼은 `10판 시작하기` / 설명에는 진행판이 없음 / 권역 비교로 열면 설명이 나오지 않음 / 한 번 보면 다시 나오지 않음(키를 `geupjido.worldcup.intro.v2`로 올려 새 설명은 기존 사용자에게도 한 번 보인다)
- [ ] 테스트: `10판 완료!` 아래 문장 세 가지(모두 고름, 모두 넘김, 섞임), 3초 뒤 저절로 다음 대진, 닫으면 타이머 없음 / 20판 알림 `20판 완료!` `10판만 더 하면 30판 결과가 나와요`가 2.6초 / 권역 비교 끝 `단지 10판 끝!`과 [지도 보기]
- [ ] 폭죽·빵빠레·집 그림은 `월드컵-에셋.zip`의 SVG를 쓴다. 동작 줄이기에서는 효과 없이 바로 보이고, 10판 화면의 3초 막대만 남긴다.
- [ ] 1101px 이상에서, 단지가 한 곳뿐인 권역의 비교를 누르면 창을 열지 않고 `아직 이 권역에는 비교할 단지가 한 곳뿐이에요`만 띄운다. 2~4곳은 서버가 5곳부터 시작을 허용하므로 지금의 대체 권역 안내를 유지한다.
- [ ] PR 2만 병합된 동안 30판째는 `TenEnd`를 제목 `30판 완료!`로, 60판째는 지금의 한도 안내로 보인다. `pnpm check`와 전체 E2E 뒤 커밋한다.

---

## PR 3: 30판·60판 결과

### Task 5: 30판 결과

**Files:** Create `results/thirty-result.tsx`, `results/results.css`, `results/results.test.tsx` · Modify `window/worldcup-window.tsx`, `e2e/worldcup-window.spec.ts`

**Interfaces:** Consumes `ThirtyResult`, `House`. Produces `ThirtyResultCard({ result, remaining })`

- [ ] 테스트는 핸드오프 표의 여섯 모양을 그대로 옮긴다. 제목, 큰 집의 글, 아래 세 칸을 확인한다. 예: `READY`·`ALIGNED`·`alignedPercent: 69.6` → `70%`, 제목은 서버 `tendency`를 따름 / 세지 않은 판 = `30 - comparableRounds` / `ALL_SKIPPED` → 고른 판 0, 넘긴 판 30, 오늘 남은 판
- [ ] 버튼: 30판 직후 [10판 더 비교하기]. 표시할 때 `markSeen('thirty', date)`를 불러 닫았다 열어도 다시 나오지 않는다.
- [ ] 조회 실패는 결과 자리에 안내와 [다시 시도]를 보이고, [10판 더 비교하기]는 그대로 눌린다. 커밋한다.

### Task 6: 60판 완료와 60판 결과

**Files:** Create `results/sixty-result.tsx`, `results/personality.ts`, `public/assets/worldcup/type-*.svg` 6개 · Modify `window/worldcup-window.tsx`, `results.css`, 두 테스트 파일

**Interfaces:** Consumes `SixtyResult`, `SixtyBurst`. Produces `SixtyResultCard({ result })`, `PERSONALITY: Record<PersonalityType, { label: string; description: string; share: [string, string]; art: string }>`

- [ ] 테스트: 여섯 유형의 이름·설명·공유 두 줄이 핸드오프 표와 같음 / `CLEAR` → `뚜렷한 경향`, `EARLY` → `가장 가까운 유형` / 유형 없음 → `오늘은 유형을 계산할 만한 선택이 없어요` / 지표 `INSUFFICIENT` → `아직 판이 부족해요`, `READY`·0 → `0`, 62.5 → `63`(% 없음)
- [ ] 흐름: 60판째 → `60판 완료!` → [내 급지 감각 보기] → 결과. 같은 날 다시 열면 바로 결과다. 결과를 보기 전에 닫았으면 `60판 완료!`부터 보인다.
- [ ] 자정 경계: `result60`이 404 `RESULT_NOT_FOUND`나 409 `RESULT_NOT_READY`면 `한국 날짜가 바뀌어 오늘 대진을 다시 불러왔어요.`를 알리고 오늘 대진으로 간다. 그 밖의 실패는 [다시 시도]다. 커밋한다.

### Task 7: 공유, 시작 링크, 문서와 유즈케이스

**Files:** Create `results/share-image.ts`, `results/share-image.test.ts`, `results/share-actions.tsx` · Modify `sixty-result.tsx`, `exploration-page.tsx`, `live-page.test.tsx`, `qa/catalog/worldcup.yaml`, `e2e/usecases/worldcup/*`, `docs/product/specs/worldcup/*`, `docs/architecture/worldcup.md`

**Interfaces:** Produces `drawShareImage(result: SixtyResult): Promise<Blob>`(1080×1920 PNG), `worldcupStartUrl(origin: string): string` → `${origin}/?worldcup=start`

- [ ] 테스트: 유형이 있으면 [이미지 저장]과 [링크 복사], 없으면(`shareImageAvailable: false`) [링크 복사]만 / 복사 성공 `링크를 복사했어요`, 막히면 `이 화면에서는 복사가 막혀 있어요` / 링크에 결과나 방문자 정보가 없음
- [ ] 테스트: `/?worldcup=start`로 들어오면 월드컵이 한 번 열리고 주소에서 값이 지워진다. 새로고침하면 다시 열리지 않는다.
- [ ] E2E: 이미지 저장이 `minsim-60-result.png` 1080×1920을 내려받는다. 글꼴(800 포함)을 불러온 뒤 그린다. 여섯 유형의 그림을 HTML 결과와 눈으로 비교한다.
- [ ] 유즈케이스: UC-WC-006·009·010·011·003-E5의 열린 질문과 012-E2를 핸드오프 답으로 바꾸고 테스트를 고친다. 로컬 백엔드가 되면 `pnpm qa:validate`와 `pnpm qa:e2e`를 돌리고, 안 되면 미실행으로 보고한다.
- [ ] 월드컵 SDD 네 문서와 구조 문서를 새 창·결과 기준으로 고친다. My Picks는 1100px 이하에만 남는다고 적는다. `pnpm check`와 전체 E2E 뒤 커밋한다.

## 이번에 하지 않는 것

내 선택 지도와 비교 기록, 내 기록 패널(백엔드 #254), 태블릿·모바일 월드컵과 [공유하기], 링크 미리보기 이미지(디자이너가 따로 줌), 대진이 나오는 순서(서버 소관).
