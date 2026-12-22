# 리포트 첫 발행 전·지연 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 리포트 패널의 첫 발행 전·지연 상태를 시안대로 그린다.

**Architecture:** 안내 상자와 날짜 계산은 `release-notice.tsx`로 나눈다. 패널은 상태에 따라 안내를 고르고, 발행본이 없을 때만 지도 상태 쿼리를 함께 구독한다.

**Tech Stack:** React, TypeScript, TanStack Query, Vitest/RTL, Playwright

**Spec:** `docs/superpowers/specs/2026-12-22-report-prelaunch-delayed-design.md`

## Global Constraints

- 새 의존성 없음. 색·글자·간격은 기존 토큰만 쓴다.
- 날짜는 서버 값을 `Asia/Seoul`로 표시한다.

## Review Focus

- 지도 상태 조회 실패: 숫자 칸만 사라지고 나머지는 보인다 (Task 2)
- 한국 자정 앞뒤: 남은 날이 한국 날짜로 계산된다 (Task 1)
- 예정 시각이 지난 응답: 음수 날짜가 나오지 않는다 (Task 1)
- 발행본이 있을 때: 지도 상태를 추가로 요청하지 않는다 (Task 2)
- 1280×720처럼 낮은 화면: 비교 버튼까지 스크롤된다 (Task 3)

### Task 1: 안내 상자와 날짜

**Files:** Create `src/features/weekly-report/release-notice.tsx`, `release-date.ts`, `release-date.test.ts`, `public/assets/weekly-report/{report,info}.svg`

**Interfaces:** Produces `formatRelease(iso: string): string`, `daysUntil(iso: string, now: number): string | null`, `FirstReportNotice({ expectedReleaseAt, now })`, `DelayedNotice({ expectedReleaseAt, first })`

- [x] 날짜 테스트를 쓰고 실패를 본 뒤 구현한다.

### Task 2: 패널 연결

**Files:** Modify `panel.tsx`, `report-content.tsx`, `panel.css`, `panel.test.tsx`, `components/ui/vote-progress.tsx`

**Interfaces:** `VoteProgress`에 `showLabel?: boolean`, `CollectingZones`에 `title?: string`, `report-content.tsx`에 `ProgressStats({ status: MapStatus })` 추가

- [x] 설계의 상태 표 네 줄과 조회 실패·요청 없음 테스트를 쓰고 실패를 본 뒤 구현한다.

### Task 3: Text 버튼, E2E, 문서

**Files:** Modify `components/ui/button.tsx`, `ui.css`, `ui.test.tsx`, `design-system-page.tsx`, `e2e/report-shell.spec.ts`, 제품·구조 문서

- [x] `ButtonVariant`에 `Text`를 추가하고 비교 버튼에 쓴다.
- [x] 1920·1280에서 두 상태의 가로 넘침과 비교 버튼 접근을 E2E로 확인한다.
- [x] 전체 검사를 돌리고 문서를 갱신한다.
