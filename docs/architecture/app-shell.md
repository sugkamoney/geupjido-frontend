# 앱 화면 틀 구조와 구현 계획

> 상태: 기존 틀 develop 통합 완료 (PR #3 · d3971c5), 검색 슬롯 확장도 PR #5로 develop 통합 완료 · 리포트·내 기록 레일과 모바일 탭 연결 · 태블릿 패널 하나 · 버전: 2.11 · 갱신: 2026-12-30

제품 기준은 [앱 화면 틀 SDD](../product/specs/app-shell/README.md)다.
`feature/app-shell` 구현은 PR #3으로 develop에 병합됐다. 기존 workspace와 개발 서버는 사용자 요청으로 정리했다. 지도 PR #4와 검색 PR #5도 develop에 통합됐다. 현재 월드컵 소비자는 `feature/worldcup`에서 연결한다.

## 구조와 상태 경계

React/TS strict·Router·Vite와 기존 공통 UI/semantic 토큰을 유지한다.
`AppShell`은 데이터와 무관한 nav·panel·detail·search·map slot의 배치만 조합한다.
호출자는 선택 상세와 검색 문자열/결과 콘텐츠를 공급한다. 상세는 summary·actions·목록으로
나눠 받는다. 화면 틀은 패널 열림,
구/권역 표시 요청, 모바일 검색 편집과 시트 펼침 상태를 관리한다.
지도 slot에는 측정한 가려지지 않은 사각형과 표시 단위를 전달한다. 패널/시트·검색
콘텐츠·조작 버튼을 제외한 보수적인 사각형이며 전체 노출 영역의 polygon은 아니다.
화면이 너무 좁아 공간이 없으면 width/height가 0일 수 있다. 실제 이동과 zoom은 하지 않는다.
지도 어댑터는 후속에서 실제 이동·zoom 및 선택 연결을 맡는다.
`MapCommand` 콜백이 없으면 확대·축소·전체 보기는 비활성이다.
구/권역 토글은 [`LevelToggle`](../../src/components/app-shell/level-toggle.tsx) 하나이며 모든 배치에서 `.shell-map-controls` 맨 위의 세로형(40×80)이다. 지도 조작 묶음 안에 있으므로 기준 스위치·상태 카드는 따로 장애물로 등록하지 않고 `.shell-map-controls`로 피한다. 모바일은 상세가 열리면 CSS로 숨긴다.

`/`은 데이터 미연결 홈, `/app-shell`은 별도 fixture 검토 경로다.
검토용 콘텐츠는 `shell-preview.tsx`에만 있고 실제 데이터·API 계약이 아니다.
급지/단계 임계값·숫자·순위·가격·투표 비율을 fixture로 확정하지 않는다.
NAVER SDK, 네트워크 API, 검색 결과 알고리즘, 월드컵 모달은 추가하지 않는다.

## 랭킹 슬롯 연동

탐색 페이지는 `ranking={({ signal, onZoneSelected }) => ...}`으로 패널을 공급한다.
지역·지표 필터와 요청 상태는 탐색 페이지가 소유한다. 각 열림 구간은 별도의
`AbortSignal`을 가지며 닫기, 메뉴 전환, 모바일 경계 통과, 셸 제거 시 취소된다.
같은 구간의 연속 요청과 이후 지도·검색 입력은 탐색 페이지가 순서를 관리한다.
응답을 적용하기 전에 현재 요청인지와 `signal.aborted`를 확인하고, 성공 시 상세
상태를 반영하면서 `onZoneSelected()`를 호출한다. 실패 시 패널에서 재시도한다.

데스크톱(1280px 이상)에서는 레일 옆 랭킹 패널(1920px 이상 390px)과 권역 상세를 함께 배치하고, 태블릿은 [하나만](#태블릿-틀) 보인다.
지도 가용 영역은 두 패널의 실제 경계를 반영한다. 데스크톱에서 랭킹을 열면
패널에 포커스가 이동해 바로 Escape로 닫을 수 있다.

모바일의 랭킹과 리포트는 대화상자가 아니라 탭 화면이다([모바일 틀](#모바일-틀)). 재시도처럼
포커스된 컨트롤이 비동기로 제거되면 패널로 포커스를 복구한다.

## 모바일 틀

- **배치:** `layout.ts`가 폭과 높이로 `mobile`·`tablet`·`desktop`을 정하고 `<html data-layout>`에 적는다. 컴포넌트는 `useLayout()`,
  바뀌는 순간의 처리는 `useLayoutChange()`를 쓴다. 화면이 다시 그려지기 전에 불리므로 사라질 요소의 포커스를 옮길 수 있다.
  CSS는 `:where(html[data-layout='mobile'])`로 적어 우선순위를 바꾸지 않는다. 폭 조건을 `@media`에 다시 적으면 `layout.test.ts`가 실패한다.
- **키보드:** 입력칸에 포커스가 있는 동안 높이만 줄어든 변화로는 배치를 바꾸지 않는다. `index.html`의 `interactive-widget=resizes-visual`은
  키보드가 레이아웃 높이를 줄이지 않게 하고, 이를 따르지 않는 브라우저를 `layout.ts`가 처리한다.
- **탭:** 메뉴는 `aria-current="page"`를 쓴다(레일은 `aria-pressed`). 랭킹·리포트·내 기록(`mobileList`)이 열리면 지도와 검색만 `inert`다. 지도 가용 영역은 가려진 동안
  다시 재지 않아 돌아왔을 때 카메라가 그대로다. 지도에서 연 상세는 그리지 않고 두었다가 지도 탭에서 다시 보인다.
- **목록 위 시트:** `onZoneSelected()`가 불리면 셸이 그 열림의 `AbortController`를 기억하고, 같은 열림인 동안 상세를 목록 위에 그린다.
  탭을 옮기면 열림이 끝나므로 따로 지울 상태가 없다. `ShellDetail.onShowOnMap`을 넘기면 시트 맨 위에 [지도에서 보기]가 나오고 셸이 지도 탭으로 옮긴다.
  탐색 페이지는 이때 `onBasisChange('vote')`로 지도 기준을 바꾸고 권역을 다시 가운데로 맞춘다. 시트의 단지를 눌러 지도가 옮겨 갔을 수 있다.
  위치를 모르는 권역(공개된 지도에 없는 권역)에는 넘기지 않는다.
- **목록의 스크롤:** 모바일에서는 패널(`.ranking-panel`, `.weekly-report`)이 통째로 스크롤되고 랭킹은 제목 줄, 리포트는 제목 줄과 주차 탐색이 `sticky`다. 주차 탐색은 `top: 54px`에 붙고 둘 사이의 여백 8을 자기 안쪽에 가져 목록이 비치지 않는다. 준비 중 안내가 DOM에서 둘 사이에 있어도 `order: -1`로 붙어 있다. 고정 높이(54, 주차 탐색이 있으면 116)는 `scroll-padding-top`에도 적는다. 머리 상자는 `display: contents`라
  제목이 머리와 함께 올라가지 않는다. 태블릿·PC는 목록(`.ranking-scroll`, `.weekly-report__body`)만 스크롤되므로, 자리를 읽거나 되돌리는 코드는 두 경우를 모두 다룬다.
- **뒤로 가기:** `useBackLayer(open, onBack)`가 열린 것마다 기록 한 칸을 맡는다. 상세와 검색을 셸이 맡는다. 탭 화면인 랭킹·리포트·월드컵·내 기록은 쓰지 않는다.
  새 시트나 화면을 더할 때도 이것을 쓴다. [ADR-017](../history/ADR-017-mobile-tablet-layouts.md)
- **검색 열기:** 모바일의 검색은 누르기와 글쇠로만 열린다. `onFocus`로 열면 시트를 닫거나 다른 앱에서 돌아와 초점이 돌아올 때 다시 열린다.
  상세를 열기 전 자리가 검색 입력이면 닫을 때 지도 탭으로 초점을 보내 키보드가 뜨지 않게 한다. 데스크톱은 입력으로 돌아간다.
  태블릿 배치는 `hasTouchKeyboard()`(`pointer: coarse`)로 나눠 마우스면 입력으로, 터치면 열린 패널(월드컵 타임라인 포함)의 메뉴나 지도 메뉴로 보낸다.
- **시트 부품:** `BottomSheet`는 탭 바까지 덮는 모달 시트다. 어두운 곳, 손잡이를 40px 넘게 내림, Escape, 뒤로 가기로 닫힌다. 지도의 상태 시트, 내 기록의 60판 결과, 60판 결과의 공유 시트가 쓴다. 누르기 시작한 곳이 어두운 곳일 때만 닫는다. 시트가 겹치면 위의 시트만 닫힌다. React는 `cancel`을 조상 시트에도 전달하므로 받은 시트가 전파를 막는다.
- **자리 변수:** 지도 위에 고정하는 것은 `app-shell-mobile.css`의 `--shell-top`·`--shell-bottom`·`--shell-left`·`--shell-right`로 놓는다. 상세가 열리면
  `--shell-bottom`이 시트 위 12로 바뀌므로 칩과 전체 보기가 함께 올라간다. 칩은 전체 보기와 윗선을 맞추려고 이 값보다 4 아래에 둔다. 시트의 처음 높이는 `--shell-sheet`, 끝까지 올린 위쪽은 `--shell-sheet-top`이다.
- **상세 시트:** `DetailPanel`이 두 높이와 끌기를 맡는다. 모바일은 `.shell-detail-body` 하나가 스크롤되고 데스크톱은 `.shell-panel-list`가 스크롤된다.
  손가락은 떼는 순간(`pointerup`)에 처리하고 뒤따르는 click은 무시한다. Safari가 그 click의 `pointerType`을 `mouse`로 알리므로 종류를 보지 않고
  마지막에 누른 것이 손가락인지로 가른다. 시트가 움직인 뒤 그 자리에 온 것이 눌리지 않도록 `touchend`의 기본 동작도 막는다.
- **지도 중심:** `useMapFrame`은 시트의 `min-height`(처음 높이)로 가용 영역을 잰다. 시트를 올려도 값이 같아 지도가 움직이지 않는다.
- **끝까지 올린 시트:** `data-sheet-full`이 붙으면 검색·지도 버튼·모바일 지도 줄을 `visibility: hidden`으로 숨겨 포커스도 막는다.
- **월드컵 탭:** `worldcupTab`을 넘기면 월드컵이 탭 화면으로 열린 것으로 본다. 탐색 페이지가 `worldcup-host.tsx`의 값을 넘긴다. 열리면 목록의 세션을 끝내므로, 목록 위 시트에서 연 권역 비교도 끝나면 지도 탭의 그 상세로 돌아간다.
- **층:** 랭킹·리포트·내 기록 35, 어두운 막 36, 목록 위 상세 37, 탭 바 38, 전체 검색 50.
- **안전 영역:** `viewport-fit=cover`라서 화면이 노치 아래까지 그려진다. 모바일에 새로 고정하는 요소는 `--shell-tab-bar`와 `env(safe-area-inset-*)`로 자리를 비운다.

## 태블릿 틀

- **가려진 패널:** 상세가 열리면 셸의 `panelCovered`가 참이 되고 왼쪽 패널에 `inert`와 `data-covered`(`visibility: hidden`)를 준다.
  `display: none`이나 언마운트는 스크롤 자리를 잃고 랭킹의 필터와 요청 상태도 지운다. 세션도 끝내지 않아 `AbortSignal`이 그대로다.
- **메뉴:** `uncover(panel)`이 상세가 열린 때의 메뉴 누르기를 맡는다. 아래에 있는 패널이면 상세만 닫고 여는 동작을 건너뛰고,
  다른 패널이면 상세를 닫은 뒤 평소처럼 연다. 검색으로 연 상세였으면 초점은 누른 메뉴에 둔다. 입력으로 보내면 검색 결과가 목록 위에 다시 열린다. 지도 메뉴는 이 함수를 쓰지 않아 상세가 남는다.
- **포커스:** 목록에서 연 상세의 복귀 자리는 누른 줄이다(PC는 메뉴). 폭이 줄어 패널이나 손잡이가 가려지면 `useLayoutChange()`가
  상세의 닫기 버튼으로 옮긴다. 줄이 사라졌으면 그 패널의 메뉴로 간다.
- **위쪽 줄:** 폭은 `app-shell.css`의 변수로 두고, 세로(`max-width: 1023px`)에서 패널이나 상세가 열리면 검색 줄을 오른쪽 16까지 늘린다.
  스위치와 칩이 둘째 줄로 내려가는 것은 CSS가 아니라 [스위치](map-basis-switch.md)와 [칩](map-status-placement.md)이 검색창의 자리를 재서 정한다.
- **월드컵과 내 기록:** 월드컵은 셸 밖의 창이고 크기는 [월드컵 구조](worldcup.md#태블릿-창)에 있다. 내 기록은 다른 패널과 같다.
- **누르는 범위:** 공통 규칙(`pointer: coarse`)은 버튼을 44로 키운다. 태블릿과 모바일은 시안 크기로 되돌리고 `::after`로 누르는 범위만 넓힌다.
- 검증: `tablet-shell.test.tsx`(상태·포커스), `e2e/tablet-map.spec.ts`(좌표·겹침·잘림·스크롤 자리).

## 리포트 슬롯 연동

`report={({ signal, onZoneSelected }) => ...}`는 랭킹과 같은 `RailPanelContext`를 받는다. 셸은 랭킹·리포트를 하나의 레일 세션(`{ panel, controller }`)으로 관리해 한 번에 하나만 연다. 열림마다 새 `AbortController`를 만들고 닫기, 다른 패널(랭킹·리포트·타임라인·지도) 전환, 모바일 경계 통과, 셸 제거 시 취소한다. 같은 메뉴를 다시 누르면 세션을 유지한다. 패널 호스트는 `RailPanel`(`shell-panels.tsx`) 하나로 공유하며 `key`로 전환 시 다시 마운트해 데스크톱 패널 포커스를 옮긴다.

- 메뉴: `onReport`가 있으면 활성 버튼과 `aria-pressed`를 제공한다. 슬롯이 없고 `review`이면 비활성 자리 표시를 유지한다. 아이콘은 랭킹과 같은 mask 방식(`shell-nav-report`)으로 선택 색을 따른다.
- 배치: 리포트 호스트는 `.shell-left-panel.shell-report`(1920px 이상 390px)이며 컴포넌트가 자체 테두리와 본문 스크롤을 가진다. 다른 패널의 오른쪽 선은 호스트(`.shell-left-panel`)가 그리므로 컴포넌트가 또 그리지 않는다. 호스트 `aria-label`은 내부 제목 영역 ‘리포트’와 겹치지 않게 ‘리포트 패널’이다. 상세 x 좌표는 모든 패널에서 470px이다(1920px 기준, 랭킹+상세 시안 `926:2897`). 패널마다 다르게 두면 메뉴를 바꿀 때 상세·검색·기준 스위치·지도 중심이 함께 움직이므로 `--shell-detail-x`를 패널별로 나누지 않는다. 지도 frame과 지도 상태 카드는 기존 `.shell-left-panel` 장애물 규칙으로 패널을 피한다.
- 포커스: 일반 닫기·손잡이·Escape는 리포트 메뉴로, 데스크톱 권역 선택은 상세 닫기 버튼으로 이동한다. 상세를 닫으면 PC는 리포트 메뉴로, 태블릿은 누른 줄로 돌아온다. 손잡이 `aria-controls`는 열린 패널 또는 다시 펼칠 마지막 레일 패널(`shell-report`)을 가리킨다.
- 모바일: 랭킹과 같은 탭 화면이다([모바일 틀](#모바일-틀)). 리포트가 열린 채 모바일 경계를 넘으면 세션을 취소하고 포커스는 리포트 메뉴로 간다. 처음에 데스크톱에만 두었던 이유는 [ADR-010](../history/ADR-010-report-rail-desktop-entry.md)에 있다.

## 내 기록 슬롯 연동

`record={({ onClose }) => ...}`는 랭킹·리포트와 같은 레일 세션을 쓴다. 닫기 버튼은 패널이 직접 그리므로 `onClose`를 받는다. 모바일의 탭 화면에는 닫기 버튼이 없어 쓰지 않는다.

- 메뉴: 슬롯이 있으면 리포트 아래에 [내 기록]을 둔다. `review`에도 자리 표시를 두지 않는다. 레일 아래에 있던 익명 사용자 동그라미는 같은 정보를 패널이 보여 주므로 지웠다.
- 배치: 호스트는 `.shell-left-panel.shell-record`이며 스크롤은 호스트가 맡는다. 상세 x 좌표는 랭킹·리포트와 같다.
- 폭: 탐색 페이지(실제 지도와 예시 경로)는 늘 이 슬롯을 넘긴다.
- 모바일: 랭킹과 같은 탭 화면이다(`mobileList`). 모바일 경계를 넘으면 다른 패널처럼 세션이 끝나고 포커스는 그 메뉴로 간다.

## 파일 경계

- `types.ts`: ShellDetail/ShellSearch/AppShellProps, DisplayLevel/MapCommand/MapFrame 슬롯 계약.

- `src/components/app-shell/app-shell.tsx`: 슬롯 API와 레이아웃 조합, focus 이동.
- `shell-navigation.tsx`, `shell-panels.tsx`, `shell-search.tsx`: nav/패널/편집 영역.
- `layout.ts`: 배치 판정과 `<html data-layout>`, 상태 칩을 쓰는 폭(`useStatusChip`), 세로 태블릿(`usePortraitTablet`). `back-layer.ts`: 휴대폰 뒤로 가기. `bottom-sheet.tsx`: 모달 시트.
- `use-shell-layout.ts`: 지도 여백 측정·가상 키보드 viewport 반영.
- `app-shell.css`, `app-shell-mobile.css`: components 레이어 스타일, 크기·겹침·목록 overflow. 모바일 규칙은 뒤의 파일에 있다.
- `src/app/shell-page.tsx`, `shell-preview.tsx`: 홈/검토 fixture 컨테이너.
- `app-shell.test.tsx`, `tablet-shell.test.tsx`, `e2e/app-shell.spec.ts`, `e2e/tablet-map.spec.ts`: 상태·focus·실제 배치 검증.

## 데스크톱 폭 구간 구현

[제품 기준](../product/specs/app-shell/requirements.md#데스크톱-폭-구간)의 폭은 `app-shell.css`의 `--shell-panel`, `--shell-detail`, `--shell-search`로 두고 미디어쿼리에서 바꾼다. 상세와 검색의 x는 이 값으로 계산한다.

- 768~1919px의 검색 줄은 스위치와 칩 자리(8 + 스위치 + 8 + 칩 + 16)를 뺀 폭까지만 쓴다. 가장 좁은 1280px에서 패널과 상세를 함께 열어도 267이 남아 스위치가 내려가지 않는다.
- 칩 폭 `--shell-chip`과 스위치 폭 `--shell-basis`의 기본값은 시안의 115와 158이다. 같은 글꼴도 운영체제에 따라 몇 px 넓게 그려지고 오류 글은 칩을 약 160까지 넓히므로, `MapBasisSlot`이 실제 폭을 재어 더 크면 올림해 덮어쓴다. 기본값으로만 자리를 남기면 글자가 넓은 환경의 1280px에서 자리가 모자라 스위치가 아래로 내려간다. 검색창은 두 값을 쓴 뒤에 잰다.
- 화면을 그릴 때는 `useStatusChip()`, 배치를 잴 때는 `hasStatusChip()`을 쓴다. 태블릿이거나 1919px 이하 PC면 참이다. 잴 때 직접 읽어 경계를 넘는 순간 이전 값을 쓰지 않는다. 두 함수의 범위는 CSS(`app-shell.css`, `ranking-panel.css`)의 1919px과 함께 바꿔야 한다.
- 검색창 안내 글은 `shell-search.tsx`가 실제 폭을 재서 고른다. 기준은 모바일 170, 그 밖에는 200이다.
- 타임라인 소개 그림은 128 높이로 자르던 것을 좁은 패널에서 전체 비율로 보인다. 그대로 두면 오른쪽이 잘린다. 그림의 원본 크기를 `width`·`height` 속성으로 적어, 그림이 늦게 떠도 자리가 미리 비어 있고 아래 목록이 밀리지 않는다.
- 검증: `e2e/narrow-desktop.spec.ts`가 1280~1919px의 시안 좌표, 경계 폭, 패널 조합별 겹침을 확인한다.

## 검토용 responsive 구현값

모바일 배치에서 하단 nav/시트/전체 검색을 사용한다. 768px은 최소 지원 폭이 아니다.
1920 기준 폭과 상세 x 좌표는 핸드오프를 따른다. 좁은 desktop에서도 레일·패널·상세
폭을 우선 유지하되 검색 줄은 남는 폭에 맞추고 전환을 아래로 감을 수 있다.
자동 패널 접기는 추가하지 않는다. 두 패널을 나란히 둘 수 없는 1279px 이하는 [태블릿 틀](#태블릿-틀)을 쓴다.
짧은 화면에서는 고정 요약을 제한하고 그 영역의 세로 스크롤을 허용해 닫기를 유지한다.
모바일 시트의 높이는 [모바일 틀](#모바일-틀)의 자리 변수로 정한다.
`100dvh`, safe area와 visualViewport resize를 사용한다. 실제 iOS 키보드 검증은 별도다.

z-index는 map 0 / map overlay 10 / search·control 20 / panel 30 /
search results 40 / modal 50. nav는 panel과 같은 층, 모바일 검색은 모달층이다.
목록은 min-height:0·overflow:auto·overscroll-behavior:contain으로 부모 scroll과 구분한다.
공통 UI CSS는 재작성하지 않고 global에서 새 CSS도 layer(components)로 가져온다.

## 실행 계획

> 실행 방식: 이 세션에서 직접 구현(executing-plans). 제품 문서/기술 계획을 먼저 기록하고 사용자 승인 범위에 따라 계속 진행한다.

### Task 1: 상태와 슬롯

- [x] `app-shell.test.tsx`에 패널 복원, 구 전환/선택 해제, 상세 focus 복귀와 검색 유지 테스트 작성.
- [x] `pnpm test -- app-shell`을 실행해 실제 미구현 실패를 확인.
- [x] AppShellProps(상세/검색/지도 callback), AppShell, nav/패널/검색 조합 구현.
- [x] 같은 테스트를 다시 실행해 통과 확인.

### Task 2: responsive와 fixture

Task 1의 상세/검색/지도 slot을 소비해 `/`와 `/app-shell`을 구성한다.

- [x] 브라우저에 1920 좌표/패널 조합, 1280/1440·320 긴 문구, 목록 scroll·touch·keyboard 테스트 작성.
- [x] `pnpm test:e2e e2e/app-shell.spec.ts`로 실패 확인.
- [x] 레이어 CSS·viewport 측정·아래 시트 드래그와 전체 검색 focus 준비.
- [x] 데스크톱 Chromium·모바일 Chromium/WebKit에서 통과 확인.

### Task 3: 검증과 기록

- [x] Figma 레일/시작 구역/상세 머리/Level Toggle context 확인, 레일/설명 그림 원본 자산과 출처 기록.
- [x] `pnpm check` 및 전체 브라우저 검사와 원본 시각 대조.
- [x] 독립 코드 리뷰, 발견 사항 수정·필요한 실패→성공 검증.
- [x] SDD/INDEX/통합 현황과 검사 기대·실제/미실행 사유 갱신 후 한국어 커밋.

## 리뷰 초점

숨은 패널의 focus, 상세 닫기의 focus 대상 제거, breakpoint 전환 중 숨은 focus,
긴 글자/짧은 높이에서 헤더 접근, 시트 드래그와 목록 터치 스크롤 구분을 확인한다.

## baseline

frozen 설치 통과. 기존 `pnpm check`(RTL 8개·토큰/타입/lint/format/build)와
기존 브라우저 18개 통과. 4173 포트가 비어 있음을 확인해 Playwright가 사용했다.
내장 브라우저는 연결 초기화에서 sandbox metadata 환경 오류로 사용할 수 없었다.
프로젝트 Playwright로 배치·브라우저 검증을 수행한다.

## 실행 결과와 시각 대조

코드 작성·수정은 100% AI로 수행했다. `feature/app-shell`에 커밋하며
통합 대상은 develop이다. 최초 구현 요청은 커밋까지였고, 이후 사용자 요청으로 feature push와 PR #3 생성을 진행했다.
당시 세션은 merge를 수행하지 않았고, 이후 PR #3이 develop `d3971c5`에 병합됐다.
후속 PR은 `.github/pull_request_template.md`와 [PR 규칙](pull-request-convention.md)을 적용한다.

| 검사 | 기대 | 실제 결과 |
|---|---|---|
| `pnpm install --frozen-lockfile` | 잠금 파일 변경 없이 설치 | 통과, package/lockfile 변경 없음 |
| `pnpm check` | 토큰 생성 일치·타입·lint·format·RTL·build 통과 | 통과, RTL 15개(기존 8 + 화면 틀/포인터 7), 운영 빌드 성공 |
| `pnpm test:e2e --workers=3` | 기존 UI 회귀와 화면 틀 브라우저 시나리오 통과 | 40개 통과, 14개 플랫폼 적용 제외, 실패 0 |
| 1920 패널 조합 | 64/390/360/340 폭·상세/검색 좌표 | 패널 접기·상세 닫기/구 전환 후 좌표까지 통과 |
| 패널 scroll·focus | 헤더 고정·목록 독립·숨은 콘텐츠 탐색 제외 | 휠/End 키, 패널 복원, 상세 origin 복귀 통과 |
| 반응형/긴 글자 | 1440/1280/800/320 및 667×375에서 가로 넘침 없음 | 닫기 버튼 bounds와 focus 복귀·200% 글자 확대 시뮬레이션 통과 |
| 모바일 검색 | 진입/지우기/닫기/Escape·IME·Tab 순환·짧은 높이 | Chromium/WebKit 통과, 390×460 전체 편집 영역과 44px 입력 줄 확인 |
| 모바일 상세 | 접힘 카드/버튼, 펼침 단계/목록, 터치/키보드 | 탭·Enter 및 Chromium의 실제 touch 이벤트 stream으로 드래그/목록 scroll 통과 |
| 지도 frame | 검색/결과/패널/조작에 가리지 않는 slot 경계 | 좁은 desktop 재배치와 search/control 영역 제외 회귀 통과 |
| 로컬 자산 | 표시 이미지 로드 | 로고·설명 이미지·공통 아이콘 naturalWidth 확인, nav mask와 원본을 시각 대조 |

14건 제외: desktop 전용 좌표/resize/frame 검사는 모바일 project에서 제외하고,
전체 검색 검사는 desktop에서 제외했다. 터치 드래그 stream은 CDP를 지원하는
모바일 Chromium에서 실행했다. WebKit은 tap·키보드·목록 End 검사를 실행했으며
물리적 터치 swipe 검증을 대신하지 않는다. 브라우저 구성은 desktop Chromium,
Pixel 7 Chromium, iPhone 13 WebKit이다. Chrome/Edge/Safari 실제 최신 안정 버전과
물리 기기·VoiceOver·운영 배포·실제 NAVER/API·최초 구현 단계의 GitHub CI는 미실행이었다. 이후 PR #3에서 발생한 실패는 아래 보완 기록을 따른다.
각각 실제 환경 또는 후속 기능/PR 범위가 필요하기 때문이다.

Figma 메인 `594:21211`을 캡처하고 레일 `594:21246`, 시작 `594:21260`,
상세 머리 `594:21300`, 구/권역 `594:21334`의 고해상도 context를 읽었다.
1920 렌더의 레일·메뉴·시작 그림·패널 손잡이·상세 머리·검색/전환을 원본과 대조했다.
원본 지도·급지·순위·검색 결과는 기능 범위 밖이므로 모사하지 않았다.
fixture 요약/목록은 회색의 별도 표시이며 전체 화면 pixel 일치를 주장하지 않는다.
모바일은 Figma 화면이 없는 참고 HTML/MD 방향을 검토해 WebKit 캡처와 대조했다.
390×844는 비교 크기이며 최소 지원값이 아니다. WebKit preset 390×664와 짧은 높이에서는
요약 overflow를 허용한다. 가상 키보드는 visualViewport와 높이 축소로 준비했으며
실제 iOS/Android 키보드와 주소창·회전 조합은 후속 실기기 검사다.

## 실패에서 수정한 항목과 리뷰

처음 단위 검사는 미구현 모듈 import 실패를 확인했다. 브라우저 실행 초기에는
TS 검사에서 테스트 API의 `exact` 옵션 불일치와 미사용 변수/DOM iterable 오류를 수정했다.
모든 최종 검사는 이 실행 오류를 해결한 후 실제 운영 빌드에 대해 수행했다.

상세 focus 복귀는 pointer capture와 focus capture를 함께 기록한다. WebKit 버튼 클릭은
native focus를 보장하지 않으며, 과거 pointer origin만 쓰면 나중의 keyboard trigger를
놓친다. Safari는 누른 버튼 대신 그 버튼을 감싼 focus 가능한 요소(리포트의 스크롤 영역 등)에
focus를 주므로, 방금 누른 요소를 감싼 요소의 focus는 기록을 바꾸지 않는다. breakpoint가 CSS를 먼저 숨겨 BODY로 focus를 옮길 수 있어 마지막 focus 요소를
기록하고 남아 있는 nav/상세 닫기/검색 input으로 복구한다.

시트 손잡이의 touch-action:none이 공통 button 규칙에 밀려 pointercancel이 발생한 것을
실제 이벤트 stream으로 확인하고 손잡이 선택자를 보완했다. 터치·펜의 드래그/탭은 pointerup에서 한 번 처리하고 후속 호환 click은 무시한다.
마우스·키보드 click은 유지한다. Linux CI에서 호환 click이 생략되는 경우까지 보완했다. 검색 전체 화면의 inset 우선순위와 입력 줄 flex도
캡처에서 발견하고 실패 테스트 후 수정했다.

`requesting-code-review` 스킬에 따른 독립 읽기 전용 리뷰를 수행했다.
키보드 상세 origin, 양방향 breakpoint focus, 좁은 desktop 검색의 지도 frame 계산을
Important로 확인해 모두 회귀 테스트 실패→성공으로 수정했다. control/result frame 누락은
slot 계약과 관련되므로 Minor 제안도 Important로 재분류해 같은 수정 패스에서 해결했다.
남은 코드 리뷰 결함은 없으며 실제 환경 검증과 미정 제품 정책은 아래 경계에 남는다.

리뷰에서 판단을 유보한 범위는 정확한 Figma 생김새, 최종 모바일 지원 정책, 실제
SDK/API/검색 결과/월드컵/지표, 랭킹·리포트 운영 노출, 색상 대비 준수,
실기기 키보드/VoiceOver/gesture와 운영 배포·브라우저 버전 보장이다.
생김새는 위 원본 대조로 확인했고 나머지는 사용자 지정 범위 또는 승인 미정 정책에
따라 후속에 남겼다. 색상 변경 없이 WCAG 대비 준수를 주장하지 않는다.

검토 서버: `http://127.0.0.1:5174/app-shell` (시작 전 빈 포트 확인).
테스트 preview는 4173을 사용하고 실행 후 종료한다. 서버 포트는 제품 정책이 아니다.

## PR #3 CI 보완

최초 CI [38356143404](https://github.com/sugkamoney/geupjido-frontend/actions/runs/38356143404)는
품질 검사를 통과한 뒤 터치 드래그→탭 접기 시나리오 1개가 실패했다(39 통과/14 제외).
macOS에서는 CI 옵션으로 5회 통과했지만 같은 Playwright 1.64.0의 Ubuntu arm64 컨테이너에서
운영 빌드로 10회 모두 재현했다. 실제 입력 로그에서 다음 탭의 pointerdown/up은 발생하고
click은 발생하지 않았다. 탭 처리를 합성 click에 맡긴 구현이 원인이다.

터치/펜은 pointerup에서 이동량에 따라 드래그 또는 탭을 처리하고, 호환 click을 무시해
중복 처리를 막는다. detail=0 활성화와 마우스 click은 유지한다. 클릭이 없는 탭/후속 클릭/
키보드 활성화를 검증하는 회귀 2개를 먼저 실패시키고 수정 후 통과시켰다.
수정 후 Linux 같은 재현은 10회 모두 통과했다. 테스트 제외·재시도·대기 시간은 늘리지 않았다.
컨테이너는 GitHub amd64 runner의 대체가 아니며 최종 PR #3은 병합됐으며 원격 검사 기록은
[PR #3 checks](https://github.com/sugkamoney/geupjido-frontend/pull/3/checks)에서 별도로 확인한다.
설명은 [QA-FE-005](../learning/frontend/q-and-a/QA-FE-005-touch-release-ci.md)에 보존한다.

## 지도 소비자 연결

지도 탐색은 기존 frame/MapCommand·detail/search 계약을 재사용한다. `displayLevel`과 제어형 `sheetExpanded`/`onSheetExpandedChange`를 선택적으로 추가해 지도 zoom에 따른 표시와 시트 높이를 연결했다. 기존 자체 상태 소비자와 pointerup 동작은 유지한다. 상세 닫기는 선택 상태가 제거된 렌더 후 origin 생존 여부를 확인한다. 낮은 zoom에서 origin 라벨/핀이 사라지면 지도 메뉴로 복귀한다. 현재 홈은 명시적 지도 검토 화면, `/app-shell`은 기존 회귀 fixture다. [지도 구현](map-exploration.md)을 따른다.

## 검색 소비자 확장

검색은 기존 슬롯의 optional resultsOpen/onResultsOpenChange/inputProps/onKeyDown과 결과 render callback을 소비한다. finishSelection은 모바일 편집을 닫고 입력으로 복귀시키며 focusInput은 편집을 유지한 채 재시도 focus만 복원한다. 기존 preview ReactNode 결과는 유지한다. frame은 실제 결과 열림으로도 재측정해 카메라 anchor를 갱신한다. 검색 pointer origin은 제거될 option이 아닌 입력으로 기록한다. 검색 실제 선택의 onSelection callback은 상세가 이미 열렸어도 복귀 origin을 입력으로 갱신한다. 모바일에서 닫힌 focused 입력의 새 입력·방향키는 편집을 다시 열고, IME가 소비한 키는 제외한다. 기존 배치 전환 callback은 편집과 결과 열림을 함께 닫아 숨은 결과와 ARIA 상태가 어긋나지 않게 한다. [검색 구조](search.md)를 따른다.

## 월드컵 소비자 확장

월드컵은 optional onWorldcupStart·timelineHeader·timelineVisible 슬롯을 추가한다. 시작 callback에 trigger 요소를 전달해 닫은 뒤의 focus 복귀에 사용한다. 데스크톱·태블릿은 창이고, 모바일은 `worldcupTab`이 알리는 탭 화면이다. 모바일은 화면 안의 버튼으로 나갈 때만 그 요소(없으면 선택된 탭)로 돌려주고, 다른 탭을 눌러 나가면 누른 탭에 둔다. timeline 표시 여부는 source가 정하고 기존 AppShell 검토 경로는 callback이 없으면 기존 준비 안내를 유지한다. [월드컵 구조](worldcup.md)를 따른다.

## 모바일 짧은 화면 검색 E2E 대기 조건

모바일 셸 높이는 CSS가 아니라 `useShellViewport`가 visualViewport `resize`에서
쓰는 `--shell-viewport-height`로 정한다. 너비는 viewport 변경 즉시 레이아웃에 반영되지만
높이는 다음 렌더링 프레임의 resize 이벤트 뒤에 반영된다. 그 프레임 안에서는 resize 처리가
레이아웃보다 먼저 실행되므로, 사용자에게 그려지는 첫 프레임과 ResizeObserver 첫 알림은 이미
새 높이다. 늦은 값은 그 프레임 전에 레이아웃을 동기로 읽을 때만 보인다.

`e2e/app-shell.spec.ts`의 짧은 화면 검색 시나리오는 `setViewportSize` 뒤 dialog의 `y === 0`만
기다리고 box를 한 번 더 읽었다. 전체 검색 dialog는 리사이즈 전에도 `y`가 0이라 이 대기는
아무것도 기다리지 않았다. 부하로 다음 프레임이 늦으면 이전 높이(Pixel 7 839px)를 읽었다.
이제 x·y·너비·높이 전체를 `expect.poll`로 기다린다. resize 처리를 150ms 늦춘 대조
실험에서 기존 대기는 6회 중 5회 실패했고, 새 대기는 6회 모두 통과했다.
제품 코드는 바꾸지 않았다. 설명은 [QA-FE-015](../learning/frontend/q-and-a/QA-FE-015-visual-viewport-height-e2e-wait.md)에 둔다.

## 변경 이력

| 버전 | 날짜 | 변경 |
|---|---|---|
| 2.11 | 2026-12-30 | 모든 패널에서 상세의 x를 470으로 통일, 패널의 오른쪽 선은 호스트만 그림(리포트 제외) |
| 2.10 | 2026-12-29 | 겹친 시트에서 Escape가 위의 시트만 닫도록 `cancel`의 전파를 막음 |
| 2.9 | 2026-12-29 | 모바일 리포트의 주차 탐색 고정, 검색창 안내 글의 모바일 기준 폭 |
| 2.8 | 2026-12-29 | Safari에서 리포트 줄로 연 상세를 닫으면 초점이 그 줄로 돌아가도록, 누른 요소를 감싼 요소의 포커스는 기록하지 않음 |
| 2.7 | 2026-12-28 | 내 기록 슬롯을 모든 폭에서 사용, 슬롯이 사라질 때의 포커스 처리와 익명 사용자 동그라미 삭제 |
| 2.6 | 2026-12-28 | 태블릿에서 검색으로 연 상세를 닫을 때 마우스는 입력, 터치는 메뉴로 초점을 보냄 |
| 2.5 | 2026-12-28 | 태블릿 틀 추가, PC 경계 1280, `useNarrowDesktop`을 `useStatusChip`으로 바꿈, 내려간 스위치용 검색 폭 계산과 768~1100px 임시 배치 삭제 |
| 2.4 | 2026-12-28 | 내 기록 슬롯을 모바일 탭 화면으로 표시(`mobileList`), 모바일 경계를 넘을 때의 포커스를 내 기록 탭으로 변경 |
| 2.3 | 2026-12-27 | 모바일 리포트 탭, 목록 전체 스크롤, [지도에서 보기] 연결 |
| 2.2 | 2026-12-27 | 모바일 월드컵을 탭 화면(`worldcupTab`)으로 연결, 월드컵의 뒤로 가기 칸 제거, 나가는 방법별 초점 복귀, 목록을 떠난 시트를 처음 높이로 돌림 |
| 2.1 | 2026-12-27 | 모바일 자리 변수와 두 높이의 상세 시트, 세로 토글 하나로 통일, `collapsedSelection`·`expandedSummary` 삭제 |
| 2.0 | 2026-12-27 | 배치 판정을 `layout.ts`로 모으고 모바일 탭 화면·목록 위 시트·뒤로 가기·안전 영역 추가 |
| 1.9 | 2026-12-27 | 실제 지도에서도 내 기록 슬롯 사용 |
| 1.8 | 2026-12-26 | 내 기록 슬롯(`record`)과 메뉴 추가 |
| 1.7 | 2026-12-24 | 타임라인 소개 그림의 자리를 원본 크기 속성으로 미리 비움 |
| 1.6 | 2026-12-24 | 검색창이 남기는 칩·스위치 자리를 실제 폭으로 계산 |
| 1.5 | 2026-12-24 | 좁은 구간을 1919px까지 확대, 검색창 폭 계산을 칩 폭 기준으로 변경 |
| 1.4 | 2026-12-22 | 1101~1246px에서 넓은 칩과 검색창 사이 8 유지 |
| 1.3 | 2026-12-22 | 1101~1623px 폭 구간을 CSS 변수와 `useNarrowDesktop`으로 추가 |
| 1.2 | 2026-12-12 | 구/권역 토글을 `LevelToggle`로 분리, 데스크톱은 지도 조작 묶음의 세로 토글·모바일은 검색 아래 가로 토글. 768~1100에서 상세 폭을 지도 조작 묶음 앞까지로 제한, 경계를 넘을 때 토글 초점 유지 |
| 1.1 | 2026-12-04 | 모바일 짧은 화면 검색 E2E가 높이 반영까지 기다리도록 대기 조건 수정 |
| 1.0 | 2026-12-02 | 리포트 슬롯·레일 세션 공용화·데스크톱 전용 리포트 메뉴 |
| 0.9 | 2026-10-15 | 월드컵 시작·타임라인 슬롯과 모바일 직접 진입 연결 |
| 0.8 | 2026-10-14 | develop 지도 리뷰 보완과 검색 슬롯 통합 |
| 0.7 | 2026-10-14 | 모바일 검색 재진입·실제 선택의 상세 focus origin 갱신 |
| 0.6 | 2026-10-14 | 검색 슬롯 확장 및 지도 PR #4 짧은 목록·고정 선택 슬롯·접힘 focus 보완 (분기별 기록 통합) |
| 0.5 | 2026-10-14 | 저줌 선택 overlay 제거 후 focus 복귀를 닫힌 렌더에서 처리 |
| 0.4 | 2026-10-14 | PR #3 병합 현황과 지도 소비자의 선택적 제어 계약 반영 |
| 0.3 | 2026-10-13 | PR #3 Linux 터치 CI 실패를 재현하고 pointerup 처리·회귀 2개 추가 |
| 0.2 | 2026-10-13 | 화면 틀 구현·독립 리뷰 보완·브라우저/시각 검증 결과와 후속 제한 기록 |
| 0.1 | 2026-10-13 | 상태/슬롯/반응형 기술 경계와 구현 계획, baseline 기록 |
