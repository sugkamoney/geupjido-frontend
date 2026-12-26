# 내 기록 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PC 레일의 [내 기록]에서 지금까지의 참여를 보고, 마지막 60판 결과와 내 선택 지도를 월드컵을 거치지 않고 연다.

**Architecture:** 내 기록은 랭킹·리포트와 같은 레일 패널이다. 패널은 요약 API 하나(`/worldcup/me`)로 그린다. 두 창은 월드컵 창의 틀과 결과 카드, 내 선택 지도 작업의 `SelectionMap`을 다시 쓰며, 월드컵 진행 hook은 쓰지 않는다.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Vitest/RTL, Playwright

**Spec:** 12/24 핸드오프 `2-디자인-정리-프론트.md`의 "내 기록"·"PC 크기와 자리", `민심급지도-PC.html`(`?wc=me60`, `?wc=memap`), [Figma 10. 내 기록](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU?node-id=1356-13451)과 [전체 화면](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU?node-id=1378-29567). API는 백엔드 `docs/architecture/worldcup-my-record-api.md`, `worldcup-sixty-round-result.md`.

## 확인한 사실 (2026-12-26)

- `GET /worldcup/me`와 `GET /worldcup/results/60/latest`가 개발 서버에 배포됐다. 쿠키가 없으면 `me`는 200(이름·번호·결과 날짜 `null`, 0판, 남은 60판), `latest`는 404 `RESULT_NOT_FOUND`다.
- `latest`의 본문은 `results/60`과 같다. 기존 `SixtyResult` 타입과 검증을 그대로 쓴다.
- 실제 이름은 시안의 `다정한 밤바다거북`이 아니라 `익명의 벚나무` 모양이다.
- 지금 레일 아래에는 익명 아바타 `익`이 있다. 새 Figma의 레일에는 없다.
- 랭킹·리포트 패널의 폭은 1920 이상 390, 1440~1919는 340, 1101~1439는 320이다.

## 다른 직원과 나누기

내 선택 지도(`feature/worldcup-selection-map`)와 동시에 진행한다.

| 시점 | 내 선택 지도 직원 | 내 기록 직원 |
| --- | --- | --- |
| 지도 PR 1 병합 전 | 데이터·경계 파일 | 시작하지 않음(타입 사본과 예시 API가 겹친다) |
| 지도 PR 1 병합 후 | PR 2 화면 | 이 계획의 PR 1 |
| 지도 PR 2 병합 후 | 끝 | 이 계획의 PR 2 |

- **내 기록 직원만 고친다:** `src/components/app-shell/`, `src/features/map-exploration/`, `worldcup-dialog.tsx`, `src/features/worldcup/my-record/`, `docs/product/specs/app-shell/`
- **지도 직원만 고친다:** `selection-map/`, `window/{worldcup-window,progress-rail}.tsx`, `window/window.css`, 토큰
- **둘 다 고친다(좁게):** `results/sixty-result.tsx`(지도: `SixtyScreen`의 버튼, 내 기록: `SixtyResultCard`의 문구), `api/`·`fixture-api.ts`(내 기록만 추가), 월드컵 문서와 `qa/catalog/worldcup.yaml`(지도 UC-WC-017, 내 기록 UC-WC-018). 나중에 병합하는 쪽이 `develop`을 받아 맞춘다.

## Global Constraints

- 폭 1101px 이상에서만 [내 기록] 메뉴가 있다. 1100px 이하의 화면은 바꾸지 않는다.
- 기준이 다르면 모양·크기는 Figma, 움직임은 HTML, 규칙·문구는 MD를 따른다. 패널 폭만은 랭킹·리포트와 같은 값을 쓴다(1440·1280 시안이 없다).
- 숫자와 날짜는 서버 값을 쓴다. 누적 판 수를 화면에서 더해 만들지 않는다.
- 내 기록 안에서 '리포트'라는 말을 쓰지 않는다. 30판 결과를 다시 여는 길은 없다.
- 테스트·예시 데이터의 응답 모양은 백엔드 문서나 실제 응답에서 옮긴다.
- 새 런타임 의존성과 새 색 토큰 없음. 개발 서버에는 GET만 보낸다.
- 푸시·PR·병합은 사용자 승인 뒤에 한다.

## Review Focus

- 쿠키가 없는 첫 방문자: 오류가 아니라 0판과 `60판 후 열림`이 보이고 [비교 계속하기]로 시작할 수 있다 (Task 2)
- 패널을 열어 둔 채 자정이나 다음 반영 시각이 지남: 1분 안에, 또는 창으로 돌아올 때 새 값으로 바뀐다 (Task 2)
- 어제 결과가 있고 오늘 12판째: 칸에는 `어제 결과 열기`, 연 창에는 어제 날짜가 적힌다. 오늘 결과로 보이면 안 된다 (Task 3)
- 패널에서 월드컵을 하고 닫음: 패널이 그대로 열려 있고 판 수가 늘어 있다 (Task 4)
- 패널이나 창을 연 채 1100px 이하로 줄어듦: 창과 메뉴가 함께 사라지고 포커스가 지도 메뉴로 간다. 화면이 잠긴 채 남지 않는다 (Task 2, 3)

## 파일 구조

| 파일 | 책임 |
| --- | --- |
| `src/features/worldcup/my-record/{record-panel.tsx,record-panel.css,labels.ts}` (신규) | 패널과 그 안의 글(결과 칸, 반영 시각) |
| `src/features/worldcup/my-record/record-dialog.tsx` (신규) | 60판 결과 창(PR 2에서 내 선택 지도 창 추가) |
| `src/features/worldcup/window/window-dialog.tsx` (신규) | `worldcup-dialog.tsx`에서 꺼낸 `<dialog>` 동작: 화면 잠금, Tab 가두기, Esc, 포커스 돌려주기 |
| `src/features/worldcup/api/`, `fixture-api.ts` | 두 API와 예시 데이터 |
| `src/features/worldcup/results/{sixty-result.tsx,results.css}` | 결과 카드를 지난 결과에도 쓰기 |
| `src/components/app-shell/{app-shell,shell-navigation}.tsx`, `types.ts`, `app-shell.css`, `public/assets/icons/shell-record.svg` | 레일의 세 번째 패널 |
| `src/features/map-exploration/exploration-page.tsx` | 패널, 창, 월드컵을 잇기 |

---

## PR 1: 패널과 60판 결과 (예시 화면에서만 보임)

실제 지도(`/`, `/map-exploration`)에는 아직 메뉴를 넣지 않는다. 내 선택 지도 칸이 없는 반쪽 화면을 내보내지 않기 위해서다.

### Task 1: 내 기록 API

**Files:** Modify `api/{contracts,client,validation,test-data}.ts`, `fixture-api.ts` · Test `api/client.test.ts`, `fixture-api.test.ts`

**Interfaces:** Produces
```ts
type MyRecord = { displayName: string | null; displayNumber: string | null; totalCompletedRounds: number; todayCompletedRounds: number; todayRemainingRounds: number; nextScheduledAt: string | null; latestSixtyRoundResultDate: string | null };
WorldcupApi.myRecord(signal): Promise<MyRecord>
WorldcupApi.latestResult60(signal): Promise<SixtyResult>
```

- [x] 실패하는 테스트: 문서의 예시와 쿠키 없는 실제 응답이 그대로 읽힘 / `displayNumber`는 `"0234"`처럼 네 자리 글자이고 앞의 0이 남음 / 이름과 번호 중 하나만 `null`, 오늘 완료+남은 판이 60이 아님, 누적이 오늘보다 작음은 `WorldcupContractError` / `latest`의 404는 `RESULT_NOT_FOUND`
- [x] 구현한다. 예시 API의 누적과 오늘 판 수는 예시에서 실제로 한 판을 따라 늘어난다. 시나리오 `me`(어제 60판 결과, 오늘 12판)를 더하고, 기존 `mixed`는 0판, `r60`은 오늘 결과, `none`은 유형 없음으로 쓴다. 단지 비교는 세지 않는다.
- [x] `pnpm test src/features/worldcup` 통과 뒤 커밋한다.

### Task 2: 레일 메뉴와 패널

**Files:** Create `my-record/{record-panel.tsx,record-panel.css,labels.ts,labels.test.ts,record-panel.test.tsx}`, `shell-record.svg` · Modify `src/components/app-shell/*`, `exploration-page.tsx`

**Interfaces:** Consumes Task 1. Produces
```ts
AppShellProps.record?: (context: { onClose: () => void }) => ReactNode; // RailPanelName에 'record' 추가
RecordPanel({ api, revision, onClose, onContinue, onResult, onMap }: { api: WorldcupApi; revision: number; onClose(): void; onContinue(origin: HTMLElement): void; onResult(origin: HTMLElement): void; onMap?(origin: HTMLElement): void })
resultLabel(record: MyRecord, now: Date): string  // '48판 후 열림' | '열기' | '어제 결과 열기' | '12월 22일 결과 열기'
nextUpdateLabel(nextScheduledAt: string | null): string // 한국 시간 '오전 3시', '오전 12시', null이면 '–'
```

- [x] `labels` 테스트: 결과 날짜 `null`이면 남은 판 수 / 오늘 남은 판이 0이면 `열기` / 한국 날짜로 어제와 그 전, 해가 바뀔 때 / 반영 시각은 날짜 없이 시각만
- [x] 패널 테스트: 이름과 `#0234, 익명 참여 중` / 이름이 없으면 `익명 방문자`와 `월드컵을 시작하면 이름이 생겨요` / `누적 비교 72판`, `오늘 남은 판 48판`, `다음 반영 오전 3시` / `오늘 진행 12 / 60판`과 막대 / 결과가 없으면 자물쇠와 눌리지 않는 칸 / 오늘 60판이면 버튼이 `내일 다시 할 수 있어요`이고 눌리지 않음 / 맨 아래 `이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요.`
- [x] 동그라미 글자는 이름에서 `익명의 `를 뺀 첫 글자(`벚`)로 한다. 모두 `익`이 되는 것을 피하기 위해서다. 이름이 없으면 `익`이다.
- [x] 읽기는 `useRead`와 `useReadClock`을 쓴다. 다시 읽는 동안 이전 값을 남기고, 처음부터 실패했을 때만 `내 기록을 불러오지 못했어요.`와 [다시 시도]를 보인다. 실패해도 [비교 계속하기]는 눌린다.
- [x] 레일: `ranking`이 아니면 `report`로 보는 분기를 이름별 표로 바꾼다. 랭킹·리포트의 기존 테스트는 고치지 않고 통과해야 한다. [내 기록]은 리포트 아래이고, 메뉴가 있을 때 레일 아래 아바타를 뺀다. X와 Esc로 닫으면 포커스가 [내 기록]으로 간다. 손잡이로 접었다 펴면 내 기록이 다시 열린다.
- [x] 1100px 이하에서는 `record`를 넘기지 않는다. 연 채로 줄이면 패널이 닫히고 포커스가 [지도]로 가는 테스트를 둔다. 커밋한다.

### Task 3: 내 기록에서 여는 60판 결과

**Files:** Create `window/window-dialog.tsx`, `my-record/{record-dialog.tsx,record-dialog.test.tsx}`, `e2e/my-record.spec.ts` · Modify `worldcup-dialog.tsx`, `window/window-frame.tsx`(닫기 버튼 이름), `results/{sixty-result.tsx,results.css}`, `exploration-page.tsx`

**Interfaces:** Consumes Task 1·2. Produces
```ts
WindowDialog({ origin, onClose, children }: { origin: HTMLElement | null; onClose(): void; children: ReactNode })
SixtyResultCard({ result, past }: { result: SixtyResult; past?: boolean })
RecordDialog({ view, source, origin, onClose, onGone }: { view: 'result'; source: WorldcupSource; origin: HTMLElement | null; onClose(): void; onGone(): void })
```

- [x] `WindowDialog`를 꺼낸다. 월드컵 창의 기존 테스트가 그대로 통과해야 한다. 한글 조합 중 Esc 처리도 함께 옮긴다.
- [x] 테스트: 설명이 `12월 23일 1~60판에서 고른 단지를 토대로 분석했어요.`이고 날짜는 결과의 `date` / 오늘 결과여도 날짜로 적음 / 유형 없음이면 `유형을 계산할 만한 선택이 없었어요`, `유형을 가를 판이 모자랐어요.`이고 [이미지 저장]이 없음 / [이미지 저장]과 [링크 복사]의 알림 / [내 선택 지도]와 진행판이 없음 / 404면 창을 닫고 패널을 다시 읽음 / 다른 실패는 [다시 시도]
- [x] 결과가 화면에 보이면 `seen.mark('sixty', date)`를 부른다. 오늘 결과를 여기서 봤으면 월드컵을 열 때 `60판 완료!`를 다시 거치지 않는다.
- [x] 닫으면 패널이 그대로 있고 포커스가 누른 칸으로 간다. 창을 연 채 1100px 이하로 줄이면 창도 닫힌다.
- [x] E2E(예시 주소): 1920×1080, 1440×900, 1280×800, 1280×600. 패널 390에서 요약 74, 진행 칸 192, 버튼 48 높이와 Figma 자리(오차 1px), 창 784×502, 카드 688×320. 1280의 320 폭에서 글이 넘치거나 겹치지 않는다. 1280×600에서 모든 버튼에 닿는다.
- [x] `pnpm check`와 전체 E2E 뒤 커밋한다.

---

## PR 2: 내 선택 지도 연결과 실제 지도에 공개 (지도 PR 2 병합 뒤)

### Task 4: 내 선택 지도 칸과 실제 지도

**Files:** Modify `my-record/{record-dialog,record-panel}.tsx`, `exploration-page.tsx`, `e2e/{my-record,app-shell,report-shell}.spec.ts`

**Interfaces:** Consumes `SelectionMap({ source, onContinue?, canContinue })`. `RecordDialog`의 `view`에 `'map'`을 더한다.

- [x] 창 1048×576에 `SelectionMap`을 `onContinue` 없이 그린다. [비교 계속하기]가 없다. 지도 화면 코드는 고치지 않고, 높이는 창에서 정한다.
- [x] 테스트: 0판이어도 [내 선택 지도]가 열리고 빈 글이 보임 / 닫으면 패널의 칸으로 포커스 / 패널에서 연 월드컵을 닫으면 패널이 열린 채 새 판 수가 보임 / 권역 상세가 열린 상태에서도 두 창이 위에 뜸
- [x] 실제 지도에 `record`를 넘긴다. `/app-shell` 검토 화면의 미정 메뉴 규칙은 그대로 둔다. 커밋한다.

### Task 5: 실제 백엔드 확인과 문서

**Files:** Create `e2e/usecases/worldcup/my-record.spec.ts` · Modify `qa/catalog/worldcup.yaml`, `docs/product/specs/{worldcup,app-shell}/*`, `docs/product/specs/INDEX.md`, `docs/architecture/{worldcup,auto-qa}.md`

- [ ] UC-WC-018(내 기록)을 `draft`로 쓰고 사용자 승인을 받는다: 첫 방문자 / 고르기와 넘기기가 누적에 들어가고 단지 비교는 빠짐 / 60판 뒤 `열기` / 다음 날 `어제 결과 열기`와 어제 날짜 / 다음 60판 뒤 새 결과로 바뀜
- [ ] 격리 백엔드의 `pnpm qa:e2e`는 매니저가 단독으로 돌린다.
- [ ] 월드컵과 앱 셸 문서를 고친다. `이름이 없을 때의 글`, `동그라미 글자`, `반영 시각이 없을 때의 –`, 1101~1919의 패널 폭은 시안에 없어 정한 것으로 `decisions.md` 남은 검토에 적는다. 커밋한다.

## 이번에 하지 않는 것

태블릿·모바일의 내 기록, 30판 결과 다시 보기, 지난 60판 결과 목록(마지막 하나만 남음), 레일의 도움말, 공유 이미지의 `오늘의 급지 성향은` 문구 변경.
