# QA-FE-018: 휴대폰·태블릿 화면은 브라우저 창만 줄여서 확인하면 되나?

질문: 컴퓨터에서 휴대폰과 태블릿 화면을 확인하려면 웹에서 크기만 줄이면 되나? 그 방법으로 E2E를 돌려도 되나?

창을 줄이면 배치는 맞게 나온다. 급지도는 폭과 높이로 배치를 고르기 때문이다(`src/components/app-shell/layout.ts`).
하지만 터치 여부(`pointer: coarse`), 화면 키보드, 브라우저 엔진은 그대로 컴퓨터의 것이다. 방법마다 볼 수 있는 것이 다르다.

| 방법 | 볼 수 있는 것 | 볼 수 없는 것 |
|---|---|---|
| 창 줄이기 | 배치 | 터치, 화면 키보드, Safari |
| Chrome 기기 모드, Playwright Chromium | 배치와 터치 | Safari |
| Playwright WebKit | 배치와 터치, Safari와 같은 계열의 엔진 | 화면 키보드, 주소창, 공유 창 |
| iOS 시뮬레이터 | 실제 iOS Safari와 화면 키보드, 회전 | 손가락 조작감, 속도, 다른 앱으로 공유 |
| 실제 기기 | 전부 | |

iPhone과 iPad는 Safari를 쓰므로 크기만 같은 Chromium 검사로는 부족하다. 2026-12-29에 태블릿 E2E를 WebKit으로도
돌리자 Chromium에서는 통과하던 두 가지가 실패했다.

- `:has()`가 자손의 속성만 바뀐 것을 놓쳤다. 내 선택 지도를 연 채 세로로 돌리면 `matches()`는 참인데 새 높이가
  적용되지 않았다. 상태를 아는 컴포넌트가 해당 요소에 직접 속성을 붙이도록 바꿨다.
- Safari는 누른 버튼에 focus를 주지 않고, 버튼을 감싼 focus 가능한 요소에 준다. 그래서 "마지막으로 focus된 요소"를
  누른 버튼으로 여기면 틀린다.

로컬 `http`에서 월드컵을 시뮬레이터로 확인할 때는 `gjd_uid` 쿠키가 `Secure`라는 점도 살펴야 한다. 공유 개발 서버에는
투표하지 않고 격리 E2E 백엔드를 쓴다.

관련 문서: [자동 QA 구조](../../../architecture/auto-qa.md) · [앱 화면 틀 구조](../../../architecture/app-shell.md) · `playwright.config.ts`
