# 지도 탐색 구조·구현 계획·검증

> 상태: 실제 API 화면 연결 · 실제 SDK 결합·모바일 실기기 검증 별도 · 버전: 0.15 · 갱신: 2026-12-30

현재 기본 화면의 실제 API 연결은 [별도 구조 문서](map-api-ui-integration.md)를 따른다.
아래 과거 fixture·SDK 구축 시점의 API 제공/검증 기록과 현재 상태를 구분한다.

## 목표와 구현 경계

[제품 SDD](../product/specs/map-exploration/README.md)를 구현한다. React/TS·기존 AppShell·공통 UI·Figma 토큰을 재사용한다. 사용자 승인 범위에 따라 구현·검증·커밋했고 후속 요청으로 push와 PR #4 생성을 진행했다. 코드리뷰 보완은 PR #4에 반영됐고, 2026-10-14 develop 1cf3013에 병합됐다. 검색은 이 기준에서 구현한 PR #5로 develop `49f9e5b`에 통합됐다. 현재 월드컵은 기존 지도 선택 경계로 연결한다.

## 데이터와 어댑터

백엔드 develop은 2026-10-13 및 2026-10-14 읽기 전용 GitHub 조회에서 `dfb7cc4282979232f616113dd25704ee0b38b405`다. recursive tree에는 batch 외부 수집 DTO가 있지만 제품 controller·지도 OpenAPI가 없다. backend 파일은 변경하지 않는다.

`src/features/map-exploration/types.ts`의 UI 타입은 잠정 수기 계약이다. 백엔드 생성 OpenAPI가 아니다. `fixtures.ts`는 명시적 검토용 데이터이며 좌표는 가상 평면의 local point다. WGS84/실제 경계/거래가/투표 집계로 사용하지 않는다. 실제 공급자는 검증된 source CRS와 GeoJSON geometry, 표시 grade/stage, 정렬된 단지 목록을 제공해야 한다. 임의 180m/310m 보정은 하지 않는다.

`MapAdapter`는 camera snapshot·subscribe·project/unproject·frame·center/fit·pan/zoom·destroy를 공급한다. 현재는 `FixtureMapAdapter`다. 실제 SDK adapter는 같은 선택 계약에 연결하되 SDK pixel projection으로 남는 영역 중심을 계산한다. fixture 투영을 실제 좌표에 재사용하지 않는다.

상세 `ExplorationSource.loadZone(id, signal)`은 교체 가능하다. 권역 변경/닫기/unmount마다 AbortController를 취소하고 request identity도 확인해 취소를 무시하는 공급자의 늦은 응답까지 차단한다. ID별 렌더와 중복 제거를 사용한다. 상세 실패는 해당 권역에만 안내·재시도를 제공한다.

## 파일과 단계별 계획

실행 방법은 executing-plans, 기능 검증은 test-driven-development를 적용한다.

### Task 1: 지도 모델과 대체 어댑터

- [x] `model.test.ts`에서 12.49/12.5·14.49/14.5, 면 alpha, 선택 우선 충돌, 세대순 이름, fit/frame·카메라 이동 차이를 실패로 확인한다.
- [x] `types.ts`, `model.ts`, `fixture-adapter.ts`, `fixtures.ts`를 구현한다. 모델은 `visibleLabels`, `visibleApartments`, `layoutOverlays`, `polygonOpacity`, adapter는 `MapAdapter` 계약을 제공한다.
- [x] `pnpm test -- src/features/map-exploration/model.test.ts` 통과 확인.

### Task 2: 상세·선택·지도 입력

- [x] `exploration.test.tsx`에서 핀/목록 이동 차이, 닫기·구 해제, 상세 취소·늦은 응답, 재시도·중복·unmount 검사를 먼저 실패시킨다.
- [x] `exploration-page.tsx`, `map-surface.tsx`, `zone-detail.tsx`, `use-zone-detail.ts`, `map-exploration.css`를 추가한다. source/adapter를 주입하고 기존 shell map/frame/command/detail/search 계약을 연결한다.
- [x] AppShell에 선택적 제어 표시 단위와 모바일 목록 선택 시 시트 접힘 요청을 추가하되 기존 fixture 계약·pointerup 처리는 유지한다.
- [x] 지도 입력은 pointer capture·pan/pinch·double tap·keyboard를 처리하고 overlay 선택은 touch pointerup에서 1회 처리한다. hover timer는 이동/선택/unmount에 정리한다.
- [x] `pnpm test` 통과 확인.

### Task 3: 브라우저·시각 검증과 기록

- [x] `e2e/map-exploration.spec.ts`에 desktop/mobile Chromium/WebKit의 선택·frame·focus·scroll·touch/keyboard·작은 화면 시나리오를 추가하고 실패→성공 확인.
- [x] `pnpm check`, 기존 UI/shell 포함 `pnpm test:e2e --workers=3` 실행, Figma와 캡처 대조.
- [x] SDD 4개·INDEX·통합 현황·이 문서에 기대/실제·미실행 사유 기록하고 한국어 규칙으로 커밋.

## 리뷰 초점

- 핀 클릭으로 상세가 열릴 때 frame 변경이 카메라를 움직이지 않아야 한다.
- 선택 권역/단지가 zoom 아래에서도 한 번만 렌더되어야 한다.
- 닫거나 빠르게 선택을 바꾼 후 오래된 상세 응답은 표시되지 않아야 한다.
- 모바일 pointercancel/핀치 후 tap이 중복 활성화되지 않아야 한다.
- frame이 0이거나 좁을 때 camera 계산이 NaN이 되지 않아야 한다.

## baseline와 실제 SDK 확인

frozen install과 pnpm check 통과(기존 RTL 15개). 4173 포트가 비어 있음을 확인하고 기존 브라우저 검사를 실행한다.

NAVER 공식 [MapOptions](https://navermaps.github.io/maps.js.ncp/docs/naver.maps.html)는 GL 서브모듈을 로드했을 때 `customStyleId`를 적용한다고 명시한다. 일반 raster map에 해당 옵션만 설정해 POI를 숨겼다고 해석하지 않는다. MD의 행정동 라벨·아파트 POI 개별 숨김은 발행된 Style Editor metadata와 실제 SDK에서 확인해야 한다. (당시, PR #4) 설정 성공이나 fractional zoom 실제 동작을 주장하지 않았고, API·키·공개 style metadata·검증된 CRS가 연결되지 않아 실제 SDK smoke는 미실행이었다. 현재는 NAVER 연결 절의 실제 SDK smoke를 따른다.


## 구현 결과와 검증

`/`와 `/map-exploration`은 명시적인 지도 검토 경로다. 기존 `/app-shell`, `/design-system`을 유지한다. source/adapter를 주입할 수 있고 AppShell에는 선택적 표시 단위·시트 상태 제어를 추가했다. 코드 작성·수정은 100% AI다. 초기 전체 보기, 선택 면/라벨/핀, 지도의 pointer capture·pan/pinch/double tap·keyboard, 상세/단지 목록 선택과 clearing을 구현했다.

지도/목록의 카메라 동작은 분리한다. 지도 핀은 anchor를 해제해 상세/시트 frame이 변경돼도 카메라가 이동하지 않는다. 권역/목록은 anchor를 남겨 frame이 바뀌면 남는 영역 가운데로 옮긴다. 사용자 pan/zoom은 anchor를 해제한다. frame 0은 안전하게 유지하고 잘못된 수치로 계산하지 않는다.

선택 행 스크롤은 목록이 숨겨진 모바일 시트에서 즉시 적용되지 않는 것을 브라우저에서 재현했다. 목록 ResizeObserver로 다시 보일 때/크기 변경 때 가운데를 맞추고 observer를 정리한다. 2026-12-24부터 데스크톱은 숨겨졌다 다시 보일 때만 맞춘다. 기준 전환으로 안내 줄이 생기고 없어지며 목록 높이가 바뀌어도 보던 자리를 지키기 위해서다. 목록에서 직접 누른 행도 데스크톱에서는 맞추지 않는다. 2026-12-27에 이 ResizeObserver 재정렬을 지웠다([모바일 지도 줄과 상세](#모바일-지도-줄과-상세-2026-12-27)). 별도 markup 중복 없이 선택 상세와 지도 pin을 연결한다. 상세에만 존재하는 선택 단지도 viewport overlay로 유지한다.

상세 변경/닫기/unmount 취소, source가 abort를 무시해도 이전 응답 차단, 닫힌 응답의 재사용 방지, 중복 ID 제거·재시도를 검증했다. fixture viewport 데이터는 동기 정적 공급이며 실제 bounds 요청/debounce/cache 파이프라인 검증은 이 결과에 포함되지 않는다. fixture의 초기 내부 측정 크기 fallback은 layout 준비용이며 운영 좌표를 보정하지 않는다.

| 검사 | 기대 | 실제 결과 |
| --- | --- | --- |
| frozen install·baseline | lockfile 그대로, 기존 검사 통과 | baseline check RTL 15개, 브라우저 40 통과/14 적용 제외 |
| pnpm check | 토큰·TS·lint·format·RTL·build 모두 통과 | 통과, RTL 42개·8파일, production build 성공 |
| 전체 Playwright | UI·shell 기존 회귀와 지도 동작 통과 | 61개 통과·20개 플랫폼 적용 제외·실패 0. 지도는 21개 통과/6개 제외 |
| 지도 RTL | 경계/충돌/카메라·선택·취소·hover·cleanup | model 7, 입력 5, 선택/상세 10, 클릭 모션 5: 27개 통과 |
| 모바일 Chromium 터치 스트림 | pan/pinch/double tap과 sheet/list scrolling 분리 | CDP 실제 touch stream 통과, tap 줌 1회·camera 불변 목록 scroll |
| 모바일 WebKit | tap·keyboard·선택·시트·focus·작은 화면 | repository Playwright 통과, 물리 swipe 대체로 주장하지 않음 |
| 실제 SDK/API smoke | credentials/계약/geometry로 통합 확인 | (당시, PR #4) 미실행: 제품 API·검증된 CRS·SDK key/style 환경 미연결. 실제 SDK smoke는 NAVER 연결 절 참조 |

초기 실패와 수정: 목록이 숨겨진 상태의 scroll, 2px tap 흔들림으로 선택 취소, touch double tap 뒤 호환 dblclick의 중복 zoom, 초기 camera와 전체 fit의 불일치를 각각 실패→성공으로 확인했다. 테스트의 이름 충돌 가정(핀 몸통은 이름 바로 아래이므로 동일 위치의 첫 이름은 유지)과 NODE_ENV=test 실행을 바로잡았다. RTL role query의 미지원 exact 옵션·React useRef 초기값을 보완했다. 기존 home 회귀가 모바일 h1 숨김을 발견해 제목과 검토 고지를 함께 유지했다. 테스트를 삭제하거나 retries/timeout을 늘리지 않았다. 최종 검증 중 pnpm check와 Playwright의 build를 병렬 실행해 dist가 교체된 실행은 WebKit shell 3건이 JS 404로 실패했다. trace에서 삭제된 이전 JS asset 요청을 확인해 제품 결함과 구분했고, 같은 dist를 사용하는 검증은 순차 실행했다.

20개 제외는 기존 shell/UI의 플랫폼별 14개, 지도 PC hover를 모바일에서 2개, CDP touch stream을 desktop/WebKit에서 2개, mouse capture 검사를 모바일에서 2개다. WebKit tap·keyboard 검사와 물리적 swipe 검증을 구분한다.

## 시각 대조와 모바일 제한

Figma `594:20791/20846/20951/21033/21099` 및 상세 `594:21005`를 읽고 screenshot을 확인했다. sparse한 줌13 화면은 자식 권역 라벨 `594:20912`와 원본 `187:273`, 핀 `490:2113`, 목록 `460:931`의 고해상도 context로 보완했다. 1920 desktop과 iPhone WebKit 렌더를 대조했으며 원본 집 배경·선택 흰 테두리·26×16 칩·86×53 라벨·28×28 핀 몸통/16 아이콘·22 이름 알약·65 목록행과 공통 상세 카드 자산을 사용한다. 최종 브라우저 측정은 원본 자산 로드 모두 성공, 라벨 53·핀 몸통 28·아이콘 16·desktop 목록행 65 CSS px다. 원본 SVG 자연 크기와 slot metadata는 public/assets/README.md에 남겼다.

(당시, PR #4) 지도 바탕은 명시적인 가상 grid, geometry/좌표/grade는 예시였다. 현재 지도 바탕은 NAVER 지도이며 좌표는 검토용 WGS84다. 화면 전체 pixel 일치·실제 NAVER 지도 일치·실제 급지/시세 일치를 주장하지 않는다. 미연결 단계/비교 버튼 상태는 의도적인 고지다. 모바일 Figma 화면은 없고 HTML/MD는 참고용이다. 320×568, 800×600 및 기존 shell의 320/짧은 높이 검사를 포함하며 최소 지원값으로 확정하지 않는다. 상세가 펼쳐진 작은 화면에서 남는 지도 영역이 작아지는 기존 배치는 다음 디자인 리뷰 대상이다.

실기기 iOS/Android gesture·가상 키보드/주소창·VoiceOver, 실제 최신 Chrome/Edge/Safari, 대규모 데이터 성능, 운영 배포·이 브랜치 원격 CI는 미실행이다. 실제 기기·데이터·배포 또는 후속 PR 환경이 필요하다. 내장 Browser metadata bootstrap은 이전 작업 및 독립 리뷰에서도 실패해 repository Playwright로 검증했다.

## 독립 리뷰와 경계 판단

requesting-code-review 스킬에 따라 독립 읽기 전용 리뷰를 수행했다. Important 2건을 실패 테스트로 재현해 같은 보완 패스에서 수정했다.

- 마커에서 시작한 mouse drag를 지도 밖에서 놓으면 pointer가 남는 문제: 마커에서도 pointer capture를 설정해 밖의 종료 이벤트를 수신한다. 실제 Chromium mouse stream 실패→성공.
- 낮은 zoom에서 닫으면 선택 덕분에 유지된 origin overlay가 제거되어 focus가 BODY로 빠지는 문제: 닫힌 렌더의 layout effect에서 origin 생존·표시를 확인해 지도 메뉴로 복귀한다. 권역/핀 RTL 실패→성공, 기존 shell 회귀 유지.

미수정 Critical/Important/Minor 결함은 없다. 리뷰가 판단을 유보한 사항은 다음과 같이 범위를 결정했다.

| 판단 대상 | 이번 처리와 이유 | 잘못 판단했을 때의 비용/다음 검토 |
| --- | --- | --- |
| 실제 SDK 투영·fractional zoom·POI 설정·SDK 정리 | (당시) 미연결로 미검증. 현재 NAVER 연결에서 투영·fractional zoom은 실제 GPU smoke로 확인, POI 숨김은 다음 단계 | POI 숨김은 Style Editor 스타일 발행 시 확인 |
| 실제 CRS·한강 제외 geometry·시세·grade/stage·정렬 | 평면 fixture로 검증하고 실제 정확성은 대기 | 실제 공급자 계약·원본 지점 대조·기획 정책 검토 필요 |
| 검색·월드컵 대진/투표/집계 | 사용자 지정 후속 범위 | 해당 기능 SDD·운영 연결 추가 필요 |
| 실기기·대규모 성능·최소 viewport | 작은 화면/engine 검증까지 수행 | 실기기·성능 측정과 지원 정책 확정 추가 필요 |
| Figma pixel·SVG 원본 | 부모가 context/원본 다운로드·메타데이터/렌더로 확인, fixture 전체 pixel 일치 제외 | 운영 지도와 실제 데이터 연결 후 전체 화면 시각 QA 필요 |
| 최종 회귀/문서 상태 | 부모가 최종 명령 결과 확인 및 문서 갱신 | 검증되지 않은 완료 주장 없이 실제 결과를 아래/표에 기록 |

결정 배경은 [ADR-005](../history/ADR-005-map-fixture-boundary.md)를 따른다. 계획의 inline 실행과 사용자 승인된 커밋 범위를 유지했다. 별도의 계획 승인 대기로 중단하지 않았으며 정상 동작 테스트 완료 후 로컬 한국어 커밋으로 마무리한다. 후속 사용자 요청으로 feature를 push하고 [PR #4](https://github.com/sugkamoney/geupjido-frontend/pull/4)를 develop 대상으로 생성했다. 원격 CI는 [checks](https://github.com/sugkamoney/geupjido-frontend/pull/4/checks)에서 최신 head 상태를 확인한다. merge는 수행하지 않았고 이 workspace의 개발 서버를 종료했다. 후속은 [상위 workspace 인수인계](map-exploration-handoff.md)를 따른다.

## NAVER 지도 연결 (2026-10-27)

설계는 [NAVER 지도 SDK 연결 설계](../superpowers/specs/2026-10-27-naver-map-sdk-design.md), 결정 배경은 [ADR-007](../history/ADR-007-naver-gl-map-and-react-overlay.md), 조사 기록은 [인수인계](naver-map-sdk-handoff.md)다. 위 "데이터와 어댑터" 절의 fixture 좌표·미연결 서술은 이 절이 갱신한다. 코드 작성·수정은 100% AI다.

### provider 선택과 화면 분기

`map-provider.ts`의 `createDefaultMapAdapter`가 빌드 시점 env `VITE_MAP_PROVIDER`로 adapter만 고른다(`fixture`이면 `FixtureMapAdapter`, 미설정 포함 그 외는 `NaverMapAdapter`). 입력 모드(SDK 제스처 위임 또는 `use-map-input` 카메라 입력)·고지·배경은 `map-surface.tsx`가 `adapter.kind`로 결정한다. 실제 사용 경로에서는 grid로 대체하지 않는다. 좌표는 WGS84 `LatLng`이고 검토용 데이터 하나를 두 adapter가 공유한다.

### loader

`naver/loader.ts`는 단일 Promise 상태기계다(`loading | ready | auth-error | network-error | config-error`). `maps.js`가 load된 뒤 `maps-gl.js`를 순차 삽입하고 각 단계에서 `naver.maps` 존재를 확인한다. `navermap_authFailure`는 script 삽입 전에 등록한다. 시도마다 증가하는 attempt id와 disposed 상태로 이전 시도의 load·error·timeout·인증 콜백을 무시하고 타이머·핸들러를 정리한다. 종료 상태(`auth-error` 등)는 sticky라 늦은 콜백이 덮어쓰지 않는다. loader timeout은 15초다. 재시도는 실패한 script·지도를 정리한 뒤 다시 시작한다.

키보드 조작(화살표 이동, `+`/`-` 줌)은 SDK `keyboardShortcuts`를 끄고 `use-map-input`이 처리한다. 포커스가 region 자신이나 SDK canvas(`tabindex=0`)에 있을 때 처리하며, 라벨·핀 같은 overlay 조작 요소에서는 처리하지 않는다.

### NaverMapAdapter 필수 계약

`naver/naver-adapter.ts`:
- 준비 전에는 절대 명령(`center`·`fit`)의 최신 하나만 보관하고 ready 때 애니메이션 없이 한 번 적용한다. 상대 명령(`zoom(delta)`·`pan(delta)`)은 no-op, `releaseAnchor`는 보관을 지운다. 보관이 없으면 전체 보기 fit이다. `project`/`unproject`/`getSnapshot`은 준비 전에도 예외가 없다.
- SDK 사용자 조작(`noteUserGesture`)은 anchor와 진행 중 이동을 해제한다. 프로그램 이동의 `center_changed`/`zoom_changed`는 사용자 조작으로 보지 않는다. `noteUserGesture`는 ready 전 no-op이라 로딩 중 드래그가 보관 목적을 지우지 않는다.
- 지도 생성·init 대기 timeout은 10초다. `destroy()`는 listener·timer·overlay host를 정리하고 StrictMode 이중 mount에서 지도가 하나만 남는다.
- raster 대체에서 `fromCoordToOffset`은 pane 기준이라 "좌표 offset − 현재 center offset + 화면 중앙"으로 project/unproject를 계산한다. GL에서도 같은 식이 맞다.
- raster 대체는 zoom을 정수로 반올림한다. 카메라 중심은 zoom에 따라 달라지므로, adapter가 중심을 계산하기 전에 zoom을 먼저 정수로 맞춘다. 그러지 않으면 선택한 권역이 남는 영역 가운데에서 밀려 잘린다. `fit`은 범위가 남는 영역을 넘지 않게 내림하되 최소 zoom을 지킨다. GL은 소수 zoom을 그대로 쓴다.

### overlay와 입력 관찰 모드

overlay(면·라벨·핀·hover)는 `createPortal`로 adapter가 만든 `div[data-overlay-host]`에 그린다. host는 GL이면 SDK 내부 `.mapboxgl-canvas-container`, raster이면 container > div > div 안에 둔다. 형제 배치는 라벨 위 드래그·휠·터치가 SDK에 전달되지 않아 채택하지 않았다([인수인계](naver-map-sdk-handoff.md)의 Step 4b). 이 DOM 위치는 SDK 공개 API가 아니므로 SDK 갱신 시 깨질 수 있는 알려진 취약점이며 갱신 때 smoke를 다시 한다. 지도 region은 pointer down/move/up/cancel, 두 번째 pointer, blur, capture 상실을 관찰만 하고(capture 안 함) 6px 이상 이동 등에서 `noteUserGesture()`를 부르며 드래그·핀치 뒤 선택을 막는다.

### E2E 구성

`playwright.config.ts`는 fixture 구성(`VITE_MAP_PROVIDER=fixture`, `dist-e2e/fixture`, 포트 4173)과 NAVER 오류 구성(가짜 Client ID, `oapi.map.naver.com` route 차단 또는 가짜 인증 실패 script, `dist-e2e/naver-error`, 포트 4174)을 나누고 각각 `vite preview --outDir`로 제공한다. 서로의 빌드나 `dist/`를 덮어쓰지 않는다. 실제 NAVER 서버에는 붙지 않는다.

### 검증 결과

| 검사 | 기대 | 실제 결과 |
| --- | --- | --- |
| `npx -y pnpm@11.13.0 check` | 토큰·타입·lint·format·단위·build 통과 | 통과. Vitest 19파일 171개 통과, production build 성공 |
| `npx -y pnpm@11.13.0 test:e2e --workers=3` | fixture·NAVER 오류 구성 포함 전체 통과 | 116개 통과, 34개 플랫폼 적용 제외, 실패 0 |
| 실제 SDK smoke(데스크톱 실제 GPU Chrome, 2560×1267, HEAD 6089f6b) | 아래 표 | 아래 표 |

Node는 로컬에서 v25.8.0이라 `engines`(`^24.15.0 || >=26.0.0`) 밖이었다(경고 확인). pnpm이 PATH에 없어 `npx -y pnpm@11.13.0`으로 실행했다.

실제 SDK smoke 결과(키 값은 기록하지 않는다):

| # | 확인 | 결과 |
| --- | --- | --- |
| 1 | ready·GL | ready, `.mapboxgl-canvas-container` 존재, 경고·console 오류 없음 |
| 2 | 초기 전체 보기 | 서초·강남·성동 라벨이 실제 구 위, zoom 12.05(실수) |
| 3a | 강남구 클릭 | zoom 13.00, 반포·압구정·청담 라벨 |
| 3b | 압구정 클릭 | 상세·면 opacity 0.3, 라벨이 남는 영역 정중앙, 면은 한강 남쪽 육지 |
| 3c | 목록 단지 선택 | zoom 15, 선택 핀이 중앙, 핀 19개, 면 opacity 0.1 |
| 3d | 지도 핀 클릭 | 카메라 zoom 15 유지, 핀 선택 |
| 4 | 드래그·휠 | 핀·라벨·면이 따라옴, 휠 zoom 14.598(실수) |
| 6 | 핀 위 드래그 | 지도 이동, 선택 유지 |
| 8 | 검색 반포 | 반포 선택, 라벨 중앙 |
| 11 | 키보드 | 화살표 이동, `-` 로 1단계 축소 |
| 5, 7, 9, 10 | 드래그 뒤 창 크기·Slow 3G 검색·이동 효과 줄이기·모바일 핀치 | 수동 미검증(자동 테스트로만 확인). 도구가 창 크기 변경·네트워크 제한·접근성 에뮬레이션·기기 에뮬레이션을 지원하지 않았다. 단위·RTL이 보관 목적·해제·reduced motion을 검사하고, 모바일 터치·핀치는 Task 4 headless probe에서 라벨 위 입력이 지도로 전달됨을 확인했을 뿐 실기기는 대기 |

headless SwiftShader는 SDK가 raster·정수 zoom으로 대체하므로 실수 zoom 확인에는 실제 GPU가 필요하다. 실제 환경에서 키가 없는 CI는 NAVER 서버에 접속하지 않는다.

### 알려진 한계와 디자인 리뷰 항목

- `다시 시도`는 인증 실패·설정 누락에서 페이지를 새로 불러온다(`map-status.tsx`, `map-surface.tsx`의 `onReload`). 네트워크 오류·시간 초과는 loader 재시도로 처리하지만 인증·설정 오류는 같은 페이지에서 복구할 수 없어 reload한다. 이때 선택·검색·시트 상태는 초기화된다.
- loader는 인스턴스 단위다. 같은 SPA 세션에서 `ExplorationPage`를 다시 mount하면 `window.naver`가 이미 있어도 `maps.js`·`maps-gl.js`를 다시 삽입·실행한다. 알려진 한계이며 코드는 바꾸지 않았다(전역 단일 loader는 후속 검토).
- overlay host가 SDK 내부 DOM에 의존한다(위 취약점).
- 선택 핀 이름 라벨은 `pointer-events: none`이라 핀 몸통으로만 선택한다.
- 작은 모바일 화면에서 압구정은 강남구→청담→압구정 탭으로만 닿는다. 선택이 없을 때 `권역`으로 바꾸면 서울 도심 기본 위치(`ZONE_LEVEL_DEFAULT_CENTER`, 압구정 부근 37.527·127.028, 줌 12.9 이상)로 이동한다(디자이너 답 5-4, 좌표는 디자이너 답 2026-12-28로 확정).
- 라벨과 고지의 DOM 읽기 순서가 바뀌었다(검토용 화면만 해당. 실제 지도에는 고지 상자가 없고 숨긴 `h1 급지도`만 남는다).
- 라벨·핀 위에서 시작한 터치 두 번 탭 확대는 미검증이다.
- NAVER 기본 POI·행정동 라벨 숨김은 다음 단계다([제품 결정](../product/specs/map-exploration/decisions.md)).
- 모바일 실기기와 제품 API·실제 geometry는 미연결·미검증이다. 실제 화면의 권역 크기·밀도(구 선택 zoom 13에서 압구정 면 약 150px)는 디자인 기준의 결과이며 디자인 리뷰 대상이다.

## 클릭 카메라 전환

사용자의 후속 요청으로 클릭 경로의 center/fit/zoom은 선택적 `animate` 옵션을 전달한다. FixtureMapAdapter는 300ms ease-out cubic으로 현재 center/zoom에서 목표를 보간한다. 이 시간은 현재 구현값이며 실제 SDK 연동 후 체감을 다시 검토한다. 초기 fit/측정과 wheel/pan/pinch/키보드 입력은 즉시 처리한다. NAVER에서는 SDK의 부드러운 이동으로 처리하며(2026-10-27) 체감은 디자인 리뷰에서 확인한다.

RAF와 같은 window.performance clock을 사용한다. 새 명령은 이전 RAF를 취소하고 generation을 변경해 이미 큐에 담긴 stale callback도 무시한다. 연속 zoom 버튼은 이전 목표 zoom에 누적하고 직접 gesture·지도 pin 선택·닫기·destroy는 취소한다. 패널/시트가 바뀌면 원래 목표 zoom을 보존해 새 frame으로 retarget한다. reduced-motion 설정은 명령 시작 시 확인해 즉시 적용한다.

모션 단위 검사 5개는 중간값·완료, frame retarget, 연속 zoom/직접 입력 취소, reduced-motion/release/destroy를 확인한다. 브라우저는 desktop/mobile Chromium·WebKit에서 실제 구 클릭의 중간 zoom과 reduced-motion 전환을 확인한다. 기존 선택·focus·sheet·gesture 회귀도 유지한다. 기존 위치 검사는 중간 프레임이 아닌 최종 목적지를 기다려 확인한다. 지도 브라우저 검사는 21개 통과·6개 플랫폼 적용 제외를 확인했다. 추가 독립 리뷰에서 직접 wheel/pinch가 클릭의 목표 zoom을 참조하던 Important 1건을 재현해 현재 표시 zoom에서 중단·delta 적용하도록 실패→성공으로 수정했다. 애니메이션 clock은 RAF와 같은 window clock으로 일관되게 읽고 테스트 clock도 동일하게 제어한다.

## 검색 연결

검색 선택도 selectLabel/selectApartment의 기존 zoneId/apartmentId를 사용한다. 구 fit padding/zoom 제한, 권역 max(현재,12.5), 단지 max(현재,15), motion interruption과 frame retarget을 유지한다. 검색 권역/단지가 viewport 데이터에 없으면 선택 대상을 overlay data에 보완한다. 상세 source 값을 viewport/search 후보보다 우선하고 상세 단지 목록도 ID별 최신 값으로 병합한다. 선택 해제 시 추가된 overlay도 제거한다. [검색 구조·검증](search.md)을 따른다.

## PR #4 전체 코드리뷰 보완

2026-10-14 사용자 요청으로 requesting-code-review 스킬의 독립 읽기 전용 리뷰를 수행했다. 범위는 develop `d3971c5`부터 PR head `63c0c74`까지다. Critical 0건·Important 5건·Minor 0건을 보고받았고, 아래 5건을 실패로 재현한 뒤 수정했다.

| 문제 | 수정과 기대 결과 | 실제 검증 |
| --- | --- | --- |
| drag 중 마커가 제거되면 pointer가 남음 | document capture에서 map 밖 pointerup/cancel/lostcapture와 blur 종료, unmount listener 정리 | 외부 종료 3개 단위 검사 및 desktop 실제 mouse 회귀 통과 |
| 667×375 펼친 시트 목록 높이가 0 | 높이 500 이하 모바일에서 펼친 시트를 하단 탐색 위까지 늘리고 summary/list를 별도 scroll, 목록 최소 65px | 모바일 Chromium/WebKit에서 목록 마지막 18번째 행·고정 제목 접근 통과 |
| 320×568 접힌 선택 행이 summary 아래에서 잘림 | `ShellDetail.collapsedSelection`을 scroll 밖 고정 영역에 렌더, 접혀 숨겨진 목록 focus를 선택 버튼으로 복귀 | 모바일 Chromium/WebKit에서 선택 행 전체 노출·Enter 선택 후 focus·재선택 확대 통과 |
| source의 최신 권역·단지 표시값 무시 | 상세 값을 viewport 요약보다 우선하고 지도에도 ID별 최신 항목 병합. 다른 권역/소속의 응답은 error/retry 처리 | 최신 grade/value/stage·단지 이름 반영 및 다른 권역 응답 거부 단위 검사 통과 |
| 긴 선택 이름의 충돌 영역이 150px로 잘림 | 선택 이름의 전체 추정 폭 예약, 일반 이름만 150px 제한 | 이웃 이름 겹침을 재현한 단위 검사 통과 |

수정 후 같은 독립 리뷰어가 코드·회귀 검사·문서를 다시 읽고 Important 5건 해결 및 신규 Critical/Important 없음으로 확인했다. 재검토는 테스트를 다시 실행하지 않았으며 위 실행 결과는 부모가 직접 검증했다.

좁은 모바일 회귀를 검증하면서 WebKit에서 pointerup 선택 직후 바뀐 배치의 시트 손잡이로 compatibility click이 전달되는 문제도 확인했다. MapTarget의 touchend 기본 동작을 막고 선택은 기존 pointerup 경로로 유지한다. 합성 click에 의존하지 않으며 키보드 click은 유지한다.

최종 `pnpm check`: 토큰·타입·lint·format·단위 48개/8파일·production build 통과. 이어 순차 실행한 `pnpm test:e2e --workers=3`: 기존 UI/shell 회귀를 포함해 desktop Chromium·mobile Chromium/WebKit 66개 통과, 24개 플랫폼 적용 제외. 추가 테스트는 단위 6개, 브라우저 5개 통과/4개 제외다. 제외 24개는 기존 20개와 마커 제거 mouse 회귀의 모바일 2개, 작은 모바일 배치 회귀의 desktop 2개다.

실제 SDK/API·CRS·geometry·급지/단계/시세 계산·검색/월드컵·실기기 gesture/VoiceOver·운영 대규모 성능과 전체 Figma pixel 승인은 이번 fixture 리뷰에서 판단할 수 없다. 운영 source/adapter 연결 및 정책 합의 시 별도 검증한다. 이번 수정은 지원 최소 viewport 정책을 확정하지 않는다.

## 검토용 데이터 확장 (2026-10-27)

`fixtures.ts`(조립·helper)와 `fixtures-seoul.ts`(표)가 검토용 WGS84 데이터를 만든다. 구 라벨 35개(서울 25개 구 + 성남·위례·수원·용인·화성·광명·하남·안양·과천·의왕·인천 묶음), 권역 163곳(서울 132, 경기·인천 31), 단지 700여 개이며 전체 보기(`overview`)는 서울과 경기·인천을 포함한다. 기존 3개 구·4개 권역·19개 단지(압구정 18 + 청담 1)는 id·값 그대로이고 나머지는 권역당 단지 3~6개를 `apartmentsOf`가 3열 격자로 만든다. 권역 polygon은 `zone()` 한 가지 모양을 이웃과 bbox가 겹치지 않도록 `scale`로 줄였고(`fixtures.test.ts`가 겹침·단지 polygon 포함·id 유일성·구 소속을 검증), 한강 변은 `north/south` 한계로 줄였다. 위치는 대략 값이며 실제 경계·시세가 아니다.

- 같은 이름 `갈현`은 은평구(`galhyeon-eunpyeong`)와 과천 `갈현·문원`(`galhyeon-munwon`)으로 id를 나누고 검색은 district로 구분한다.
- 밀도: 라벨·핀은 viewport로 걸러 그리므로 전체 단지가 한 번에 렌더되지 않는다. 구 라벨은 겹침 규칙으로 일부만 보인다. 권역 단계의 미선택 중심이 전체 보기 중심이 되어 서울 밖으로 치우치던 점은 2026-12-12 서울 도심 기본 위치(`ZONE_LEVEL_DEFAULT_CENTER`)로 바꿔 해결했다.
- 테스트 영향: `search/model.test.ts`의 `남구` 결과는 12개 권역이 상한 5개에서 잘리므로 짧은 이름·ID 순으로 갱신, E2E `성동구 권역 5곳`, `zoneView` helper는 전체 보기 중심이 달라져 강남구→청담→압구정 경로로 진입, 더블탭 좌표는 라벨과 겹치지 않는 빈 지도 지점을 찾아 사용한다.

## 라벨·급지 표시 (디자인 답 2026-12-11 반영)

제품 정책은 [요구사항](../product/specs/map-exploration/requirements.md#확대와-표시)을 따른다. 이 절은 구현 위치와 수치 근거다.

### 급지 숫자

`src/components/ui/tier.ts`가 앱의 유일한 급지 표시 함수다. `truncateTier`는 `Math.floor(value * 10 + 1e-9) / 10`(4.1 × 10 = 40.99…처럼 부동소수 오차로 한 칸 내려가는 것을 막는 1e-9), `formatTier`는 그 값의 `toFixed(1)`, `tierGrade`는 버린 값의 정수부가 1~5일 때만 색 구간을 준다. 사용처: `map-basis/model.ts`의 `tierValue`(지도 라벨·마우스 카드·검색·권역 상세가 모두 이 view를 쓴다), `ranking-panel.tsx`(급지·이전 급지·변동 폭 = 보이는 두 값 차이), `worldcup/use-live-worldcup.ts`(카드), `weekly-report/report-content.tsx`(권역 행). 리포트 구 평균은 `toFixed(2)`로 늘 두 자리다(1-2 예외, 디자이너 답 2026-12-28로 확정). 경계까지 거리는 `Intl.NumberFormat`으로 한두 자리를 적는다. 급지가 없으면 `tierValue`가 `COLLECTING_VALUE`(`—`)를 주고 칩 색은 `.ui-grade:not([data-grade])` 중립색이다.

### 라벨 폭

`model.ts`의 `labelName`이 구 라벨에서 `^\S+시\s+`를 지운다(화면 글자만. 접근성 이름·hover 카드는 전체 이름). `labelWidth` = 좌우 여백 8 + 8 + 칩 40(기준 아이콘이 있는 칩 최소 폭) + 간격 4 + 이름 폭. 이름 폭은 한글·한자 11px, 그 밖의 글자 7.5px로 넉넉히 어림한다. 측정(headless Chromium, 12px 500): `일산동구` 41.5, `서빙고·한강로` 66.1, `답십리·청량리·용두·제기` 115.1px → 어림값은 실제보다 글자당 약 0.6px 크다. DOM 측정 대신 이 어림을 쓴다(렌더마다 측정이 없고 jsdom에서도 같은 값). 이 어림은 Pretendard 기준이다. Pretendard가 늦게 오거나 받지 못해 한글 한 자가 12px(1em)인 대체 글꼴로 그려지면 이름이 어림값보다 한글 한 자당 1px 넓어져 좌우 여백 8을 파고든다(`일산동구` 양쪽 2px, `답십리·청량리·용두·제기` 양쪽 약 5px). 겹침 판정도 그만큼 좁게 잡힌다. Figma 최소 폭 104를 지키기 위해 받아들인 한계다. 최소 폭 = 60 + 4 × 11 = **104**로 Figma Map/Label(2026-12-22)의 최소 폭과 같다. 실데이터 기준 4글자를 넘는 이름은 권역 282곳 중 20곳, 구는 시 이름 제거 후 0곳이다.

집 모양은 Figma `label-house.svg`(86 × 40.69)의 path를 `labelHousePath(width)`로 다시 그린다. 왼쪽 모서리·지붕 꼭대기(가운데)·오른쪽 모서리는 그대로 두고 그 사이만 늘어나서 모서리 둥글기와 지붕 높이가 유지된다(지붕 기울기만 완만해진다). 선택 라벨은 같은 path에 파란 채움과 흰 테두리 2다. 충돌 판정(`layoutOverlays`)도 라벨마다 이 폭을 쓴다. `public/assets/map/label-*.svg`는 원본 자산으로 남긴다.

### 선택 단지 이름표

`layoutOverlays`는 라벨 자리를 먼저 잡고, 선택 단지 이름표(핀 위 59, 높이 22)가 그 자리와 겹치면 `namePlacement: 'below'`로 꼬리 끝 아래 4에 둔다. CSS는 이름표를 흐름에서 빼(`position: absolute; top: calc(100% + 4px)`) 핀 기준점이 바뀌지 않게 한다.

### 마우스 카드 층

카드는 `.exploration-map`(isolation)과 SDK overlay host(z-index 2, 그 위에 NAVER 로고·고지) 안에서는 지도 위 컨트롤(검색 20, 패널 30, 검색 결과 40)보다 위에 올 수 없다. 그래서 `createPortal(…, document.body)`로 `position: fixed; z-index: 45`에 그린다. 좌표는 카드를 띄울 때 잡은 지도 원점(`getBoundingClientRect`) + 기존 지도 안 좌표다. 지도 이동·크기 변경은 카드를 닫으므로 원점이 낡지 않는다. 카드는 `pointer-events: none`이라 입력에 영향이 없다. 모바일은 카드가 없다.

### 지도 안내 상자

`live && adapter.kind === 'naver'`(실제 서비스 화면)이면 안내 상자 대신 시각적으로 숨긴 `<h1>급지도</h1>`만 둔다. 지도 바탕이나 데이터가 검토용이면 기존 상자(검토용 문구와 줌)를 유지한다. 상태 카드 배치의 장애물 목록에 있는 `.exploration-fixture-notice`는 상자가 없으면 무시된다.

## 모바일 지도 줄과 상세 (2026-12-27)

- [`MobileMapBar`](../../src/features/map-exploration/mobile-map-bar.tsx)가 기준 스위치, 토스트, 상태 칩을 그린다. `LiveMap`이 `onBasisChange`와 `mapStatusRenderer`를 넘기고 `ExplorationPage`가 AppShell의 `mobileMapOverlay`에 넣는다. 자리는 늘 같아 데스크톱 슬롯처럼 재지 않고 CSS만으로 정한다.
- `mobile-map-bar.css`는 cascade layer 밖에 둔다. 자리를 바꿀 `basis-switch.css`와 `map-status-card.css`가 layer 밖이라 layer 안의 규칙은 항상 진다.
- [`useMapStatus`](../../src/features/map-exploration/use-map-status.ts)는 상태 쿼리 하나를 데스크톱 카드와 모바일 칩이 같은 모양으로 쓰게 한다.
- 모바일의 급지는 `ZoneGradeTile`, 데스크톱은 `ZoneGradeCard`다. 값은 `gradeOf` 하나에서 정한다.
- `ApartmentList`는 배치에 맞는 스크롤 요소(모바일 `.shell-detail-body`, 데스크톱 `.shell-panel-list`)에서 고른 줄을 가운데로 맞춘다. 목록에서 직접 누른 줄은 맞추지 않는다. 시트를 접었다 펼치지 않으므로 앞의 `collapsedSelection`과 ResizeObserver 재정렬은 지웠다. 위 표의 해당 기록은 당시 결과다.
- 누른 줄 위의 안내 줄(위치 정보 없음)이 생기거나 없어지면 브라우저의 스크롤 고정이 `scrollTop`을 그만큼 바꿔 줄의 화면 자리를 지킨다. 그래서 E2E는 줄의 화면 자리도 잰다. 이 기능이 없는 옛 Safari에서는 한 줄(18)만큼 움직일 수 있다.

## 변경 이력

| 버전 | 날짜 | 변경 |
| --- | --- | --- |
| 0.15 | 2026-12-30 | raster 대체 지도에서 정수 zoom을 먼저 맞춘 뒤 카메라 중심을 계산 |
| 0.14 | 2026-12-29 | [권역] 기본 위치 좌표와 구 평균 두 자리 확정, 구 평균과 경계까지 거리의 표시 방식을 나눠 적음 |
| 0.13 | 2026-12-27 | 모바일 지도 줄·상태 칩·급지 칸과 목록 스크롤 요소, `collapsedSelection` 삭제 |
| 0.12 | 2026-12-24 | 데스크톱 단지 목록은 숨겨졌다 다시 보일 때만 크기 변경에 맞춰 재정렬 |
| 0.11 | 2026-12-22 | 라벨 최소 폭 104(Figma), 한글 이름 폭 어림값 11px로 변경 |
| 0.10 | 2026-12-13 | 선택 없는 `권역` 전환을 서울 도심 기본 위치로 갱신, 전체 보기 중심 치우침 한계 해결 처리 |
| 0.9 | 2026-12-12 | 디자인 답 반영: 급지 표시 함수 통일·라벨 폭·이름표 아래 배치·마우스 카드 body 층·실제 지도 안내 상자 제거 구조 기록 |
| 0.8 | 2026-11-15 | 기존 화면 실제 API 연결 구조 문서와 현재 상태 반영 |
| 0.7 | 2026-10-27 | 검토용 데이터를 서울 25개 구·경기·인천 권역 163곳으로 확장, SDK canvas 포커스 키보드 조작 처리 |
| 0.6 | 2026-10-27 | 최종 리뷰 보완: 과거 서술 정정, 다시 시도 reload·loader 재삽입 한계 기록, 라벨 더블클릭·초기화 실패·빈 frame zoom 보완 |
| 0.5 | 2026-10-27 | 실제 NAVER GL 지도 연결: provider·loader·adapter 계약·overlay portal·E2E 분리, 실제 SDK smoke와 검증 결과(171/116/34) 기록 |
| 0.4 | 2026-10-14 | 지도 PR #4 develop 통합 후 검색 소스와 최신 상세 우선순위 조합 |
| 0.3 | 2026-10-14 | 지도 PR #4 리뷰 5건 보완 (48/66/24 검증) 및 viewport 독립 검색 연결 (분기별 기록 통합) |
| 0.2 | 2026-10-14 | 클릭 카메라 300ms 전환·중단/retarget·이동 효과 줄이기와 회귀 검증 추가 |
| 0.1 | 2026-10-14 | 최신 MD/Figma에 따른 지도 adapter·선택/상세 구현, 실패→성공 검증과 독립 리뷰·연동 경계 기록 |

## 2026-11-20 배포 계약 반영

기본 경로의 데이터·좌표·경계는 실제 API다. 검토용 좌표·API 미연결 서술은 이전 작업 당시의 기록이다.
선택 권역 snapshot·상세 좌표 직접 연결·실측 면적 우선·생성 타입은
[실제 화면 구조](map-api-ui-integration.md), 결과와 제약은 [마무리 검증](map-integration-finalization.md)을 따른다.
