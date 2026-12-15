# QA-FE-017: 자동 QA가 화면 전환과 애니메이션도 확인하나?

질문: 자동 QA 구조에 화면 전환이나 애니메이션을 확인하는 UI 테스트도 들어가나?

일반적인 자동 QA 권장안은 스크린샷을 안정시키려고 애니메이션을 끈다. 그래서 "A 화면에서 B 화면으로
넘어가는가" 같은 흐름 전환은 덮지만, 움직임 자체는 따로 넣지 않으면 빠진다. 결정적으로 확인할 수 있는
층은 다음과 같다.

- 흐름 전환: Playwright 흐름 테스트와 상태 모델 경로. 연속 클릭·중간 뒤로 가기 같은 잘못된 전이도 포함한다.
- 시간 동작: `page.clock`으로 시간을 앞당겨 표시와 사라짐을 확인한다.
- 모션 값: `getComputedStyle`의 `transition-duration`·`transition-timing-function`과 `document.getAnimations()`의
  duration·easing을 디자인 값과 비교한다.
- 포커스 이동과 움직임 줄이기: focus trap·트리거 복귀, `reducedMotion: 'reduce'`에서 애니메이션 생략.

중간 프레임 스크린샷은 Web Animations API로 멈춰서 찍을 수 있지만 불안정해서 핵심 전환에만 경고로 쓴다.

급지도는 모션 값 검사를 포함하기로 했다(2026-12-12). 처음에는 Figma MCP의 `get_motion_context`·
`get_interaction_context`에서 기대값을 가져오려 했지만, 2026-12-12 월드컵 추출에서는 두 도구 결과가 비어 있었다
(`qa/sources.lock.json`). 그래서 지금 모션 기대값 출처는 프런트 인수 기준이다. 예를 들어 월드컵 비율 공개 선택은
1.1초, 비공개 선택은 0.6초 뒤 다음 대진으로 넘어가고, 선택 피드백은 2.4초 뒤 평소 문구로 돌아간다. Figma 도구에
모션 데이터가 생기면 그쪽을 출처로 쓴다. 지도 클릭 줌은 최종 줌·중심과 줌 변경 이벤트 순서로
확인한다. 현재 월드컵·지도 E2E 일부가 이미 `page.clock`과 `emulateMedia({ reducedMotion })`을 쓰고 있어
출발점이 된다.

관련 문서: [자동 QA 방법 리서치](../auto-qa-research.md) · [자동 QA 구조](../../../architecture/auto-qa.md) · `e2e/worldcup.spec.ts` · `e2e/map-exploration.spec.ts`
