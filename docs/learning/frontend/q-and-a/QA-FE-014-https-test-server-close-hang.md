# QA-FE-014: 화면 검증은 다 통과했는데 왜 E2E가 30초 timeout으로 끝날까?

> 날짜: 2026-12-04 · 월드컵 쿠키 E2E flaky 조사 사례

## 질문

`worldcup-cookie.spec.ts`가 CI mobile-chromium에서 가끔 `Test timeout of 30000ms exceeded.`로
실패한다. 어느 단계 오류인지 로그에 나오지 않는다. 무엇을 먼저 봐야 하나?

## 답변

Playwright 동작(click, expect 등) 중에 시간이 다 되면 로그에 `locator.click: ...`과 call log가 함께 남는다.
timeout 문구만 있으면 Playwright API가 아닌 테스트 코드 자체에서 기다리고 있었을 가능성이 크다.
trace의 단계 시각을 보면 마지막 단계와 After Hooks 사이의 빈 구간으로 멈춘 위치를 찾을 수 있다.

이 사례에서는 마지막 단계(10.0초)부터 After Hooks(39.2초) 사이가 비어 있었다.
그 사이에 실행되는 코드는 테스트용 HTTPS 서버의 `server.close()`였다.
Node의 `http(s).Server.close()`는 요청을 기다리는 idle keep-alive 연결은 바로 닫는다.
그러나 **한 번도 요청을 받지 않은 연결**은 idle로 보지 않는다.
Chromium은 다음 요청을 빨리 보내려고 TLS 연결을 미리 열어 두기도 한다(preconnect).
이런 소켓이 있으면 `close()`는 브라우저가 소켓을 닫을 때까지 기다린다.
브라우저 context는 테스트 본문이 끝난 뒤에야 닫히므로 30초 제한에 걸린다.
부하나 브라우저 상태에 따라 preconnect 여부가 달라져 flaky로 보였다.

테스트 전용 서버라면 `connection` 이벤트로 소켓을 모아 두고 종료 시 모두 `destroy()`한다.
timeout을 늘리면 원인은 남고 테스트마다 대기 시간만 늘어난다.

자세한 근거는 [ADR-012](../../../history/ADR-012-e2e-https-server-socket-teardown.md)를 따른다.
