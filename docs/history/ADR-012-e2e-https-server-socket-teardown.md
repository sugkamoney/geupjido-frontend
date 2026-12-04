# ADR-012: 격리 HTTPS E2E 서버는 종료 시 받은 소켓을 모두 끊는다

> 상태: 확정 · 날짜: 2026-12-04 · 영역: 프론트엔드

## 맥락

`e2e/worldcup-cookie.spec.ts`의 쿠키·새로고침 이어하기 테스트가 CI mobile-chromium에서
가끔 `Test timeout of 30000ms exceeded.`로 실패하고 재시도에서 통과했다
(run 47117722999, 최초·retry #1 실패, retry #2 통과). 직전 mobile-chromium flaky였던
검색 테스트는 제품 버그였으므로, 시간 연장이나 재시도로 덮지 않고 원인을 조사했다.

- 로컬 mobile-chromium 30회 반복(`--retries=0`)에서 1회 재현했다.
- 실패 trace에서는 모든 단언과 `page.goto('about:blank')`가 10.0초에 끝났다. 그 뒤 After Hooks가
  39.2초에 시작했다. 그 사이에 실행되는 코드는 `finally`의 `await server.close()`뿐이다.
  Playwright API가 아닌 사용자 코드에서 멈췄으므로 CI 로그에도 단계 오류 없이 timeout만 남았다.
- 임시 소켓 계측에서 정상 종료는 모든 소켓이 요청을 1건 이상 처리했고 `close()`가 1~2ms였다.
  느린 종료에는 TLS handshake만 끝내고 HTTP 요청을 보내지 않은 소켓(`reqs:0`)이 1개 남았다.
  이 소켓은 reload 뒤 늦게 열렸고, `close()`가 21초·28.9초·30초 이상 기다렸다.
  Chromium의 preconnect·여분 소켓으로 판단한다.
- Node 24.15 최소 재현: 요청 없는 TLS 소켓 하나가 있으면 `https.Server.close()`가 끝나지 않았다.
  Node는 `close()`에서 idle 연결만 닫는데, 요청을 한 번도 받지 않은 연결은 idle로 보지 않는다.
  headers timeout 점검 주기도 `close()`에서 멈춘다. 따라서 브라우저가 소켓을 닫을 때까지 기다린다.
  브라우저 context는 테스트 본문이 끝난 뒤에야 닫히므로 30초 제한에 걸린다.

제품 코드(월드컵 진입, reload 뒤 current 조회, 쿠키)의 결함은 아니다. 실패 시점에
화면 단언은 모두 통과했다. 의심했던 `시작하기` intro의 `isVisible()` 즉시 판정도 원인이 아니다.
intro는 클릭 시 동기적으로 결정되고, 놓쳤다면 5초 expect 실패로 나타났을 것이다.

## 선택지

1. timeout·retry를 늘린다. 증상만 숨기고 테스트마다 최대 수십 초를 낭비한다.
2. `server.closeAllConnections()`를 호출한다. HTTP 계층에 등록된 연결만 닫으므로,
   handshake 중이라 아직 등록되지 않은 소켓은 남을 수 있다.
3. 서버가 받은 TCP 소켓을 `connection` 이벤트에서 추적하고, 종료 시 listen을 멈춘 뒤 모두 destroy한다.

## 결정

3을 택한다. 테스트 전용 루프백 서버이므로, 종료 시점에 남은 연결을 강제로 끊어도 검증 대상에 영향이 없다.
`close()` 전에 `page.goto('about:blank')`로 요청이 모두 끝난 상태다.
`worldcup-cookie.spec.ts`에 요청 없는 TLS 소켓을 연 채 `server.close()`가 끝나는지 보는 회귀 테스트를 둔다.
이 테스트는 수정 전 timeout으로 실패했고 수정 후 통과했다.

## 이유와 trade-off

- 원인 경로(종료 대기)를 직접 제거해 결정적이다. 브라우저의 소켓 정책이나 부하와 무관하다.
- 2보다 범위가 넓어 handshake 중 소켓까지 끊는다. 코드는 몇 줄 늘어난다.
- 운영 서버의 graceful shutdown 정책과는 무관하다. 테스트 헬퍼에만 적용한다.

## 재검토 조건

- 헬퍼가 종료 뒤에도 진행 중인 응답을 끝까지 보내야 하는 테스트를 지원해야 할 때
- 다른 테스트용 HTTP(S) 서버를 추가할 때에도 같은 종료 규칙을 적용한다
