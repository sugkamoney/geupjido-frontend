# 지도 투표함 버튼·말풍선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 데스크톱 지도의 상태 카드 아래에 투표함 버튼과 말풍선을 두고, 누르면 월드컵 창을 연다.

**Architecture:** 투표함은 `MapStatusCard`의 grid 흐름에서 카드(접힘·펼침) 다음 행이다. 그래서 팝오버를 펼치면 자연히 아래로 밀린다(A안).
월드컵 열기는 `ExplorationPage` → `desktopMapOverlay` 렌더 함수 → `MapStatusSlot` → renderer의 `onVote`로 내려간다.
말풍선은 절대 배치로 버튼 왼쪽에 두고, 슬롯이 장애물과 겹침을 재서 숨긴다.

**Tech Stack:** React 19, TypeScript, CSS(토큰), Vitest+RTL, Playwright

**Spec:** `docs/superpowers/specs/2026-12-19-map-vote-button-design.md`

## Global Constraints

- 투표함 80×80 원형(`--radius-full`), 바탕 `--bg-surface`, 상태 카드 아래 12, 오른쪽 16, 그림자 Shadow/Brand `0 1px 2px #1012160d, 0 4px 16px #1578fb47`.
- 그림 `src/features/map-status/assets/vote-box.png`(Figma 862:1743), 65.714×65.714를 7.14 안쪽에 둔다.
- 테두리 3 그라데이션(`--action-primary` → `--action-primary-gradient-end`) 3초에 한 바퀴, hover 1.5초, `prefers-reduced-motion: reduce`이면 멈춤.
- 말풍선: 버튼 왼쪽 12, 바탕 `--action-primary`, `--text-on-action`, Body/15 SemiBold(600 15px/22px), 여백 12 16, 모서리 12, 꼬리 12 마름모(모서리 2), Shadow/Brand, 한 줄.
- 문구: 말풍선 `내 한 표로 민심 급지를 바꿀 수 있어요. 투표해 볼까요?`, 버튼 접근 이름 `투표하러 가기(월드컵 열기)`.
- 767px 이하에서는 보이지 않는다(기존 슬롯 규칙).

## Review Focus

- 팝오버를 연 채 투표함 클릭: 팝오버가 닫히고 월드컵이 정확히 한 번 열린다 → Task 1 테스트.
- 월드컵을 닫은 뒤 초점이 투표함으로 돌아온다 → Task 3 E2E.
- 1280 랭킹+권역 상세처럼 좁을 때 말풍선이 패널을 가리지 않는다 → Task 2 RTL, Task 3 E2E.
- 짧은 높이(720)에서 펼침+투표함이 넘치면 슬롯 안에서 스크롤로 닿는다 → Task 2 배치 테스트(높이 값).
- 투표함 클릭이 지도 클릭·드래그로 새지 않는다 → 루트의 기존 이벤트 차단 안에 둔다(Task 1).

---

### Task 1: 카드 안 투표함과 말풍선

**Files:**
- Create: `src/features/map-status/map-vote-entry.tsx`
- Modify: `src/features/map-status/map-status-card.tsx`, `src/features/map-status/map-status-card.css`, `src/styles/semantic-extensions.css`(`--shadow-brand`)
- Test: `src/features/map-status/map-status-card.test.tsx`

**Interfaces:**
- Produces: `MapStatusCardProps.onVote?: (origin: HTMLElement) => void` (`map-status-slot.tsx`의 타입에 추가)
- Produces: `MapVoteEntry({ onVote }: { onVote: (origin: HTMLElement) => void })`, 루트 `.map-vote`, 말풍선 `.map-vote-bubble`

- [ ] 실패 테스트 `shows the vote entry with its bubble as description`: `onVote`를 주면 `getByRole('button', { name: '투표하러 가기(월드컵 열기)' })`이 있고 `toHaveAccessibleDescription('내 한 표로 민심 급지를 바꿀 수 있어요. 투표해 볼까요?')`. `onVote`가 없으면 버튼이 없다.
- [ ] 실패 테스트 `closes the open popover before opening the worldcup once`: 카드 열기 → 투표함 클릭 → `region '지금 지도 상태'`가 사라지고 `onVote`가 1회, 인자는 투표함 버튼.
- [ ] 실행 `pnpm vitest run src/features/map-status/map-status-card.test.tsx` → FAIL
- [ ] `MapVoteEntry` 구현, `MapStatusCard`가 `section.map-status-panel` 다음에 렌더. 클릭 시 `setOpen(false)` 뒤 `onVote(event.currentTarget)`.
- [ ] CSS: `.map-vote`는 grid 다음 행 `justify-self: end; margin-top: 12px`(`.map-status`의 펼침 gap 8과 합쳐 12가 되게 조정). 말풍선은 `position:absolute; right: calc(100% + 12px)`, 세로 가운데.
- [ ] 실행 같은 명령 → PASS. 커밋.

### Task 2: 배치 높이와 말풍선 숨김

**Files:**
- Modify: `src/features/map-exploration/map-status-placement.ts`, `src/features/map-exploration/map-status-slot.tsx`
- Test: `src/features/map-exploration/map-status-placement.test.ts`, `src/features/map-exploration/map-status-slot.test.tsx`

**Interfaces:**
- Consumes: Task 1의 `.map-vote-bubble`, `onVote`
- Produces: `MapStatusSlot({ basis, renderer, onVote? })`, 슬롯 속성 `data-vote-bubble-hidden`

- [ ] 배치 테스트의 펼침 높이 기대값을 458 → 550(124+8+326+12+80)으로 바꾼다(제약으로 잘리는 값은 그대로).
- [ ] 슬롯 실패 테스트 `hides only the vote bubble when it meets a shell obstacle`: 장애물 rect가 말풍선 rect와 겹치면 슬롯에 `data-vote-bubble-hidden`, 아니면 없음. `onVote`가 renderer로 전달됨.
- [ ] 실행 → FAIL
- [ ] `expandedHeight`에 `voteGap(12) + voteSize(80)` 추가. 슬롯의 장애물 콜백과 콘텐츠 크기 변화 때 `.map-vote-bubble` rect가 장애물(이 슬롯 자신 제외)이나 지도 왼쪽 경계와 겹치는지 계산해 속성을 토글. 숨김은 `visibility: hidden`(크기 유지로 다시 재기).
- [ ] 실행 `pnpm vitest run src/features/map-exploration` → PASS. 커밋.

### Task 3: 월드컵 연결과 브라우저 검증

**Files:**
- Modify: `src/features/map-exploration/exploration-page.tsx`(`desktopMapOverlay?: (actions: { openWorldcup: (origin: HTMLElement) => void }) => ReactNode`), `src/features/map-exploration/live-page.tsx`
- Test: `src/features/map-exploration/live-page.test.tsx`, `e2e/map-vote.spec.ts`(새 파일, `e2e/map-basis.spec.ts`의 라우트 모의와 helper 패턴 사용)

- [ ] RTL 실패 테스트: 실제 지도 페이지에서 투표함 클릭 → `dialog`(월드컵) 열림.
- [ ] E2E: 1920×1080 패널 없음·권역·랭킹+권역에서 투표함 x 1824·카드 아래 12, 말풍선 오른쪽 끝 = 1812. 카드를 펼치면 투표함은 팝오버 아래 12(구현 중 카드 실제 높이가 시안 124와 달라 절대 y 대신 간격으로 검증). 펼친 채 클릭하면 팝오버 닫힘·월드컵 열림, Escape로 닫으면 투표함에 초점. 1280×720 랭킹+권역에서 말풍선 숨김·투표함 보임·패널과 겹침 없음. 모바일 프로젝트에서 투표함 없음.
- [ ] 실행 `pnpm vitest run src/features/map-exploration/live-page.test.tsx` 와 `pnpm exec playwright test e2e/map-vote.spec.ts e2e/map-basis.spec.ts` → PASS
- [ ] 문서: `docs/product/map-status-card.md`의 투표함 미결 항목을 결정(A안, 카드와 함께 숨김)으로 옮기고 변경 이력. `docs/architecture/map-basis-switch.md` 투표함 줄 갱신.
- [ ] `pnpm check` 통과. 커밋.
