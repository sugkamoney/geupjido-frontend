# QA-FE-013: 터치 선택 뒤 지도로 떨어지는 click

> 날짜: 2026-12-03

## 질문

PR #23 CI의 모바일 Chromium에서 검색으로 고른 단지 대신 다른 권역 상세가 열렸다.
로컬에서는 반복해도 통과했는데 왜 CI에서만 계속 실패했나?

## 핵심 답변

터치 탭은 pointerdown → pointerup 뒤에 click을 따로 보낸다. pointerdown의
preventDefault는 호환 mousedown/mouseup만 막고 click은 막지 않는다. pointerup에서
선택하고 그 요소를 곧바로 없애면, 뒤이어 오는 click은 같은 좌표에 새로 드러난 요소가
받는다(일명 ghost click). 아래에 무엇이 있는지는 지도 위치·라벨 폭·글꼴에 따라 달라서
환경마다 결과가 갈린다.

## 급지도 프로젝트에 적용

검색 결과는 WebKit이 click을 보내지 않는 경우가 있어 터치·펜 pointerup에서 선택한다
([QA-FE-005](QA-FE-005-touch-release-ci.md)와 같은 이유). 선택하면 모바일 전체 화면
검색이 닫히고, Chromium의 후속 click이 지도에 닿는다. CI trace에서는 청담 단지를
선택한 직후 그 자리에 있던 '응암' 권역 라벨이 click을 받아 상세가 응암으로 바뀌었다.
같은 테스트는 리포트 연결 이전인 PR #21 CI에서도 flaky로 기록됐다. 로컬 이벤트 로그는
`pointerdown → pointerup → click(지도 canvas)`였고, 로컬에서는 그 좌표에 라벨이 없어
통과했다.

수정은 결과 행이 터치 선택 직후 탭 좌표 24px 안의 click 1건을 window capture 단계에서
막는 것이다. 700ms가 지나거나 새 pointerdown이 오면 해제한다. 마우스 click과 detail=0
키보드 활성화 경로는 그대로다.

- 단위 회귀: 터치 선택 직후 같은 좌표의 권역 라벨 click이 선택을 바꾸지 않고, 해제 뒤
  click은 정상 동작한다(수정 전 실패 → 수정 후 통과).
- E2E 회귀: 모바일 탭 선택 뒤 지도 영역에 click이 0건이다. 수정 전 mobile-chromium에서
  1건으로 실패했고 WebKit은 click을 보내지 않아 통과했다.

실제 Android Chrome·iOS Safari 기기 검증은 대체하지 않는다.

## 관련 파일과 근거

- [검색 결과 입력 처리](../../../../src/features/search/search-results.tsx)
- [단위 회귀](../../../../src/features/search/search.test.tsx)
- [모바일 탭 회귀](../../../../e2e/search.spec.ts)
- [실패 CI job](https://github.com/sugkamoney/geupjido-frontend/actions/runs/46897477449/job/144275055732)
