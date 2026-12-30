# 의사결정 이력 INDEX

중요한 제품·기술 결정의 맥락, 대안, 이유, trade-off와 재검토 조건을
기록한다. 현재 제품 동작이나 구현 구조는 각각 `docs/product/`와
`docs/architecture/`에서 확인한다.

## 기록 양식

```text
# 결정 제목

> 상태: 제안 | 확정 | 대체됨 · 날짜: YYYY-MM-DD · 영역: 제품 | 프론트엔드 | 프로젝트 공통

## 맥락
## 선택지
## 결정
## 이유와 trade-off
## 재검토 조건
```

## 결정 목록

- [ADR-001: 프로젝트 문서와 학습·결정 이력을 작업 중 함께 기록한다](ADR-001-documentation-recording.md)
- [ADR-002: NAVER Maps 기반 Vite SPA로 데스크톱 웹을 먼저 개발한다](ADR-002-frontend-foundation.md)
- [ADR-003: 지도 프론트엔드 상태와 API 계약을 URL·OpenAPI 중심으로 관리한다](ADR-003-map-frontend-state-and-contract.md)
- [ADR-004: 데스크톱과 모바일 웹을 함께 지원한다](ADR-004-mobile-web-support.md)
- [ADR-005: Figma 토큰과 표시 컴포넌트를 제품 정책에서 분리한다](ADR-005-design-system-source-and-boundaries.md)

- [ADR-006: 앱 화면 틀 슬롯과 검토용 반응형 배치](ADR-006-app-shell-slots-and-review-layout.md)

- [ADR-005: 지도 탐색 검토 데이터와 운영 연동 경계](ADR-005-map-fixture-boundary.md)

- [ADR-007: NAVER GL 지도 위에 React overlay를 얹고 제스처는 SDK에 맡긴다](ADR-007-naver-gl-map-and-react-overlay.md)
- [ADR-008: 현 계약으로 지도 화면 연결·BE 보완 전 임시 동작](ADR-008-map-api-first-integration.md)

- [ADR-009: 월드컵은 서버 게임 진행을 기준으로 재동기화한다](ADR-009-worldcup-server-game-state.md)
- [ADR-010: 공개 주간 리포트는 데스크톱 레일 패널로 먼저 연다](ADR-010-report-rail-desktop-entry.md)
- [ADR-011: 급지 기준은 두 기준 표시값을 미리 만들고 렌더 시점에 고른다](ADR-011-map-basis-render-time-views.md)
- [ADR-012: 격리 HTTPS E2E 서버는 종료 시 받은 소켓을 모두 끊는다](ADR-012-e2e-https-server-socket-teardown.md)
- [ADR-013: develop 대상 PR을 Claude로 자동 리뷰한다](ADR-013-auto-pr-review.md)
- [ADR-014: 명세에서 뽑은 유즈케이스를 실제 백엔드 E2E로 실행한다](ADR-014-auto-qa-usecase-e2e.md)
- [ADR-015: 재조회·새로고침에서 로딩 화면으로 되돌아가지 않는다](ADR-015-no-blink-loading.md)
- [ADR-016: 내 선택 지도의 권역 경계는 단순화한 파일을 저장소에 둔다](ADR-016-static-zone-outlines.md)
- [ADR-017: 배치는 폭과 높이로 셋으로 나누고, 휴대폰 뒤로 가기는 기록 칸으로 만든다](ADR-017-mobile-tablet-layouts.md)
- [ADR-018: 글꼴은 가변 글꼴 조각으로, 그림은 표시 크기에 맞춘 무손실 WebP로 제공한다](ADR-018-font-pieces-and-image-sizes.md)
- [ADR-019: 프런트는 Vercel에 정적 배포하고 `/api`는 같은 주소로 넘긴다](ADR-019-vercel-hosting.md)
