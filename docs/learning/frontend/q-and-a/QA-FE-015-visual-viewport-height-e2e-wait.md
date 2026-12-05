# QA-FE-015: 화면을 줄였는데 검색 dialog 높이만 예전 값으로 읽힌 이유

질문: 모바일 짧은 화면 검색 E2E가 부하가 걸릴 때만 가끔 실패했다.
`setViewportSize({ width: 390, height: 460 })` 뒤 dialog의 너비는 390인데,
높이는 왜 리사이즈 전 값인 839로 읽혔나?

너비와 높이가 반영되는 경로가 다르다. 너비는 CSS 레이아웃에서 나오므로 viewport가 바뀐 직후의
동기 레이아웃 읽기에도 바로 반영된다. `window`와 `visualViewport`의 `resize` 이벤트는
viewport가 바뀔 때 바로 오지 않는다. 다음 렌더링 프레임의 resize 단계에서 전달된다.
그 단계는 같은 프레임의 style·layout·ResizeObserver·paint보다 먼저 실행된다.
그래서 resize 핸들러가 정한 값은 사용자에게 그려지는 첫 프레임에 이미 들어 있다.
다만 viewport 변경과 다음 프레임 사이에 `getBoundingClientRect`나 Playwright `boundingBox()`처럼
레이아웃을 동기로 읽으면, 핸들러가 아직 쓰지 않은 이전 값을 읽는다.

급지도 모바일 셸은 iOS 가상 키보드를 따르려고 높이를 JS로 정한다.
`useShellViewport`가 visualViewport `resize`에서 `--shell-viewport-height`를 쓰고, CSS가 그 값을 쓴다.
계측해 보니 Chromium에서는 `setViewportSize` 직후 `innerHeight`가 이미 460이었다.
그때 CSS 변수와 dialog 높이는 839였고, 약 15ms 뒤 resize 이벤트가 온 다음에야 460이 됐다.
ResizeObserver 첫 알림과 첫 rAF는 이미 460이었다. 그래서 그려지는 화면에는 문제가 없고 제품 결함이 아니다.

테스트의 대기 조건이 문제였다. 전체 검색 dialog는 리사이즈 전에도 `y`가 0이다.
그래서 `y === 0`을 poll해도 바로 끝나고, 곧이어 한 번 읽은 box가 이전 높이일 수 있었다.
대기 조건은 확인하려는 값 자체여야 한다. 이 시나리오는 `expect.poll(() => dialog.boundingBox())`로
x·y·너비·높이 전체를 기다린다. 대기 시간을 늘리거나 재시도에 기대지 않는다.

근거: [조사·검증 기록](../../../architecture/app-shell.md#모바일-짧은-화면-검색-e2e-대기-조건),
[viewport 반영 hook](../../../../src/components/app-shell/use-shell-layout.ts),
[E2E 시나리오](../../../../e2e/app-shell.spec.ts).
