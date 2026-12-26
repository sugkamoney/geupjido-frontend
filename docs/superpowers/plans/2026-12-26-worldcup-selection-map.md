# 월드컵 내 선택 지도 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PC 월드컵 창에서 지금까지 고른 비율을 권역 지도로 보고, 비교 기록을 넘겨 볼 수 있게 한다.

**Architecture:** 월드컵 창(`WorldcupWindow`)이 `내 선택 지도`를 열고 닫는 화면 상태만 가지며, 진행 hook은 바꾸지 않는다. 색과 판 수는 서버 두 API(`selections/map`, `selections/history`)의 값을 그대로 쓴다. 권역 경계는 미리 단순화해 저장소에 넣은 파일을 창을 열 때 불러온다.

**Tech Stack:** React 19, TypeScript, SVG, Vitest/RTL, Playwright, Node 스크립트(경계 파일 생성)

**Spec:** 12/24 핸드오프 `2-디자인-정리-프론트.md`의 "내 선택 지도"·"PC 크기와 자리", `민심급지도-PC.html`(`?wc=map`), [Figma 5. 내 선택 지도](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU?node-id=1356-13436). 핸드오프는 저장소 밖에 있으므로 작업자에게 파일을 함께 준다. API는 백엔드 `docs/architecture/worldcup-selection-map-api.md`, `worldcup-personal-history-api.md`.

## 확인한 사실 (2026-12-26, 개발 서버 읽기 조회)

- `selections/map`은 권역 282곳을 모두 준다. ID는 지도 API의 권역 282곳과 정확히 같다.
- 지도 API에는 모든 경계를 한 번에 주는 경로가 없다. 경계는 `/map/zones/{id}`에만 있고 원본은 모두 합쳐 4.4MB다. 화면에서 282번 부르지 않는다.
- 484×340 크기에 맞춰 0.15px 오차로 단순화하면 282곳이 100KB(gzip 37KB)이고 사라지는 권역이 없다.
- 실제 권역은 시안(약 160곳)보다 많고 평택·파주까지 넓다. 484×340에 맞추면 지도 폭은 216px이고, 권역 절반이 9.5px보다 작으며 가장 작은 곳은 약 3.5px이다.
- `selections/history`는 한 쪽이 4개로 고정이고 양쪽 단지에 구 이름(`cityName`)이 있으며, `totalCount`는 최대 100이다. 서버 한 쪽이 곧 화면 한 쪽이다. 계획을 쓴 뒤 같은 날 백엔드 #261로 3개에서 4개로 바뀌고 구 이름이 생겨 이 계획을 고쳤다.
- 백엔드가 기록 타입의 이름을 `WorldcupPersonalHistoryEntry`로 나눠, 2026-12-26 OpenAPI 사본으로 생성하면 타입이 맞다. 앞 사본에서는 타임라인의 `Entry`와 이름이 겹쳐 틀렸다.
- 백엔드 #253(한강 수면 제외)이 압구정과 옥수에 반영됐다. 새로 받는 경계에 들어 있다.

## Global Constraints

- 폭 1101px 이상의 월드컵 창에만 넣는다. 1100px 이하의 화면과 My Picks는 그대로 둔다.
- 기준이 다르면 모양·크기는 Figma, 움직임은 HTML, 규칙·문구는 MD를 따른다. 단, 지도 그림의 자리는 실제 권역이 더 넓으므로 HTML의 484×340(창 기준 왼쪽 532, 위 92)을 쓴다.
- 색은 서버 `band`로만 정한다. 비율로 다시 계산하지 않는다. `hasSelection`의 점은 최종 시안에 없으므로 그리지 않는다.
- `consensus`(같은 선택 비율·표 수)는 보이지 않는다.
- **테스트·예시 데이터의 응답 모양은 백엔드 문서나 실제 응답에서 옮긴다.** 추측한 값을 양쪽에 써서 #52의 60판 버그를 놓친 적이 있다.
- 새 런타임 의존성 없음. 색은 기존 토큰을 쓰고, 없는 `#AEB8C6`(1~4판)만 토큰에 더한다.
- 작업마다 `docs/`를 갱신하고 커밋은 `category: 한글 설명` 형식으로 한다. 푸시·PR·병합은 사용자 승인 뒤에 한다.

## Review Focus

- 2~4px짜리 작은 권역을 누름: 빗나가지 않고 가장 가까운 비교한 권역이 열린다 (Task 3)
- 경계 파일에 없는 권역이 응답에 있음(새 권역, 격리 백엔드의 가상 권역): 그 권역만 그리지 않고 기록과 말풍선은 정상이다 (Task 3)
- 쪽을 빠르게 넘기거나 권역을 잇달아 누름: 늦게 온 이전 응답이 지금 목록을 덮지 않는다 (Task 4)
- `10판 완료!`의 3초나 고른 뒤 0.7초 사이에 지도를 엶: 지도가 저절로 닫히지 않고, 돌아오면 진행이 이어진다 (Task 5)
- 지도나 기록 중 하나만 조회 실패: 다른 쪽은 그대로 쓰고 실패한 쪽에만 [다시 시도]가 보인다 (Task 4)

## 파일 구조

| 파일 | 책임 |
| --- | --- |
| `scripts/generate-zone-outlines.mjs` (신규) | 개발 서버에서 경계를 읽어 단순화하고 파일로 쓴다. `--check`는 권역 ID가 맞는지만 본다 |
| `src/features/worldcup/selection-map/zone-outlines.json` (신규, 생성) | 권역별 이름·경로·중심 |
| `selection-map/build-outlines.ts` (신규) | 투영·단순화 계산. 스크립트와 예시 경로가 함께 쓴다 |
| `selection-map/outlines.ts` (신규) | 경계 타입, 필요할 때만 불러오기, 가까운 권역 찾기 |
| `selection-map/records.ts` (신규) | 날짜 글 |
| `selection-map/{zone-map,record-list,selection-map}.tsx`, `selection-map.css` (신규) | 오른쪽 지도, 왼쪽 기록, 둘을 잇는 화면 |
| `docs/architecture/api/openapi-2026-12-26.json` (신규), `map-exploration/api/generated.ts` (생성) | 새 계약 사본과 타입 |
| `api/{contracts,client,validation,test-data}.ts`, `fixture-api.ts`, `source.ts`, `live-source.ts` | 두 API와 예시 데이터 |
| `window/{worldcup-window,progress-rail}.tsx`, `window.css`, `results/sixty-result.tsx` | 여는 버튼과 화면 전환 |

경로가 없는 것은 `src/features/worldcup/` 아래다.

---

## PR 1: 데이터와 경계 파일 (화면 변화 없음)

### Task 1: 내 선택 지도와 비교 기록 API

**Files:** Create `docs/architecture/api/openapi-2026-12-26.json` · Modify `package.json`(`api:generate` 입력), `map-exploration/api/generated.ts`(생성), `docs/architecture/api/INDEX.md`, `api/{contracts,client,validation,test-data}.ts`, `fixture-api.ts` · Test `api/client.test.ts`, `fixture-api.test.ts`

**Interfaces:** Produces
```ts
type SelectionBand = 'NO_COMPARISON' | 'LOW_SAMPLE' | 'BELOW_30' | 'FROM_30_TO_BELOW_70' | 'AT_LEAST_70';
type ZoneSelection = { zoneId: string; comparisonCount: number; selectionCount: number; selectionRatePercent: number | null; band: SelectionBand; hasSelection: boolean };
type HistoryCandidate = TimelineCandidate & { cityName: string };
type HistoryItem = { selectedAt: string; matchType: 'CROSS_ZONE' | 'WITHIN_ZONE'; left: HistoryCandidate; right: HistoryCandidate; selectedComplexId: string };
type HistoryPage = { page: number; pageSize: 4; totalCount: number; totalPages: number; items: HistoryItem[] };
WorldcupApi.selectionMap(signal): Promise<ZoneSelection[]>
WorldcupApi.history(page: number, zoneId: string | undefined, signal): Promise<HistoryPage>
```

- [x] OpenAPI 새 사본으로 타입을 다시 생성하고 따로 커밋한다. `/worldcup/me`와 `/results/60/latest`는 타입만 생기고 연결하지 않는다. 기존 결과·타임라인 테스트가 그대로 통과하는지 본다.
- [x] 실패하는 테스트를 쓴다. 지도: 문서의 예시 두 권역이 그대로 읽힘 / 비교 0판은 비율 `null`·`NO_COMPARISON`, 1~4판은 `LOW_SAMPLE`이 아니면 `WorldcupContractError` / 고른 판이 비교한 판보다 많으면 오류 / 13판 고름·44판 비교·30%·`BELOW_30`은 정상(서버가 반올림 전 값으로 나눔)
- [x] 기록: 문서의 예시가 읽힘 / 빈 기록은 `totalPages: 0` / `totalPages !== ceil(totalCount / 4)`, `totalCount > 100`, 비어 있는 `cityName`, 두 단지에 없는 `selectedComplexId`는 오류 / 범위를 벗어난 쪽의 `items: []`는 정상 / 주소가 `?page=2&zoneId=zone-a`, 전체는 `zoneId` 없음
- [x] 구현한다. 예시 API는 `submit`으로 고른 판을 기록에 쌓고 다른 권역 판만 지도에 센다. 시나리오 `map`(다섯 색과 100판 기록, 오늘 59판)과 `map-full`(같은 기록, 오늘 60판)을 더한다. 넘긴 판과 단지 비교는 들어가지 않는 테스트를 둔다.
- [x] `pnpm test src/features/worldcup`이 통과하면 커밋한다.

### Task 2: 권역 경계 파일

**Files:** Create `scripts/generate-zone-outlines.mjs`, `scripts/generate-zone-outlines.test.mjs`, `selection-map/{build-outlines.ts,build-outlines.test.ts,outlines.ts,outlines.test.ts,zone-outlines.json}`, `docs/history/ADR-016-static-zone-outlines.md` · Modify `package.json`(`outlines:generate`, `outlines:check`), `.prettierignore`, `source.ts`, `live-source.ts`, `docs/history/INDEX.md`

**Interfaces:** Produces
```ts
type ZoneOutline = { name: string; d: string; center: [x: number, y: number] };
type ZoneOutlines = { width: number; height: number; zones: Record<string, ZoneOutline> }; // 0.1px 단위 정수 좌표
WorldcupSource.outlines: () => Promise<ZoneOutlines>
nearestZone(outlines, ids: string[], point: [number, number], reach: number): string | undefined
```

- [x] 스크립트 순수 함수 테스트: Web Mercator로 옮겨 484×340에 비율대로 맞춤 / 네모의 불필요한 점이 빠짐 / 구멍 있는 도형과 여러 조각 유지 / 아주 작은 권역도 가장 큰 조각은 남아 경로가 비지 않음
- [x] 스크립트를 쓴다. 동시 연결은 4개, 단순화는 Douglas–Peucker 0.15px, 결과는 권역 ID 순서로 정렬해 다시 만들어도 차이가 없게 한다. 한 곳이라도 실패하면 파일을 바꾸지 않고 멈춘다.
- [x] 파일을 만들고 확인한다: 282곳, gzip 45KB 이하, 빈 경로 없음. 그린 그림을 실제 지도와 눈으로 비교한다.
- [x] `outlines.ts` 테스트: `nearestZone`은 `ids` 안에서만 고르고 `reach` 밖이면 `undefined` / 실제 경로는 `import('./zone-outlines.json')`으로 창을 열 때만 받음 / 예시 경로는 `fixtures.zones`의 `polygon`으로 같은 모양을 만듦. 빌드 결과에서 첫 화면 묶음에 이 파일이 없는지 확인한다.
- [x] ADR에 고른 이유(한 번에 주는 API 없음, 282번 요청은 불가)와 다시 만들 때(권역이 바뀌거나 백엔드 #253의 적용 권역이 늘 때)를 적고 커밋한다.

---

## PR 2: 화면

### Task 3: 오른쪽 지도

**Files:** Create `selection-map/{zone-map.tsx,zone-map.test.tsx,selection-map.css}` · Modify `src/styles/figma-tokens.json`(생성 스크립트로 `tokens.css` 갱신)

**Interfaces:** Consumes Task 1·2. Produces `ZoneMap({ outlines, selections, selected, onSelect }: { …; selected?: MapZone; onSelect(zone: MapZone): void })`, `MapZone = { id; name }`

경계 파일에 없는 권역도 말풍선에 이름이 필요하므로 ID와 이름을 함께 넘긴다.

- [x] 테스트: 다섯 `band`의 색(비교 없음 `#E9EBEE`, 1~4판 `#AEB8C6`, 30% 미만 `#BBD5FD`, 30% 이상 `#559CFE`, 70% 이상 `#0355A4`) / 고른 권역은 검은 2px 테두리와 말풍선 `논현 비교 8판 중 6판 선택 75%` / 범례 6개의 글이 Figma와 같음 / 비교한 판이 하나도 없으면 설명이 `다른 권역 단지끼리 붙었을 때 한 곳을 고르면 색이 채워져요.` / 경계 파일에 없는 권역은 건너뜀
- [x] 누르기: 비교한 권역만 눌린다. 누른 자리가 비교한 권역 안이 아니면 12px 안에서 가장 가까운 비교한 권역을 고른다. 마우스를 올리면 `{권역}, 비교 n판 중 m판 선택`이 보인다.
- [x] 키보드: Tab은 지도에 한 번만 멈추고, 방향키로 비교한 권역을 서버 순서대로 옮기며, Enter와 Space로 고른다. 옮길 때마다 이름과 판 수가 읽힌다.
- [x] 커밋한다.

### Task 4: 왼쪽 비교 기록

**Files:** Create `selection-map/{records.ts,records.test.ts,record-list.tsx,selection-map.tsx,selection-map.test.tsx}` · Modify `model.ts`(조사 `과/와`)

**Interfaces:** Consumes Task 1·2·3. Produces
```ts
recordDay(selectedAt: string, now: Date): string; // 한국 날짜 기준 '오늘' | '어제' | '12월 22일'
SelectionMap({ source, onContinue, canContinue }: { source: WorldcupSource; onContinue?: () => void; canContinue: boolean })
```
서버 한 쪽이 곧 화면 한 쪽이므로 `api.history`의 `HistoryPage`를 그대로 쓰고, 쪽을 합치거나 나누는 코드를 두지 않는다. `onContinue`가 없으면 버튼을 그리지 않는다(내 기록에서 열 때를 위한 자리).

- [x] `recordDay` 테스트: 한국 자정 직전·직후, 해가 바뀔 때
- [x] 목록 테스트: 제목 `비교 기록 100`·`최근 100판까지 보여요`, 권역은 `논현 기록 8`·`논현과 다른 권역을 비교한 판만 보여요`·[전체 기록 보기] / 권역 제목의 수는 지도의 `comparisonCount`, 전체는 `totalCount` / 고른 쪽만 파란 글자와 체크 / 구 이름은 기록 응답의 `cityName` / 같은 권역 판은 `잠실, 같은 권역`이고 눌리지 않음 / 다른 권역 판을 누르면 고른 쪽 권역의 기록 1쪽 / 빈 글 두 가지(`월드컵에서 단지를 고르면 여기에 쌓여요`, `다른 권역 단지와 비교하면 여기에 쌓여요`)
- [x] 쪽과 권역을 바꾸는 동안 이전 목록을 남겨 깜빡이지 않게 하고(ADR-015), 제목과 쪽 번호는 받은 목록과 함께 바꾼다. 늦은 응답은 버린다. 지도와 기록은 따로 읽고 실패도 따로 보인다.
- [x] 커밋한다.

### Task 5: 여는 버튼과 돌아오기

**Files:** Modify `window/{worldcup-window,progress-rail}.tsx`, `window/window.css`, `results/sixty-result.tsx`, `window/window.test.tsx`, `worldcup-dialog.test.tsx`, `e2e/{worldcup-window,live-worldcup}.spec.ts`

**Interfaces:** Consumes `SelectionMap`. Produces `MapButton({ onOpen })`, `SixtyEnd`의 `onMap: () => void`. 버튼은 진행판 자리에 보이지만 Tab이 단지 카드에 먼저 가도록 카드 뒤에 둔다

- [x] 진행판 아래에 [내 선택 지도] 224×44(왼쪽 20, 위 576)를 둔다. 단지 비교 중에도 있다. 60판 결과 오른쪽 아래에도 [내 선택 지도] 200×48을 둔다. 처음 설명에는 없다.
- [x] 테스트: 지도가 열리면 진행판 대신 기록 500px / 같은 자리에 [비교 계속하기]가 있고 누르면 보던 화면으로 돌아감 / 단지 비교에서 열었으면 단지 비교로 돌아감 / 오늘 60판이면 `내일 다시 할 수 있어요`이고 눌리지 않음 / 오늘 판 수를 모르면 눌림 / `10판 완료!`에서 열면 3초가 지나도 지도 그대로 / 지도를 누르거나 Enter를 쳐도 다음 판으로 넘어가지 않음 / X와 Esc는 창을 닫음
- [x] 포커스: 열면 제목 `내 선택 지도`, 돌아오면 [내 선택 지도] 버튼. 권역이나 쪽을 바꾼 뒤 누른 버튼이 사라졌으면 제목으로 간다.
- [x] E2E 1280×800: 창 1048×640, 기록 카드 460×108 네 장(왼쪽 20, 위 100·216·332·448), 지도 484×340, 범례 위 500. 오차 1px. 1280×600에서 모든 버튼에 닿는다. 지도를 연 채 1100px로 줄이면 기존 화면이 나온다. 지도 버튼이 없다고 확인하던 기존 검사를 바꾼다.
- [x] `pnpm check`와 전체 E2E 뒤 커밋한다.

### Task 6: 실제 백엔드 확인과 문서

**Files:** Create `e2e/usecases/worldcup/selection-map.spec.ts` · Modify `qa/catalog/worldcup.yaml`, `docs/product/specs/worldcup/*`, `docs/architecture/{worldcup,auto-qa}.md`

- [ ] UC-WC-017의 사용자 승인을 받는다.
- [x] 유즈케이스 UC-WC-017(내 선택 지도)과 테스트를 `draft`로 쓴다: 첫 판을 고른 뒤 열면 그 판이 기록 맨 위 / 넘긴 판과 단지 비교는 없음 / 권역을 누르면 그 권역의 다른 권역 판만 / 다음 날에도 남음 / 60판 뒤에는 이어 하기가 눌리지 않음. 격리 백엔드의 가상 권역은 경계 파일에 없으므로 기록에서 권역을 눌러 확인한다.
- [x] Podman 가상머신 `geupjido-e2e`를 켜고 `pnpm qa:e2e` 전체를 단독으로 돌린다. 끝나면 백엔드와 가상머신을 끈다. 같은 폴더에서 다른 E2E와 겹쳐 돌리지 않는다.
- [x] 실제 권역 282곳이 그려지고 눌리는지 본다. 월드컵을 열면 게임 시작 요청이 나가므로 개발 서버를 붙이지 않고 모의 응답으로 색을 확인한다. 권역 ID는 `pnpm outlines:check`로 개발 서버와 맞춰 본다.
- [x] 월드컵 SDD 네 문서와 구조 문서를 고친다. `decisions.md`에 작은 권역의 12px 규칙과 전체 기록 수가 100에서 멈추는 점을 남은 검토로 적는다. 커밋한다.

## 이번에 하지 않는 것

내 기록 패널과 거기서 여는 지도(`?wc=memap`), 태블릿·모바일의 내 선택 지도, 지도 확대, 100판을 넘는 전체 기록 수(백엔드에 값이 없음), 경계 파일을 자동으로 다시 만드는 일.
