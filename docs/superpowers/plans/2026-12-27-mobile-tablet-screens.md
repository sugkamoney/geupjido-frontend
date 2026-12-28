# 모바일·태블릿 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 12/24 핸드오프의 모바일(탭 바와 시트)과 태블릿(레일과 패널 하나) 화면을 만들고, 1100px 이하의 예전 화면을 없앤다.

**Architecture:** 서버 상태와 계산은 그대로 쓰고 배치만 새로 만든다. 폭 기준을 한 파일로 모은 뒤, 모바일은 `AppShell`의 탭 화면과 아래 시트로, 태블릿은 지금의 레일·패널·월드컵 창에 폭별 배치를 더해 만든다. 공통 틀(PR 1)을 먼저 병합하고 지도와 월드컵을 두 사람이 나눠 진행한다.

**Tech Stack:** React 19, TypeScript, CSS, History API, Web Share API, Vitest/RTL, Playwright

**Spec:** 핸드오프는 저장소 밖 `/Users/seongmin/Downloads/1224_핸드오프/`에 있다. `2_프론트/2-디자인-정리-프론트.md`의 "화면 폭"·"목록 스크롤"·"월드컵"·"모바일"·"태블릿"·"문의 답", `민심급지도-모바일.html`, `민심급지도-태블릿.html`(`?tb=w|h`, `?wc=…`, `?report=before|late`). Figma `VB4hekcKLXEAyuFPu4zhVU`: 모바일 `1245:10213`, 태블릿 `1445:31088`, 컴포넌트 `82:4`. API는 백엔드 `docs/architecture/worldcup-ia-frontend-handoff.md`.

## 정한 것 (2026-12-27, 사용자)

| 주제                                       | 결정                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| 1101~1279px                                | 태블릿 화면이 완성되는 PR에서 1280 경계로 옮긴다. 지도는 PR 6, 월드컵은 PR 7. 중간에 나빠지는 화면을 두지 않는다 |
| 순서                                       | 공통 틀을 혼자 끝낸 뒤 두 명이 영역별로, 각자 모바일부터                                                        |
| 휴대폰의 뒤로 가기                         | 위에 열린 것(상세·상태 시트, 검색, 60판 결과, 내 선택 지도)만 닫는다. 탭 이동은 되돌리지 않는다                 |
| 공유 창을 못 여는 브라우저의 [공유하기]    | PC처럼 [이미지 저장]과 [링크 복사]를 보인다                                                                     |
| 가로로 눕힌 휴대폰                         | 태블릿 배치로 바꾸지 않고 모바일 화면을 넓혀 쓴다(높이가 293~480px이라 레일·패널·높이 640 창과 맞지 않음)       |

## Global Constraints

- 배치는 셋이다. **모바일** `(max-width: 767px), (max-width: 1279px) and (max-height: 500px)` / **태블릿** 모바일이 아니면서 1279px 이하 / **PC** 1280px 이상. 태블릿은 폭 1024부터 가로 배치, 768~1023은 세로 배치다.
- 시안이 없는 폭은 더 좁은 쪽 값을 쓴다. 단, 1440~1919px은 1440 배치, 1280~1439px은 1280 배치로 지금 그대로 둔다. PC 화면은 이 계획으로 바뀌지 않는다.
- 서로 다르면 모양·크기는 Figma, 움직임은 HTML, 규칙·문구는 MD를 따른다. 결과와 수치는 서버 값이다.
- 모바일 시안의 위쪽 47은 상태 바 설명용이라 만들지 않는다. 이 문서의 모바일 `위` 값은 시안 값에서 47을 뺀 것이다.
- 홈 표시줄 자리 34는 고정하지 않고 `env(safe-area-inset-bottom)`으로 비운다. 탭 바의 나머지 높이는 58이다. 가로로 눕히면 좌우 안전 영역도 비운다.
- 눌러도 갈 곳이 없는 메뉴는 만들지 않는다. 탭은 화면이 생기는 PR에서 함께 넣는다(PR 1 지도·월드컵·랭킹, PR 3 리포트, PR 5 내 기록).
- 월드컵과 내 기록 안에서는 '리포트'라는 말을 쓰지 않는다. 새 런타임 의존성은 없다. 색·글자·그림자는 토큰을 쓰고, 없는 `Shadow/Sheet`(0 -2 10 `#101216` 14%)만 토큰에 더한다.
- 새 유즈케이스와 바뀌는 유즈케이스는 초안으로 올리고 사용자가 승인한 뒤 테스트한다. 커밋·푸시·PR·병합도 사용자 승인 뒤에 한다.
- 공유 개발 서버에는 GET만 보낸다. 백엔드 저장소와 다른 세션의 작업 폴더는 고치지 않는다.

## Review Focus

- 주소창이 있는 실제 휴대폰(390×664): 두 카드와 [둘 다 잘 모르겠어요]가 스크롤 없이 한 화면에 들어온다 (Task 6)
- 시트를 닫기 버튼으로 닫은 뒤 휴대폰 뒤로 가기: 닫힌 시트가 다시 열리거나 뒤로 가기를 한 번 더 눌러야 하는 일이 없다 (Task 2)
- 태블릿에서 검색어를 입력하려고 화면 키보드를 띄움: 모바일 화면으로 바뀌지 않고 입력이 이어진다 (Task 2)
- 휴대폰을 눕혔다 세움: 열려 있던 탭, 상세, 하던 판이 그대로다 (Task 2, 6)
- 태블릿에서 랭킹을 내려 보다 권역을 열고 닫음: 보던 자리와 급지 탭이 그대로고 상세는 민심 급지다 (Task 10)

## 나눠서 진행하기

| 차례 | 지도 담당                       | 월드컵 담당                                   |
| ---- | ------------------------------- | --------------------------------------------- |
| 1    | PR 1 공통 틀 (혼자)             | PR 1이 병합될 때까지 시작하지 않음            |
| 2    | PR 2 모바일 지도                | PR 4 모바일 월드컵·결과·[공유하기]            |
| 3    | PR 3 모바일 랭킹·리포트         | PR 5 모바일 내 기록·내 선택 지도              |
| 4    | PR 6 태블릿 지도와 패널         | PR 7 태블릿 월드컵·내 기록, 예전 화면 삭제    |

- **동시에 해도 되는 것:** 2~4차례의 양쪽. 단, PR 7은 PR 6이 병합된 `develop`을 받아 마무리한다(내 기록 패널 자리가 PR 6에서 정해진다).
- **순서를 지켜야 하는 것:** 한 담당 안의 PR끼리. 같은 파일을 이어서 고친다.
- **지도 담당만 고친다:** `components/app-shell/`, `features/{map-basis,map-status,ranking,weekly-report,search}/`, `features/map-exploration/`(아래 파일 제외), 관련 E2E, SDD `app-shell`·`map-exploration`·`ranking`
- **월드컵 담당만 고친다:** `features/worldcup/`, `features/map-exploration/worldcup-host.tsx`(PR 1에서 만듦), 월드컵 E2E, SDD `worldcup`, `qa/catalog/worldcup.yaml`
- **둘 다 고친다(좁게):** `figma-tokens.json`, `docs/product/platform-support.md`, `docs/architecture/auto-qa.md`, `playwright*.config.ts`, `worldcup/use-media.ts`(PR 6에서 셸 경계만 1280으로 옮기고 월드컵 창은 1101로 남길 때), `exploration-page.tsx`(PR 7에서 `picks`를 지울 때, PR 6 병합 뒤). 나중에 병합하는 쪽이 `develop`을 받아 맞춘다.

## 파일 구조

| 파일 (`src/`)                                                                                                | 책임                                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `components/app-shell/layout.ts` (신규)                                                                      | 폭 기준과 `useLayout`. 흩어진 `767`·`1100`·`1101` 조건을 대신함            |
| `components/app-shell/back-layer.ts` (신규)                                                                  | 휴대폰 뒤로 가기로 위에 열린 것 닫기                                       |
| `components/app-shell/bottom-sheet.tsx` (신규)                                                               | 뒤를 어둡게 하는 시트(상태, 60판 결과)와 손잡이                            |
| `components/app-shell/app-shell-mobile.css` (신규)                                                           | `app-shell.css`에서 모바일 규칙을 옮긴 것                                  |
| `features/map-exploration/worldcup-host.tsx` (신규)                                                          | `exploration-page.tsx`에서 월드컵·내 기록의 상태와 창을 꺼낸 것            |
| `features/map-exploration/mobile-map-bar.tsx` (신규)                                                         | 모바일 기준 스위치와 상태 칩·상태 시트                                     |
| `features/worldcup/{track.tsx,use-track-results.ts}` (신규)                                                  | 1·30·60판 막대와 집 그림. 모바일과 태블릿 세로가 함께 씀                   |
| `features/worldcup/mobile/{worldcup-screen.tsx,match-cards.tsx,record-screens.tsx,mobile.css}` (신규)        | 모바일 월드컵 화면, 가로로 긴 카드, 내 기록에서 여는 두 화면               |
| `features/worldcup/results/share-button.tsx` (신규)                                                          | [공유하기]                                                                 |

PR 7에서 지우는 것: `compact-play.tsx`, `worldcup.css`의 예전 화면 규칙, `intro.ts`의 `v1`, `useLiveWorldcup`의 `stops`·`feedback`, `exploration-page.tsx`의 `picks`.

---

## PR 1: 공통 틀 (지도 담당, 혼자)

### Task 1: 폭 기준을 한곳으로

**Files:** Create `components/app-shell/layout.ts`, `layout.test.ts` · Modify `use-shell-layout.ts`, `app-shell.css`, `app-shell-mobile.css`(신규), `shell-search.tsx`, `ranking-panel.{tsx,css}`, `weekly-report/panel.css`, `map-basis/basis-switch.css`, `map-exploration/{live-page,map-surface,map-status-slot,map-basis-slot,apartment-list}.tsx`, `map-exploration.css`, `worldcup/{use-media.ts,worldcup.css,window/window.css}`

**Interfaces:** Produces

```ts
export type Layout = 'mobile' | 'tablet' | 'desktop';
export const MOBILE = '(max-width: 767px), (max-width: 1279px) and (max-height: 500px)';
export const DESKTOP_MIN = 1101; // PR 6에서 1280
export function currentLayout(): Layout;
export function useLayout(): Layout; // <html data-layout>에도 같은 값을 적는다
export function useNarrowDesktop(): boolean; // PC이면서 1919px 이하
```

- [x] 실패하는 테스트: 390×844, 767×900, 863×360, 1040×480 → `mobile` / 768×1024, 1024×640, 1100×800 → `tablet` / 1101×800, 1280×480 → `desktop` / `matchMedia`가 없으면 `desktop`
- [x] 배치를 고르는 CSS는 `@media` 대신 `<html data-layout="mobile|tablet|desktop">`를 따른다. 값은 첫 렌더 전에 `layout.ts`가 적는다. 한 배치 안의 폭별 치수(1023, 1279, 1439, 1919)만 `@media`로 남긴다. 규칙이 다시 흩어지지 않게 `src/**/*.css`의 `@media`에 `767px`, `768px`, `1100px`, `1101px`이 없는지 테스트한다. 단, `worldcup.css`의 예전 화면 규칙은 PR 7까지 예외다.
- [x] 구현하고 기존 `useCompactLayout`, `isCompactLayout`, `subscribeCompact`, `compactQuery`를 `layout.ts`로 바꾼다. 월드컵의 `useWorldcupWindow`는 `useLayout() === 'desktop'`이 된다.
- [x] `pnpm check`와 `pnpm test:e2e --workers=8`이 통과한다. 이 단계에서 달라지는 화면은 눕힌 휴대폰과, 폭 1279 이하이면서 높이 500 이하로 줄인 PC 창뿐이다. 커밋한다.

### Task 2: 탭 화면, 시트, 뒤로 가기

**Files:** Create `back-layer.ts`, `back-layer.test.ts`, `bottom-sheet.tsx`, `bottom-sheet.test.tsx`, `map-exploration/worldcup-host.tsx`, `e2e/mobile-shell.spec.ts` · Modify `app-shell.tsx`, `shell-{navigation,panels,search}.tsx`, `types.ts`, `app-shell-mobile.css`, `exploration-page.tsx`, `layout.ts`, `index.html`, `figma-tokens.json`

**Interfaces:** Produces

```ts
// 모바일에서만 동작한다. open이 true가 될 때 기록 한 칸을 더하고, 화면 안 버튼으로 닫으면 그 칸을 되돌린다
export function useBackLayer(open: boolean, onBack: () => void): void;
export function BottomSheet(props: { label: string; onClose: () => void; children: ReactNode }): JSX.Element;
// AppShellProps에 더하는 것
mobileMapOverlay?: ReactNode;
worldcupTab?: { open: boolean; onClose: () => void }; // open이면 월드컵 탭이 선택되고 지도·목록은 inert
// ShellDetail에 더하는 것
onShowOnMap?: () => void; // 있으면 목록 위에 뜬 시트에 [지도에서 보기]를 보인다
// worldcup-host.tsx
export function useWorldcupHost(options): {
  open: (origin: HTMLElement, zone?: Zone) => void;
  record?: AppShellProps['record'];
  worldcupTab: AppShellProps['worldcupTab'];
  revision: number;
  screens: ReactNode; // 월드컵·내 기록 창과 "단지가 한 곳뿐" 안내
};
```

- [x] `useWorldcupHost`를 먼저 꺼낸다. 동작은 바꾸지 않고 기존 테스트가 수정 없이 통과하는지 보고 따로 커밋한다.
- [x] `useBackLayer` 테스트: 열고 뒤로 가기 → `onBack` 한 번, 주소 그대로 / 버튼으로 닫음 → 기록이 열기 전 길이의 자리로 돌아가고 `onBack`은 불리지 않음 / 두 겹(상세 위에 검색)이면 위의 것부터 하나씩 / 닫자마자 다른 것을 열어도 새 것이 닫히지 않음 / 모바일이 아니면 기록을 건드리지 않음 / React Router의 `?worldcup=start` 주소 정리와 함께 써도 월드컵이 다시 열리지 않음
- [x] 화면 키보드 때문에 태블릿이 모바일로 바뀌지 않게 한다. `index.html`의 viewport에 `viewport-fit=cover, interactive-widget=resizes-visual`을 넣어 키보드가 레이아웃 높이를 줄이지 않게 하고, 입력칸에 포커스가 있는 동안 높이만 줄어든 변화로는 `useLayout`이 바뀌지 않게 한다. 단위 테스트: 1024×768에서 입력 중 높이가 420이 되어도 `tablet`, 포커스가 풀리면 다시 계산 / 입력 중이라도 폭이 바뀌면 바로 계산. CSS도 같은 `data-layout`을 따르므로 화면과 어긋나지 않는다.
- [x] 탭 테스트: 랭킹은 닫기 버튼과 `role="dialog"` 없이 탭 바 위를 채운다 / 다른 탭으로 갔다가 지도로 오면 지도 위치가 그대로 / 고른 탭은 `aria-current="page"` / 같은 탭을 다시 누르면 위에 열린 시트만 닫힌다
- [x] 목록 위 시트 테스트: 랭킹에서 권역을 누르면 랭킹이 열린 채 시트가 뜨고, 닫으면 보던 자리다. 지금처럼 랭킹을 닫지 않는다. 뒤를 누르거나 Escape를 눌러도 시트만 닫힌다.
- [x] `BottomSheet` 테스트: 뒤(`bg/dim`)를 누름, 손잡이 있는 위쪽을 40px 넘게 내림, Escape, 뒤로 가기에서 닫히고 연 버튼으로 포커스가 간다. 손잡이는 높이 20에 막대 36×4, 모서리는 위쪽 16이다.
- [x] E2E 390×844: 탭 바 높이 58(안전 영역 0), 탭 칸 52×54, 고른 탭 바탕 `bg/selected-subtle`. 863×360: 레일이 아니라 탭 바가 보이고, 세웠을 때 열려 있던 탭과 상세가 그대로다.
- [x] `pnpm check`, E2E 뒤 커밋한다. `/map-exploration/fixtures`를 390×844와 863×360으로 띄워 사용자가 눌러 볼 수 있게 한다.

### Task 3: 태블릿 테스트 프로젝트와 오래된 문서

**Files:** Modify `playwright.config.ts`, `playwright.usecase.config.ts`, `docs/architecture/{auto-qa,app-shell}.md`, `docs/product/{platform-support,design-handoff,map-status-card,weekly-report-panel}.md`, `docs/product/specs/{app-shell,map-exploration,worldcup}/*` · Create `docs/history/ADR-017-mobile-tablet-layouts.md` · Test `e2e/tablet.spec.ts`

- [x] 두 설정에 `tablet-chromium`(1024×768, `hasTouch: true`, `testMatch: /tablet.*\.spec/`)을 더한다. 세로는 같은 프로젝트에서 768×1024로 바꿔 확인한다. 다른 프로젝트는 `tablet.*\.spec`을 돌리지 않는다. 첫 테스트는 레일이 보이고 탭 바가 없다는 것이다.
- [x] 문서의 "모바일 시안이 없어 보류"와 "768~1100px 시안 없음"을 새 폭 구간 표와 PR별 적용 시점으로 바꾼다. 아직 만들지 않은 화면을 지원한다고 적지 않는다.
- [x] 플랫폼 문서에 눕힌 휴대폰은 모바일 화면을 넓혀 쓴다고, 뒤로 가기 규칙과 함께 적는다. ADR에는 폭 기준, 뒤로 가기를 주소가 아니라 기록 칸으로 만든 이유, 두 단계로 경계를 옮기는 이유를 남긴다.
- [x] `pnpm check`와 E2E 뒤 커밋한다.

---

## PR 2: 모바일 지도 (지도 담당)

### Task 4: 위 한 줄, 상태 칩과 시트, 권역 상세 시트

**Files:** Create `map-exploration/mobile-map-bar.tsx`, `mobile-map-bar.test.tsx`, `e2e/mobile-map.spec.ts`, `qa/catalog/map-exploration.yaml` · Modify `live-page.tsx`, `exploration-page.tsx`, `zone-detail.tsx`, `zone-detail-basis.tsx`, `apartment-list.tsx`, `map-status-card.{tsx,css}`, `shell-{panels,search}.tsx`, `use-shell-layout.ts`, `app-shell-mobile.css`, `map-exploration.css`, `qa/sources.yaml`

**Interfaces:** Consumes Task 2. Produces

```ts
MobileMapBar({ basis, onBasisChange, statusRenderer }: …): JSX.Element
ZoneGradeTile({ zone, basis }: { zone: Zone; basis: MapBasis }): JSX.Element // 56×56 칸
ExplorationPage prop: onBasisChange?: (basis: MapBasis) => void // [지도에서 보기]가 민심으로 바꾼다
```

- [x] 배치 E2E 390×844(오차 1px): 검색 왼쪽 16·위 8·192×44, 스위치 왼쪽 216·위 8, 상태 칩 왼쪽 16·탭 바 위 12, 전체 보기 오른쪽 16·탭 바 위 16, 구/권역 세로 전환은 그 위 8. 확대·축소 버튼, 투표함, 말풍선은 없다. 360 폭에서는 검색만 162로 줄고 넘치지 않는다.
- [x] 스위치: 처음은 초기, 바꾸면 라벨이 민심으로 바뀌고 안내가 위 64에 2.4초 보인다. `live-page.tsx`의 "모바일은 늘 초기" 처리를 지운다.
- [x] 상태 칩: 기준 이름만 적고 누르면 상태 시트가 열린다. 시트 내용은 PC 펼친 칸과 같다(민심은 남은 시간 배지, 초기는 급지별 막대만). 조회 실패는 칩에 `불러오지 못했어요`, 시트에 [다시 불러오기]다.
- [x] 상세 시트 높이: 처음 `min(372, 화면 − 탭 바 − 120)`, 끝까지는 위에서 73, 높이 500 이하이면 위에서 8. 390×844에서 처음 시트 높이는 372다.
- [x] 상세 시트 움직임(HTML): 손잡이나 머리를 30px 넘게 올리면 끝까지, 끝까지에서 내리면 처음 높이, 처음 높이에서 내리면 닫힘. 손잡이를 누르면 두 높이를 오간다. 머리만 고정되고 급지 칸부터 단지 목록까지 한 번에 스크롤된다. 끝까지 올리면 검색·스위치·칩·지도 버튼을 숨기고, 처음 높이에서는 구/권역 전환만 숨기고 칩은 시트 위 8, 전체 보기는 시트 위 12로 올린다.
- [x] 급지 칸: `초기 급지 · 2급지`와 `133곳 중 40위`, 모으는 중이면 회색 바탕에 `—`. 초기일 때만 아래 안내 문장이 있다. 랭킹·리포트에서 열면 늘 민심이다.
- [x] 목록에서 단지를 눌러도 시트 높이와 목록 자리는 그대로고, 지도에서 핀을 누르면 그 단지가 목록 가운데로 온다. 접힌 시트용 `collapsedSelection`은 모바일에서 쓰지 않으므로 지운다.
- [x] 검색: 화면 전체로 열리고 왼쪽 12에 뒤로 버튼, 입력칸 왼쪽 48·폭 326. 안내 글은 200보다 좁으면 `권역, 단지 검색`, 열리면 `권역, 구, 단지 검색`이다(디자이너 확인 중). 입력 글자는 16px 이상으로 두어 iOS가 화면을 확대하지 않게 한다. 시안 글자 크기와 다르면 `transform`이 아니라 글자 크기 예외로 처리하고 문서에 적는다.
- [x] 유즈케이스 초안 UC-MAP-001(모바일에서 기준을 바꾸고 권역 시트를 연다)을 만들어 승인을 요청한다. 지도·상태 카드 문서를 고치고 `pnpm check`, E2E 뒤 커밋한다. 실제 지도 미리보기를 보여 준다.

## PR 3: 모바일 랭킹·리포트 (지도 담당)

### Task 5: 화면 전체 목록과 [지도에서 보기]

**Files:** Create `e2e/mobile-lists.spec.ts` · Modify `exploration-page.tsx`, `ranking-panel.{tsx,css}`, `weekly-report/{panel.tsx,panel.css}`, `app-shell.tsx`, `shell-{navigation,panels}.tsx`, `app-shell-mobile.css`, `e2e/report-shell.spec.ts`, `qa/catalog/map-exploration.yaml`

**Interfaces:** Consumes `ShellDetail.onShowOnMap`, `onBasisChange`

- [x] 리포트 탭이 모바일에도 있다. 두 화면의 머리는 위 16에서 시작하고 좌우 여백은 20이다. 가로로 넘치지 않는다(360, 390, 863 폭).
- [x] 스크롤: 제목 줄만 남고 랭킹의 급지 탭·정렬, 리포트의 회차·요약이 목록과 함께 올라간다(MD). HTML은 리포트 회차를 고정하므로 디자이너 확인 목록에 넣는다. PC의 고정 방식은 바뀌지 않는다.
- [x] 목록 자리: 정렬·지역을 바꿔도 보던 자리 그대로고, 급지 탭과 회차를 바꿀 때만 맨 위로 간다. `ranking-panel.tsx`의 모바일 예외와 랭킹 요구사항의 해당 문장을 지운다.
- [x] 권역을 누르면 목록 위로 처음 높이의 시트가 뜨고 민심 급지다. 맨 위에 [지도에서 보기](높이 28)가 있고 초기 급지 안내 문장은 없다. 지도에서 연 시트에는 이 버튼이 없다.
- [x] [지도에서 보기]: 지도 탭으로 가고, 스위치가 민심으로 바뀌고, 그 권역이 시트 위 남은 지도의 가운데에 오고, 시트는 처음 높이로 남는다. 뒤로 가기를 누르면 시트만 닫힌다.
- [x] 리포트의 발행 전(`?report=before`)·지연(`late`)·조회 실패를 390 폭에서 확인한다. 지금 공개된 지도에 없는 권역을 눌러도 시트가 실패 안내와 다시 불러오기를 보인다.
- [x] 유즈케이스 초안 UC-MAP-002(랭킹에서 연 권역을 지도에서 본다)의 승인을 요청한다. `weekly-report-panel.md`, `app-shell`·`ranking` SDD, ADR-010의 후속 표시를 고치고 `pnpm check`, E2E 뒤 커밋한다.

---

## PR 4: 모바일 월드컵 (월드컵 담당)

### Task 6: 탭 화면, 진행 막대, 단지 카드

**Files:** Create `worldcup/{track.tsx,track.test.tsx,use-track-results.ts,use-track-results.test.tsx}`, `worldcup/mobile/{worldcup-screen.tsx,worldcup-screen.test.tsx,match-cards.tsx,mobile.css}`, `e2e/mobile-worldcup.spec.ts` · Modify `worldcup-dialog.tsx`, `use-media.ts`, `worldcup-host.tsx`, `window/match-cards.tsx`(카드 글과 이름표를 함께 쓰게 꺼냄), `e2e/{worldcup,live-worldcup,worldcup-cookie}.spec.ts`

**Interfaces:** Consumes `worldcupTab`, `useLiveWorldcup`, `railCells`. Produces

```ts
type Surface = 'screen' | 'window' | 'legacy'; // legacy는 768~1100px, PR 7에서 없앤다
useWorldcupSurface(): Surface
type TrackResults = { thirty?: ThirtyResult; sixty?: SixtyResult };
useTrackResults(api: WorldcupApi, done: number | undefined, date: string | undefined): TrackResults
Track({ done, results }: { done?: number; results: TrackResults }): JSX.Element
WorldcupScreen({ play, source, zone, onClose }): JSX.Element
```

- [x] 모바일 월드컵은 `<dialog>`가 아니라 탭 바 위를 채우는 화면이다. 탭 바는 계속 눌리고 닫기 버튼은 없다. 다른 탭으로 가면 닫히고, 다시 오면 저장된 다음 판부터 이어진다. 비율이 보이는 사이에 나가도 그 판은 저장돼 있다.
- [x] `stops`는 `surface !== 'legacy'`다. 모바일도 10·30·60판에서 멈추고 20·40·50판은 알림만 뜬다. My Picks와 `오늘 일반 월드컵 n / 60판`은 모바일에서 사라진다.
- [x] `Track` 테스트: 0판은 회색 집 둘(`%`, `?`)과 `1판`·`30판 결과`·`60판 결과` / 12판은 첫 막대 40% / 30판 `READY`·69.6은 `70%`, 집 색은 `tendency` / `INSUFFICIENT`는 `8판` 모양 / 60판에 유형이 있으면 유형 그림(56×48), 없으면 회색 집 / 결과 조회가 실패하면 회색 집이고 월드컵은 계속된다 / `done`을 모르면 막대를 숨긴다. 결과는 30판·60판이 될 때 한 번씩만 읽는다.
- [x] 배치 E2E 390×844(오차 1px): `아파트 고르기 12 / 60판` 위 16, 진행 박스 위 52·358×96, 질문 위 172, 카드 위 246·426·358×168, 가운데 VS 32, [둘 다 잘 모르겠어요] 위 610·358×48
- [x] 화면 높이 731 이하이면 질문 위아래 간격을 12, 카드를 152, 버튼 위아래를 8로 줄인다. 390×664에서 두 카드와 버튼이 스크롤 없이 보인다. 그보다 낮으면 스크롤되고 마지막 버튼까지 닿는다. 시안에 없는 값이므로 미리보기로 확인받는다.
- [x] 카드 테스트: 버튼 하나이고 읽는 이름은 PC와 같다 / `최근 거래`, `1997년 · 2,618세대 · 60m²` 한 줄 / 이름은 20px, 두 줄이 되면 17px, 그래도 길면 두 줄로 늘고 카드가 따라 커진다 / 고른 뒤 집 색, `초기 급지` 숫자, 오른쪽 위 비율 / 비율이 없으면 버튼 아래에 안내
- [x] 단지 비교는 진행 박스 자리에 10칸 판(칸 29, 사이 4)과 `{권역} 단지끼리예요. 하루 60판에서 빠져요.`를 둔다. 권역 시트에서 열어 끝내면 [지도 보기]가 그 권역 시트로 돌아간다. 랭킹 위 시트에서 열었어도 지도 탭으로 간다. 단지가 한 곳뿐이면 화면을 열지 않고 안내만 띄운다.
- [x] 불러오는 중, 전송 실패, 충돌, 한도, 빈 권역 상태를 PC 창과 같은 문구로 옮긴다. 눕혔다 세워도 하던 판이 그대로다. 768px을 넘나들며 창 크기를 바꾸면 서버에 저장된 다음 판부터 이어진다. 커밋한다.

### Task 7: 처음 설명과 끝 화면, 30·60판 결과

**Files:** Modify `mobile/{worldcup-screen.tsx,mobile.css}`, `worldcup-dialog.tsx`, `window/{intro-steps,end-screens}.tsx`, `results/{thirty-result,sixty-result,result-frame}.tsx`, `results/results.css`, `e2e/mobile-worldcup.spec.ts`

- [x] 설명 3장, `10판 완료!`(3초 막대), `단지 10판 끝!`, `60판 완료!`, 두 결과는 PC 컴포넌트를 그대로 쓰고 모바일 배치만 `mobile.css`에 둔다. 문구와 조건을 복사하지 않는다. 설명을 본 기록은 PC와 같은 `v2`라 예전 설명을 본 모바일 방문자에게도 한 번 나온다.
- [x] 알림은 위쪽 13에 뜨고 진행 박스를 가리지 않는다. `ALL_SKIPPED`·유형 없음·`아직 판이 부족해요`를 포함한 결과 아홉 모양을 `?scenario=`로 열어 글이 잘리지 않고 카드가 아래로 늘어나는지 본다.
- [x] 큰 버튼은 탭 바 바로 위 16에 폭 358, 높이 48이다. 내용이 길면 버튼이 내용 아래로 밀리고 스크롤된다. 60판의 네 지표는 2×2다.
- [x] 60판 결과 맨 아래는 [공유하기]와 [내 선택 지도]가 각 175, 사이 8이다. [내 선택 지도]는 PR 5에서 연결하므로 이 PR에서는 [공유하기]만 폭 358로 둔다. 커밋한다.

### Task 8: [공유하기]

**Files:** Create `results/share-button.tsx`, `results/share-button.test.tsx` · Modify `results/{share-actions,sixty-result}.tsx`, `mobile/worldcup-screen.tsx`, `qa/catalog/worldcup.yaml`, `e2e/usecases/worldcup/*`, `docs/product/specs/worldcup/*`, `docs/architecture/worldcup.md`

**Interfaces:** Consumes `drawShareImage`, `worldcupStartUrl`. Produces `ShareButton({ result, say }: { result: SixtyResult; say: (text: string) => void })`

- [x] 이미지는 결과를 받자마자 그려 둔다. 누른 뒤에 그리면 iOS Safari가 공유 창을 막을 수 있다. 다 그리기 전에 누르면 기다리지 않고 링크만 공유한다.
- [x] 테스트: 유형이 있으면 `navigator.share`에 `{ title: '민심급지도', files: [minsim-60-result.png], url }`이 간다 / 유형이 없으면 `files` 없이 링크만 / `canShare`가 파일을 거부하면 링크만 / `AbortError`는 아무 안내도 없음 / 링크는 `/?worldcup=start`이고 결과와 방문자 정보가 없음
- [x] 테스트: `navigator.share`가 없거나 `AbortError`가 아닌 오류가 나면 같은 자리에 [이미지 저장]과 [링크 복사]가 나온다. 이미지를 그리지 못하면 링크만 공유한다.
- [x] 유즈케이스를 고치거나 초안을 만든다: UC-WC-002·003-E5·010·012·013의 "1100px 이하" 문장을 "768~1100px"로 좁히고, UC-WC-019(모바일에서 30판 결과까지 간다)와 UC-WC-020(모바일에서 60판 결과를 공유한다)을 더한다. `draft`인 UC-WC-014도 함께 승인을 요청한다.
- [ ] 승인 뒤 실제 백엔드 자동 QA를 돌린다. `pnpm check`, E2E 뒤 커밋하고, Android 기기는 `adb reverse tcp:5173 tcp:5173`으로 `localhost:5173`을 열어 공유 창을 확인한다. iPhone은 HTTPS 주소가 있어야 하므로 못 하면 미확인으로 보고한다.

## PR 5: 모바일 내 기록·내 선택 지도 (월드컵 담당)

### Task 9: 내 기록 탭과 두 화면

**Files:** Create `mobile/record-screens.tsx`, `mobile/record-screens.test.tsx`, `e2e/mobile-record.spec.ts` · Modify `worldcup-host.tsx`, `my-record/{record-panel.tsx,record-panel.css,record-dialog.tsx}`, `selection-map/{selection-map.tsx,selection-map.css}`, `mobile/{worldcup-screen.tsx,mobile.css}`, `qa/catalog/worldcup.yaml`, `e2e/usecases/worldcup/{my-record,selection-map}.spec.ts`, 월드컵 문서

**Interfaces:** Consumes `BottomSheet`, `useBackLayer`, `ShareButton`. Produces `SelectionMap`의 새 prop `layout: 'split' | 'stack'`(기본 `split`). `stack`은 지도가 먼저, 기록이 나중이며 읽는 순서도 같다

- [x] 내 기록 탭: 패널과 같은 내용이고 닫기 버튼이 없다. 1101px 이상과 모바일에 메뉴가 있고 768~1100px은 PR 7까지 없다.
- [x] 60판 결과는 탭 바까지 덮는 시트로 열린다. 제목 줄 오른쪽에 닫기, 맨 아래에 폭 358의 [공유하기]가 있다. 어제 결과면 어제 날짜가 적힌다. 화면이 낮으면 시트 안이 스크롤된다.
- [x] 내 선택 지도는 탭 안에서 열리고 탭 바가 보인다. 내 기록에서 열면 왼쪽에 뒤로 버튼이 있고 [비교 계속하기]는 없다. 60판 결과에서 열면 뒤로 버튼 없이 `내일 다시 할 수 있어요`가 있고, 뒤로 가기나 월드컵 탭을 다시 누르면 결과로 돌아간다.
- [x] 배치 390×844: 지도 위 96·높이 260, 범례 두 줄, 그 아래 비교 기록. 쪽을 넘겨도 스크롤 자리와 쪽 버튼 자리가 그대로다(목록은 지금까지 본 가장 큰 높이를 지킨다). 기록 제목보다 아래를 보다가 권역을 누르면 기록 제목이 화면 위에 오게 한다. 긴 단지 이름은 자르지 않고 줄을 늘린다.
- [x] 작은 권역 누르기는 지금의 12px 규칙을 그대로 쓴다(#36의 1-6 답 대기).
- [x] 60판 결과의 아래 버튼을 [공유하기] 175와 [내 선택 지도] 175로 나눈다. 공유 창이 없을 때 세 버튼은 [이미지 저장]·[링크 복사]를 한 줄, [내 선택 지도]를 다음 줄에 둔다(디자이너 확인 중).
- [x] 유즈케이스: UC-WC-018-E8을 "모바일은 탭 바의 내 기록에서 같은 내용을 본다"로 바꾸고, 017·018의 1101px 조건을 고쳐 승인을 요청한다. 승인 뒤 실제 백엔드 자동 QA, `pnpm check`, E2E를 돌리고 커밋한다.

---

## PR 6: 태블릿 지도와 패널 (지도 담당)

### Task 10: 패널 하나와 1280 경계

**Files:** Create `e2e/tablet-map.spec.ts` · Modify `layout.ts`(`DESKTOP_MIN = 1280`), `use-media.ts`(월드컵 창은 이 PR에서 1101 그대로), `app-shell.{tsx,css}`, `shell-panels.tsx`, `use-shell-layout.ts`, `ranking-panel.css`, `basis-switch.css`, `map-{status,basis}-{slot.tsx,placement.ts}`, 두 placement 테스트, `e2e/narrow-desktop.spec.ts`, `qa/catalog/map-exploration.yaml`, 문서

**Interfaces:** Produces `useStatusChip(): boolean`(태블릿이거나 1919px 이하 PC), `usePortraitTablet(): boolean`(768~1023px)

- [x] 경계를 옮기면서 월드컵이 예전 화면으로 돌아가지 않는지 먼저 테스트로 묶는다: 1101×800과 1279×800은 셸이 태블릿이고 월드컵은 1048×640 창이며 내 기록 메뉴가 있다.
- [x] 패널 E2E 1024×768: 랭킹·리포트·타임라인·내 기록 폭 320. 권역을 누르면 목록이 가려지고 상세가 왼쪽 80·위 16·폭 320에 뜬다. 두 패널이 함께 보이는 순간은 없다. 목록은 없애지 않고 숨겨서 닫으면 스크롤 자리와 누른 줄의 포커스가 그대로다.
- [x] 상세가 열린 채 메뉴 누르기: 같은 메뉴면 상세만 닫혀 목록으로, 다른 메뉴면 상세가 닫히고 그 패널이, 지도 메뉴면 패널이 닫히고 상세는 지도 기준으로 남는다. 상세가 열려 있으면 접기 손잡이는 없다.
- [x] 위쪽 줄: 가로는 검색 260(왼쪽은 패널 없음 80, 패널 400, 상세 408), 스위치는 검색 오른쪽 8, 칩은 오른쪽 16. 세로에서 패널이나 상세가 열리면 검색이 오른쪽 16까지 늘고(상세일 때 344) 스위치와 칩이 위 68의 둘째 줄로 내려가며, 상태 펼친 칸은 위 120에서 열린다. 투표함은 칩 아래 12, 말풍선은 없다.
- [x] 768, 1023, 1024, 1279에서 검색·스위치·칩·투표함·지도 버튼이 서로 겹치지 않는다. 768~1100px에서 검색이 아래로 내려가던 임시 규칙과 `basis-switch.css`의 1101px 임시 규칙을 지운다. 1280 이상의 기대값은 하나도 바뀌지 않아야 한다.
- [x] `narrow-desktop.spec.ts`의 1101·1100 항목은 태블릿 기대값으로 옮기고 1280을 PC의 가장 좁은 폭으로 확인한다. 유즈케이스 초안 UC-MAP-003(태블릿에서 목록과 상세를 오간다)의 승인을 요청한다.
- [x] 폭 구간 표를 1280 이상 / 768~1279 / 모바일로 고치고 `pnpm check`, E2E 뒤 커밋한다. 실제 지도 미리보기를 1024×768과 768×1024로 보여 준다.

## PR 7: 태블릿 월드컵·내 기록, 예전 화면 삭제 (월드컵 담당)

### Task 11: 태블릿 창

**Files:** Create `e2e/tablet-worldcup.spec.ts` · Modify `use-media.ts`, `worldcup-dialog.tsx`, `window/{worldcup-window.tsx,progress-rail.tsx,window.css}`, `results/{sixty-result.tsx,results.css}`, `selection-map/selection-map.css`, `my-record/{record-dialog.tsx,record-dialog.css}`, `worldcup-host.tsx`

**Interfaces:** Consumes `Track`, `useTrackResults`, `ShareButton`, `SelectionMap`의 `layout`, `usePortraitTablet`

- [x] 창 크기 E2E(오차 1px, 화면 가운데)

| 창                              | 1024×768 | 768×1024 |
| ------------------------------- | -------- | -------- |
| 월드컵                          | 992×640  | 728×670  |
| 월드컵의 내 선택 지도           | 992×640  | 728×854  |
| 내 기록에서 연 60판 결과        | 728×446  | 728×446  |
| 내 기록에서 연 내 선택 지도     | 992×576  | 728×792  |

- [x] 가로: 진행판 264를 그대로 두고 오른쪽 내용의 양쪽 여백을 20으로 줄인다(내용 688, 카드 320×320 두 장 그대로).
- [x] 세로: 진행판 대신 위쪽 136에 `Track`과 [내 선택 지도]가 있고 막대 규칙은 모바일과 같다. 카드는 왼쪽 20·위 238, 버튼은 오른쪽 20·위 590이다. 단지 비교는 같은 자리에 10칸 판(칸 32, 사이 8)을 둔다. 내 선택 지도는 `stack`이고 기록 네 개가 2×2다.
- [x] 태블릿의 60판 결과 공유는 [공유하기] 하나다. 1280부터는 지금처럼 두 버튼이다. 768~1279px 전체에 내 기록 메뉴가 있다.
- [x] 화면이 창보다 낮은 태블릿(1024×640, 944×656)에서도 닫기와 마지막 버튼에 스크롤로 닿는다. 창을 연 채 가로와 세로를 오가도 하던 판, 결과, 보던 권역과 쪽이 그대로다. 커밋한다.

### Task 12: 예전 화면 삭제와 마무리

**Files:** Delete `compact-play.tsx` · Modify `worldcup-dialog.tsx`, `use-live-worldcup.ts`, `intro.ts`, `model.ts`, `live-data.tsx`, `worldcup.css`, `exploration-page.tsx`, 각 테스트, `e2e/usecases/helpers/worldcup.ts`, `qa/catalog/worldcup.yaml`, `docs/product/{platform-support,design-handoff}.md`, `docs/product/specs/worldcup/*`, `docs/architecture/{worldcup,auto-qa,app-shell}.md`

- [x] `CompactIntro`, `CompactPlay`, `MyPicks`, `legacy`, `stops`, `feedback`, 설명 `v1`, 예전 넘기기 시간(1100·600), `DailyProgress`를 지운다. `useLiveWorldcup`은 늘 10·30·60판에서 멈춘다. `rg -n "MyPicks|CompactPlay|legacy|stops|1100px|1101" src e2e`에 월드컵 관련 결과가 없어야 한다.
- [x] 예전 화면에서만 쓰던 그림(`worldcup-explanation.png` 등)은 다른 곳에서 쓰지 않는지 확인한 뒤 지운다.
- [x] 유즈케이스의 "768~1100px" 문장을 없애고 UC-WC-021(태블릿에서 월드컵과 내 기록을 쓴다) 초안의 승인을 요청한다. My Picks를 말하는 확정 결정과 남은 검토를 정리한다.
- [x] 세 배치 모두에서 실제 백엔드 자동 QA를 돌리고 `pnpm check`, 전체 E2E 뒤 커밋한다. 쓰고 난 Podman 가상머신은 끈다. (2026-12-28: `pnpm check`와 전체 E2E는 통과해 커밋했다. 실제 백엔드 자동 QA는 173 통과·실패 0이다. 가상머신은 PR 7 병합 뒤에 끈다.)

---

## PR마다 하는 확인

1. `pnpm check` → `pnpm test:e2e --workers=8`. 한 작업 폴더에서 둘을 겹쳐 돌리지 않는다. `pnpm`이 없으면 `export PATH="$HOME/.claude/staff/feature-pc-copy-1224/bin:$PATH"`를 쓴다.
2. 시안과 구현을 같은 크기로 나란히 찍어 비교하고 차이를 PR에 적는다. 모바일 390×844·390×664·360×640·863×360, 태블릿 1024×768·768×1024.
3. 사용자가 눌러 볼 수 있게 `localhost:5173`에 띄운다(`MAP_API_PROXY_TARGET=https://dev-api.geupjido.site`, GET만). 투표가 필요한 화면은 `/worldcup?scenario=…`로 보여 준다.
4. PC 1280×800·1440×900·1920×1080이 바뀌지 않았는지 본다.

## 디자이너 확인

문의 정리 세션(`1224_핸드오프 문서 #45 현황`)에 1~9를 모두 2026-12-27에 전달했다. 답이 오기 전에는 '지금 정한 것'으로 만들고, 답이 오면 해당 Task에서 고친다.

| 번호 | 항목                                                                             | 지금 정한 것                                 | Task |
| ---- | -------------------------------------------------------------------------------- | -------------------------------------------- | ---- |
| 1    | 192 폭 검색창의 안내 글(MD와 시안이 다름)                                        | `권역, 단지 검색`                            | 4    |
| 2    | 주소창이 있는 화면의 상세 시트 높이                                              | 처음 372                                     | 4    |
| 3    | 눕힌 휴대폰                                                                      | 모바일 화면을 넓혀 씀                        | 2    |
| 4    | 공유 창이 없을 때 60판 결과의 버튼 셋 배치                                       | 두 줄                                        | 9    |
| 5    | 태블릿 가로·세로를 나누는 폭                                                     | 1024                                         | 10   |
| 6    | 휴대폰 뒤로 가기                                                                 | 위에 열린 것만 닫음                          | 2    |
| 7    | 모바일 리포트의 회차: MD는 같이 올라감, HTML은 고정                              | 같이 올라감                                  | 5    |
| 8    | 낮은 화면(높이 731 이하)에서 월드컵 간격과 카드 높이                             | 간격 12, 카드 152                            | 6    |
| 9    | 60판 결과에서 연 모바일 내 선택 지도에 돌아가는 버튼이 없음                      | 뒤로 가기나 월드컵 탭을 다시 눌러 결과로     | 9    |

#36의 1-6(작은 권역)·1-7(지도 범위)·1-8(기록 수)·3-6(순위 글자색)·3-8(시안 없는 화면)은 답을 기다린다. 어느 것도 이 계획을 막지 않는다.

## 이번에 하지 않는 것

운영 배포와 `main` 병합, 링크 미리보기 이미지(디자이너가 600×315를 줄 예정)와 서비스 주소 확정(공유 링크는 지금 열린 주소를 씀), 모바일 타임라인, 탭마다 주소 만들기, PC 배치 변경, 백엔드 변경.
