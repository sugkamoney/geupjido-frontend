# 지도 급지 기준 스위치 구조

> 상태: 데스크톱·태블릿·모바일 구현·자동 검증 · 실제 API·NAVER 수동 smoke 별도 · 버전: 0.16 · 갱신: 2026-12-28

지도 화면(`/`, `/map-exploration`)의 데스크톱·모바일 급지 기준 스위치(초기 / 민심)와 기준 변경 토스트, 기준에 따라 바뀌는 라벨·마우스 카드·권역 상세·검색 결과·상태 카드의 구조를 기록한다. 제품 동작은 [지도 탐색 요구사항](../product/specs/map-exploration/requirements.md#급지-기준-초기민심), 결정 이유는 [ADR-011](../history/ADR-011-map-basis-render-time-views.md)을 따른다.

## 상태 소유와 전달

| 항목 | 위치 | 내용 |
| --- | --- | --- |
| 기준 상태 | [`LiveMap`](../../src/features/map-exploration/live-page.tsx) | `useState<MapBasis>('initial')`. 배치가 바뀌어도 유지된다. 새로고침·URL에는 반영하지 않는다(결정 대기). |
| 전달 | [`MapBasisContext`](../../src/features/map-basis/context.ts) | `LiveMap`이 `ExplorationPage` 전체를 감싼다. provider 밖(예시 경로 `/map-exploration/fixtures`, 단독 테스트)은 `initial`. |
| 스위치·토스트 | [`MapBasisSlot`](../../src/features/map-exploration/map-basis-slot.tsx), [`basis-switch.tsx`](../../src/features/map-basis/basis-switch.tsx) | 데스크톱은 AppShell의 `desktopMapOverlay`로 넣는다. 모바일은 [`MobileMapBar`](../../src/features/map-exploration/mobile-map-bar.tsx)가 같은 스위치와 토스트를 `mobileMapOverlay`에 그린다. |
| 상태 카드 | [`MapStatusSlot`](../../src/features/map-exploration/map-status-slot.tsx) | `basis` prop을 카드 `basis`로 넘긴다. 상태 쿼리 키(`['map','status']`)에는 기준을 넣지 않아 전환이 재요청을 만들지 않는다. |

기준을 읽는 컴포넌트가 context를 직접 소비한다. 권역 상세만 예외로, `ExplorationPage`가 정한 `detailBasis`를 `buildZoneDetail`의 `basis`로 받는다. 랭킹·리포트에서 연 권역(`zoneFromList`)이면 `vote`, 아니면 context 값이다. 패널이 열려 있는지는 슬롯 내용과 함께 마운트되는 `ListPanelSession`이 알리고, 닫힌 상태로 렌더하면 `zoneFromList`를 지운다. 그래서 패널을 다시 열어도 목록에서 누르기 전까지 지도 기준이다. 셸의 패널 상태를 밖으로 꺼내지 않아도 닫는 방법(지도 메뉴·접기 손잡이·Escape·월드컵 패널)이 모두 같게 처리된다. 랭킹과 리포트를 바꿔 열 때는 한 번의 commit 안에서 닫힘·열림이 이어져 닫힌 상태의 렌더가 없으므로 민심이 유지된다.

| 소비 지점 | 바뀌는 것 |
| --- | --- |
| [`map-surface.tsx`](../../src/features/map-exploration/map-surface.tsx) | 라벨 칩 값·색·기준 아이콘, 중심 점·선택 면 색, 마우스 카드의 켜진 줄, 지도 고지 문구(`민심 급지 · 서비스 데이터`) |
| [`zone-detail-basis.tsx`](../../src/features/map-exploration/zone-detail-basis.tsx) | 권역 상세 급지 카드, 초기 급지 안내 줄. 기준은 context가 아니라 `basis` prop으로 받는다. 목록 부제는 기준과 상관없다 |
| [`search-results.tsx`](../../src/features/search/search-results.tsx) | 구·권역 결과의 급지 칩 |

## 데이터: 두 기준의 표시값을 함께 만든다

[`live-source.ts`](../../src/features/map-exploration/api/live-source.ts)의 `cityViews`·`zoneViews`가 서버 응답 하나에서 `initial`·`vote` 두 [`GradeView`](../../src/features/map-basis/model.ts)를 만들어 `MapLabel.views`에 둔다. 기존 `grade`·`value`·`detail`은 `initial`과 같게 유지해 views가 없는 소비자와 예시 데이터가 그대로 동작한다. 렌더 시점에 `viewForBasis(item, basis)`로 현재 기준 값을 고른다.

| 대상 | 초기 급지 | 민심 급지 (`voteTier`가 있을 때) | 민심 급지 (`voteTier=null`) |
| --- | --- | --- | --- |
| 권역 칩 | `initialTier`를 소수 둘째 자리부터 버린 한 자리, 색은 그 표시값의 정수부([`tier.ts`](../../src/components/ui/tier.ts)). 값이 없으면 `—` 중립색 | `voteTier` 같은 방식 | `—`, 중립색(bg/neutral·text/tertiary). 급지 없는 칩·카드의 색은 [`ui.css`](../../src/components/ui/ui.css)의 `.ui-grade:not([data-grade])` 하나가 정한다 |
| 권역 카드 줄 | `{initialRankTotal}곳 중 {initialRank}위` | `{voteRankTotal}곳 중 {voteRank}위` | `표가 더 모이면 나와요` |
| 권역 상세 카드 | `{initialRankTotal}곳 중 {initialRank}위` | `급지가 나온 {voteRankTotal}곳 중 {voteRank}위` | 값 `모으는 중`, `표가 더 모이면 급지가 나와요` |
| 구 칩·카드 줄 | `initialTier`, `권역 {initialTierZoneCount}곳 평균` | `voteTier`, `표가 모인 {voteTierZoneCount}곳 평균` | `—`, `표가 더 모이면 나와요` |

- 초기 급지가 없으면 기존처럼 `정보 없음`·중립색이다. 순위가 `null`이면 `순위 정보 없음`이다.
- 프런트는 급지·순위·전환 여부·평균을 계산하지 않는다. `voteTier=null`을 초기 급지로 대체하지 않는다.
- 선택 권역·검색 대상·상세 응답·랭킹 preload처럼 상태로 보관된 `Zone` 객체도 `views`를 함께 가지므로, 기준을 바꾸면 재요청 없이 즉시 같은 기준으로 다시 그린다.
- 단지 순위(`zoneRank`)는 서버가 권역의 `rankingBasis`로 매긴 값이다. 화면 기준에 맞춰 다시 정렬하지 않고 안내 문구로 어떤 순위인지 밝힌다: `VOTE`면 투표 점수 순위, `INITIAL`이면 넓이당 대표 가격 순위다. 문구는 [지도 탐색 요구사항](../product/specs/map-exploration/requirements.md#상세와-데이터가-없는-상태)의 목록 부제 표를 따른다.

생성 타입([`generated.ts`](../../src/features/map-exploration/api/generated.ts), OpenAPI 사본 2026-11-20)에 `voteTier`·`voteRank`·`voteRankTotal`·`voteTierZoneCount`·`rankingBasis`가 이미 있고 런타임 검증도 이 필드를 확인한다. 타입 재생성은 필요하지 않았다.

## 전환 효과

지도 라벨의 칩만 [`LabelGradeChip`](../../src/features/map-exploration/label-grade-chip.tsx)을 쓴다. PC HTML과 같은 0.45초, `1-(1-t)^3` 곡선이다.

- 숫자: 기준이 바뀐 렌더에서 보이던 값을 시작점으로 잡고 `requestAnimationFrame`으로 소수 한 자리 글자를 바꾼다. 전환 중에 다시 바꾸면 그때 보이던 값에서 돌아간다. 데이터만 바뀌었거나, 한쪽이 `—`이거나, 새로 마운트된 라벨이면 바로 새 값이다. 접근성 이름은 처음부터 새 값이다.
- 색: `map-exploration.css`의 CSS transition이 맡는다. 같은 곡선은 `cubic-bezier(1/3, 1, 2/3, 1)`이다. 아이콘은 `currentColor`라 글자색을 따라간다. 선택 면은 HTML의 `fill .45s ease`를 따르고, 권역마다 다른 path 요소(`key`)라 다른 권역을 고를 때는 색이 이어지지 않는다.
- `prefers-reduced-motion: reduce`에서는 둘 다 끈다. 라벨 아래 중심 점은 이미지라 효과 없이 바뀐다.

## 배치

[`placeBasisSwitch`](../../src/features/map-exploration/map-basis-placement.ts)가 위치를 계산한다.

1. 왼쪽 레일·랭킹 패널·권역 상세·패널 손잡이의 오른쪽 + 8을 가려지지 않은 지도의 왼쪽으로 본다([지도 프레임](../../src/components/app-shell/use-shell-layout.ts)과 같은 기준).
2. 지도 위 16, 그 영역의 가로 가운데에 둔다.
3. 검색 입력·검색 결과·지도 조작·데이터 알림·SDK 오류와 겹치면, 겹친 상자가 모두 스위치 중심의 왼쪽에 있고 오른쪽에 자리가 있을 때만 오른쪽으로 비킨다. 아니면 그 상자 아래 8로 내리고 다시 가운데에 둔다.
4. 자리가 없으면 숨기고(`visibility:hidden`, `inert`, `data-placed="false"`) 다시 측정한다. 숨긴 스위치는 상자가 남아 있어도 상태 카드의 장애물에서 빠진다(`data-placed` 변경도 관찰).

이 규칙은 Figma `03 Screens`의 세 화면 좌표를 따른다. 스위치 중심이 패널 없음 992(=(64+1920)/2, 검색 80~420), 랭킹+권역 1379(=(838+1920)/2, 검색 838~1178)로, 가려지지 않은 지도의 가운데다. 디자이너 답(3-1, 2026-12-11)은 "검색창 끝과 오른쪽 끝 사이 가운데"라고 적었으나 '시안처럼'이라는 말과 세 화면 좌표가 모두 이 규칙과 맞아 시안 좌표를 따랐다(매니저 결정 2026-12-12). 글 그대로라면 각각 1170·1549라서 디자이너 확인을 #27에 요청한다. 구/권역 토글은 2026-12-12부터 확대 버튼 위 세로 토글이라 지도 조작 묶음(`.shell-map-controls`)의 일부로 피한다.

관찰 로직은 상태 카드 슬롯에서 [`useShellObstacles`](../../src/features/map-exploration/use-shell-obstacles.ts)로 추출해 두 슬롯이 함께 쓴다. 스위치 슬롯(`.exploration-basis-slot`)은 상태 카드의 장애물 목록에 들어가므로 상태 카드가 스위치를 피한다. 토스트는 2.4초 동안만 보이는 비대화형 요소라 장애물에 넣지 않는다.

| 1920×1080 실측(NAVER·개발 API, 2026-12-12) | 스위치 x · y | Figma x |
| --- | --- | --- |
| 패널 없음 | 917 · 16 | 907 |
| 권역 상세 | 1103 · 16 | 1099 |
| 랭킹 + 권역 상세 | 1300 · 16 | 1294 |

스위치 폭은 158px(Figma 171px, `배치표` → `초기`)라 x가 몇 px 다르고, 중심은 시안과 같다. 2026-12-12 검색 옆 구/권역 토글을 없애면서 검색 줄 상자도 340px 입력 폭으로 줄였다(이전에는 토글 자리까지 460px로 늘어나 장애물이 넓어졌다). 1920 랭킹+권역의 상태 카드는 스위치 옆 기본 자리(1648, 16)에 남고 펼친 팝오버만 스위치 앞까지 좁아진다.

768~1919px에서는 `placeBasisSwitchBesideSearch`가 대신 위치를 정한다. 검색창 왼쪽 끝과 지도 오른쪽 끝의 가운데(12/24 핸드오프 HTML의 계산), 검색창 오른쪽 8, 검색창 아래 8 왼쪽 맞춤 순서로 자리를 찾는다. 앞의 두 자리는 상태 칩 왼쪽 8까지만 쓴다. 아래로 내려가는 것은 세로 태블릿에서 검색창이 한 줄을 다 쓸 때뿐이다. 태블릿에서는 검색 결과를 장애물로 보지 않아, 결과가 둘째 줄 위에 겹쳐 열려도 스위치가 움직이지 않는다. 칩은 폭만 읽는다. 칩의 위치까지 읽으면 서로를 피하는 상태 카드 슬롯과 순환한다. PC의 HTML은 권역 상세만 열 때 상세 x가 80이라 스위치가 앱(상세 x 76)보다 2 오른쪽에 있다.

토스트는 스위치 가운데에 맞춘다. 768~1919px에서는 검색창 왼쪽 끝과 투표함 왼쪽 8 사이를 벗어나지 않는 만큼만 옮긴다. 슬롯이 스위치 중심에서 두 끝까지의 거리를 재어 `--basis-toast-start`·`--basis-toast-end`로 넘기고, 토스트 폭은 CSS `translate`의 `100%`가 맡아 글꼴이나 문구가 바뀌어도 다시 재지 않는다. 다른 폭에서는 두 변수를 지워 가운데에 둔다. 스위치가 둘째 줄에 있으면 투표함 옆에 자리가 없어 오른쪽 끝을 지도 오른쪽 16으로 잡는다. 이때 토스트는 투표함 위에 그려지지만 `pointer-events: none`이라 투표함이 눌린다.

## 접근성과 동작

- `role="radiogroup"`(`급지 기준`) 안 `role="radio"` 두 개. 선택된 항목만 Tab 순서에 있고 ←/→/↑/↓/Home/End가 초점이 있는 항목을 기준으로 선택과 초점을 함께 옮긴다. Alt·Ctrl·Meta 조합(예: Alt+← 뒤로 가기)은 브라우저에 남긴다. 보이는 글자는 `초기`·`민심`, 접근성 이름은 `초기 급지`·`민심 급지`다.
- 토스트는 항상 마운트된 `role="status"` 영역에 기준이 바뀔 때만 내용을 넣는다. 2.4초 뒤 비우며, 연속 변경은 시간을 다시 잰다. 처음 진입에는 알리지 않는다.
- `prefers-reduced-motion: reduce`에서는 토스트의 이동·투명도 애니메이션을 끈다.
- 슬롯은 click·pointerdown·dblclick·wheel·keydown 전파를 막아 지도 이동·선택이 일어나지 않는다. Escape는 막지 않아 스위치에 초점이 있어도 열린 상태 카드 팝오버가 닫힌다. 열린 상태 카드 팝오버는 document capture 바깥 클릭으로 닫히고 스위치는 한 번만 전환된다.

## 에셋

| 파일 | Figma | 사용 |
| --- | --- | --- |
| `public/assets/icons/basis-price.svg` | Icon/Basis/Price 914:2554 | 표 모양(2026-12-22). 스위치(20), 라벨 칩(12), 마우스 카드 줄(16), 급지 카드(16). CSS mask로 색을 쓰는 곳에서 정한다 |
| `public/assets/icons/basis-vote.svg` | Icon/Basis/Vote 914:2547 | 위와 같음 |
| `src/features/map-basis/assets/basis-swap.svg` | Map/Basis Toast 아이콘 934:4949 | 토스트 16 |

basis 아이콘은 export의 프레임 배경을 빼고 아이콘 path와 14×14 viewBox만 남겼다. path는 수정하지 않았다.

## 검증

| 종류 | 위치 | 내용 |
| --- | --- | --- |
| 단위 | `api/live-source.test.ts` | 두 기준 매핑, `voteTier=null` 모으는 중·대체 없음, 구 평균, views 없는 예시 라벨 유지 |
| 단위 | `map-basis-placement.test.ts` | 1920 세 경우 가운데, 오른쪽 비키기/아래로 내리기, 자리 없음, 좁은 화면의 가운데·검색창 옆·아래 배치 |
| E2E | `e2e/narrow-desktop.spec.ts` | 1280~1919px 스위치·칩 위치, 경계 폭, 패널 네 조합에서 토스트가 다른 요소를 덮지 않음, 1920·1279px의 토스트 가운데, 글자 폭이 달라질 때의 배치 |
| E2E | `e2e/tablet-map.spec.ts` | 768~1279px의 스위치 자리(한 줄·두 줄), 토스트가 화면과 패널 사이에 있음, 투표함 위 토스트의 층과 눌림, 검색 결과가 열려도 움직이지 않음 |
| RTL | `map-basis/basis-switch.test.tsx` | 라디오 의미·키보드(초점 기준·수정 키 무시)·토스트 2.4초·연속 변경 |
| RTL | `map-status-slot.test.tsx` | 놓인 스위치는 피하고 숨긴 스위치(`data-placed="false"`)는 장애물에서 제외 |
| RTL | `live-page.test.tsx` | 라벨 칩·상세 카드·순위 안내·상태 카드 기준 전환, 상태 재요청 없음 |
| 단위 | `label-grade-chip.test.tsx`, `detail-basis-origin.test.tsx` | 숫자 전환·되돌리기·`—`·동작 줄이기, 목록에서 연 상세의 기준 |
| E2E | `e2e/pc-behavior.spec.ts` | 목록에서 연 상세, 목록 스크롤 유지, 숫자(가짜 시계)와 색(전환을 멈추고 시각 지정)의 0.45초 전환 |
| E2E | `e2e/map-basis.spec.ts` | 1920×1080·1280×720 패널 없음/권역/랭킹+권역 위치와 충돌 없음, 기준 전환 시 라벨·마우스 카드·상세·상태 카드·고지, 모으는 중, 토스트 위치·사라짐, 팝오버 열린 채 전환, 키보드 |
| E2E | `e2e/mobile-map.spec.ts` | 모바일 스위치·토스트 자리, 상태 칩과 시트, 상세 시트, 검색 화면 |

## 알려진 한계

- 기준 유지 범위(새로고침·URL·다른 탭)는 제품 결정 대기다. 지금은 페이지 메모리에만 있다.
- 예시 경로는 views가 없어 기존 라벨·마우스 카드를 유지한다.
- 랭킹·리포트 패널은 늘 민심 급지라 이 스위치와 연결하지 않는다.
- 투표함(Map/Vote Button)은 상태 카드 컴포넌트 안 다음 grid 행이다(`map-vote-entry.tsx`). 배치 높이에 투표함(12+80)을 넣고, 말풍선 겹침은 슬롯이 같은 장애물 목록으로 판정한다(`voteBubbleBlocked`). 월드컵 열기는 `ExplorationPage`의 `desktopMapOverlay({ openWorldcup })`로 전달한다.

## 변경 이력

| 버전 | 날짜 | 변경 |
| --- | --- | --- |
| 0.16 | 2026-12-28 | 태블릿으로 넓히고 `placeBasisSwitchBesideSearch`로 이름을 바꿈, 임시 토스트 크기(`data-below-search`) 삭제 |
| 0.15 | 2026-12-27 | 문서 범위에 모바일을 적음 |
| 0.14 | 2026-12-27 | 모바일에서도 기준 전환 |
| 0.13 | 2026-12-24 | 목록 패널을 닫으면 `zoneFromList`를 지워 다시 열어도 지도 기준 유지 |
| 0.12 | 2026-12-24 | 목록에서 연 상세의 기준, 라벨 숫자·색 전환 효과 |
| 0.11 | 2026-12-24 | 글자가 넓게 그려져도 스위치가 검색창과 어긋나지 않게 실제 폭 전달, 내려간 토스트의 여백 축소 |
| 0.10 | 2026-12-24 | 좁은 데스크톱의 토스트를 검색창 왼쪽과 투표함 사이로 제한 |
| 0.9 | 2026-12-24 | 좁은 데스크톱에서 가운데 우선 배치, 구간을 1919px까지 확대 |
| 0.8 | 2026-12-24 | 초기 상세 순위 문구를 권역 카드 줄과 같은 `N곳 중 n위`로 통일, 내려간 스위치의 토스트 글자·여백 축소(임시) |
| 0.7 | 2026-12-22 | 1101~1623px에서 검색창 옆 배치, 내려간 스위치의 토스트 왼쪽 맞춤 |
| 0.6 | 2026-12-22 | 초기 아이콘을 표 모양으로 교체, 급지 카드에 기준 아이콘 추가 |
| 0.5 | 2026-12-19 | 투표함 배치·말풍선 숨김·월드컵 열기 전달 구조 |
| 0.4 | 2026-12-12 | 급지 숫자 버림·표시값 기준 색, 초기 급지 없음 `—` (디자인 답 1-2·L1) |
| 0.3 | 2026-12-12 | 검색 옆 구/권역 토글 제거로 1920 랭킹+권역도 가운데 자리, 상태 카드는 스위치 옆 기본 자리 유지, 디자이너 문구와 시안 좌표 차이 기록 |
| 0.2 | 2026-12-04 | 리뷰 수정: 모으는 중 칩·카드 중립색 적용(지도 CSS의 이전 덮어쓰기 제거), 숨긴 스위치를 상태 카드 장애물에서 제외, Escape 전파·수정 키·초점 기준 방향키, 마우스 카드 비활성 아이콘 색 |
| 0.1 | 2026-12-02 | 데스크톱 기준 스위치·토스트, 기준별 라벨·마우스 카드·상세·검색·상태 카드 연결 |
