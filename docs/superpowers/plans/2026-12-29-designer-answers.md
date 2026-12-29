# 디자이너 답 17개 반영 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> 상태: 2026-12-29 사용자 승인. 결정 A(작업 4)는 경계 파일을 다시 만든다, 결정 B(작업 3)는 불러오는 중 문구도 바꾼다로 확정했다. 직원 세션 한 명이 PR 1과 PR 2를 차례로 한다.

**Goal:** 2026-12-28 디자이너 답 가운데 앱과 다른 곳을 고치고, 같은 곳은 확인한 근거를 문서에 남긴다.

**Architecture:** 화면 구조는 그대로 두고 랭킹 행, 리포트 구별 행, 문구, 모바일 고정 영역을 각 파일에서 고친다. 60판 설명은 응답의 `types[]`를 새로 읽어 만든다. 공유 창이 없을 때의 화면은 `ShareButton` 하나가 맡고, 모바일은 기존 `BottomSheet`를 다시 쓴다.

**Tech Stack:** React 19, TypeScript, CSS, Vitest/RTL, Playwright

**Spec:** `~/Downloads/급지도-확인-질문-17개-답.html`(원문과 그림 7장). 백엔드 `docs/architecture/worldcup-sixty-round-result.md`. 디자이너가 고친 HTML·문서는 받지 못했다. 12/24 판과 다르면 답 원문이 우선이다.

## 원문과 코드 대조 (develop 8a948e1)

| 답 | 지금 코드 | 할 일 |
| --- | --- | --- |
| 1 | 모으는 중 행이 서버의 초기 급지·순위를 그대로 보인다 (`ranking-panel.tsx:183-234`) | 작업 1 |
| 2 | 제목은 같다. 평균은 1~2자리, 아래 글은 `서울 · 비교 권역 N곳` (`report-content.tsx:15,333`) | 작업 2 |
| 3 | 이미 지도와 같은 API의 경계를 쓴다. 파일이 12/26 것이라 한강 제외 38곳이 빠졌다 | 작업 4 |
| 7 | 문구 둘 다 있고, 표를 모으는 중(`INITIAL`)이면 어느 기준으로 보든 가격순 문구다 | 없음. 테스트 한 줄 보강(작업 3) |
| 8 | 지도 실패 문구 3개가 `~습니다`, 대진·선택 확인 문구가 답과 다르다 | 작업 3 |
| 11 | 모든 배치가 200 기준이라 폭 390 휴대폰(192)에서 짧은 글이 나온다 | 작업 3 |
| 14 | 공유 창이 없으면 두 버튼이 바로 나온다 | 작업 7 |
| 15 | 랭킹은 같다. 리포트는 제목만 고정이라 회차 줄이 올라간다 (`panel.css:338-376`) | 작업 5 |
| 60판 설명 | `자주 골랐어요` 고정 문구. `types[]`를 읽지 않는다 | 작업 6 |
| 4, 5, 6, 9, 10, 12, 13, 16, 17 | 원문과 같다 | 문서만(작업 8) |
| 공유 주소 | `/?worldcup=start`로 같다 (`start-link.ts`) | 없음 |
| 판 순서 | 프런트는 받은 순서대로 보인다. 백엔드 `develop`은 아직 순서를 섞는다(`MatchGenerationService`의 `shuffle`) | 프런트 없음. 백엔드에 확인 필요 |

`n`은 그 유형을 가를 수 있었던 판 수(`eligibleRounds`), `m`은 그 유형 쪽을 고른 판 수(`supportingRounds`)다. 넘긴 판은 빠진다. 여섯 유형의 조건(5년, 500세대, 20%, 서울과 경기·인천)이 답의 문장과 모두 맞는다. `metrics[]`의 입지는 조건이 더 넓어 수가 다르므로 쓰면 안 된다.

## Global Constraints

- 답이 없는 4개는 지금대로 둔다: 긴 단지 이름, 상태 칩 344, 기준 전환 안내 자리, 레일 `익` 삭제.
- 1~5급지 목록과 탭의 곳 수는 바꾸지 않는다.
- PC의 [이미지 저장]·[링크 복사] 두 버튼과 60판 결과 아래의 [공유하기]·[내 선택 지도]는 그대로다.
- 공유 이미지의 두 줄(`share`)은 바꾸지 않는다.
- 백엔드 저장소, 이슈 #36, 디자이너에게는 쓰지 않는다. 보낼 글이 필요하면 초안만 사용자에게 보인다.
- 커밋은 `category: 한글 설명`, 이모지 없음. 새 워크트리에서 작업하고 끝나면 지운다.

## Review Focus

- 공유 창이 열리다가 실패한 경우(`NotAllowedError`): 다시 누르지 않아도 시트나 메뉴가 바로 나온다. → 작업 7
- 공유 시트나 메뉴에서 Escape·뒤로 가기: 그것만 닫히고 뒤의 60판 결과는 남는다. → 작업 7
- 내 기록의 결과 시트 위에서 공유 시트를 연 경우: 시트가 겹쳐도 안내 글이 보이고 포커스가 [공유하기]로 돌아온다. → 작업 7
- 모바일 리포트에서 준비 중 안내가 있거나 첫 발행 전인 경우: 안내가 고정 줄 사이에 끼거나 빈 고정 줄이 생기지 않는다. → 작업 5
- 모으는 중 탭에서 다른 탭으로 넘어가는 동안 남는 흐린 행: 급지가 잠깐 나타나지 않는다. → 작업 1

---

## PR 1: 목록·문구·고정 영역 (작업 1~5)

브랜치 `feature/designer-answers-lists`

### Task 1: 모으는 중 목록의 급지와 순위

**Files:** Modify `src/features/ranking/ranking-panel.tsx`(`RankingZoneRow`), `ranking-panel.css` · Test `ranking-panel.test.tsx`

- [ ] 실패하는 테스트: `tab: 'COLLECTING'`, `tier: 3.6`, `rank: 100`인 행에 `100`과 `3.6`이 없고 `—`가 있다. `aria-label`은 `민심 급지 모으는 중`이다. `순위 미정`이 없다. 같은 값의 `GRADE_3` 행은 `100`과 `3.6`을 그대로 보인다.
- [ ] 실패하는 테스트: 모으는 중 결과를 둔 채 `GRADE_1`을 불러오는 동안에도 남은 행이 `—`다.
- [ ] 구현: `collecting`이면 순위 칸을 그리지 않고 이름이 왼쪽 여백 8에서 시작한다(답의 그림). 급지 칩은 회색 네모(`--bg-neutral`, 8×8)와 `--text-primary` 색의 `—`다. 다른 탭의 값 없음 표시 `–`는 그대로 둔다.
- [ ] 확인: `pnpm test src/features/ranking` 통과. 폭 360에서 가장 긴 조건(`다른 권역과 15 / 20표`)이 넘치지 않는다. 커밋 `feature(web): 모으는 중 목록의 급지와 순위를 숨김`

### Task 2: 구별로 보면

**Files:** Modify `src/features/weekly-report/report-content.tsx` · Test `panel.test.tsx`

- [ ] 실패하는 테스트: `4.1 → 4.37`은 `4.10 → 4.37`, 칩은 `4.37`이다. 구 이름 아래는 정확히 `권역 3곳`이다. 경계까지 거리는 `0.1`이 `0.10`으로 바뀌지 않는다.
- [ ] 구현: `average`만 소수 둘째 자리로 고정한다. 거리의 `precise`는 그대로 둔다. `regionName`은 뺀다. 지금 서비스하는 구 62곳에 이름이 겹치는 곳이 없어 헷갈리지 않는다(개발 서버에서 확인).
- [ ] 확인: `pnpm test src/features/weekly-report` 통과. 커밋 `feature(web): 구별 평균 급지를 두 자리로 표시`

### Task 3: 실패 문구와 검색창 안내 글

**Files:** Modify `map-exploration/map-status.tsx`, `worldcup/use-live-worldcup.ts:208-209`, `worldcup/window/play-view.tsx:175`, `components/app-shell/shell-search.tsx` · Test `exploration-naver.test.tsx`, `zone-detail-basis.test.tsx`, `use-live-worldcup.test.tsx`, `window.test.tsx`, `worldcup-screen.test.tsx`, `app-shell.test.tsx`, `e2e/{naver-error,live-worldcup,mobile-map}.spec.ts`

| 자리 | 새 문구 |
| --- | --- |
| 지도 인증 | `지도 인증에 실패했어요. 등록된 주소에서 접속했는지 확인해 주세요.` |
| 지도 연결 | `지도를 불러오지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.` |
| 지도 설정 | `지도 설정이 없어요.` |
| 대진 (두 파일) | `단지를 불러오지 못했어요.` |
| 선택 확인 | `고른 결과가 저장됐는지 확인하지 못했어요. 다시 시도해 주세요.` |
| 지도 불러오는 중 (답에 없음, 사용자 결정) | `지도를 불러오는 중이에요.` |

- [ ] 테스트의 문구를 먼저 바꿔 실패를 확인한다. `지도를 불러오지 못했어요.`는 내 선택 지도에도 있으므로 E2E는 전체 문장으로 찾는다.
- [ ] 7번 보강 테스트: `INITIAL` 권역을 민심 기준으로 연 상세의 목록 설명이 `넓이당 가격이 높은 순이에요.`다.
- [ ] 검색창 테스트: 모바일 폭 170은 `권역, 구, 단지 검색`, 169는 `권역, 단지 검색`. 태블릿·PC는 200과 199에서 갈린다. `mobile-map.spec.ts`는 폭 390(192)에서 긴 글, 폭 360(162)에서 짧은 글이다.
- [ ] 구현: 기준 폭은 `compact ? 170 : 200`. 긴 글은 16px에서 117px이고 170일 때 자리가 120px라 잘리지 않는다(Chromium·WebKit에서 잼).
- [ ] 확인: 바꾼 단위 테스트와 E2E 3개 통과. 커밋 `feature(web): 실패 문구와 검색창 안내 글을 디자이너 답에 맞춤`

### Task 4: 내 선택 지도의 경계 파일

디자이너의 제안(권역을 누를 때 칠해지는 경계)은 이미 쓰고 있는 데이터다. 시안이 더 이어져 보이는 까닭은 예시 권역이 162곳이고 서울에 몰려 있어서다. 실제는 282곳이 파주에서 평택까지 떨어져 있다. 새로 붙일 데이터는 없고, 사용자가 파일을 다시 만들기로 정했다. 2026-12-29에 개발 서버로 시험한 값이다.

| 항목 | 지금 파일 | 다시 만든 파일 |
| --- | --- | --- |
| 바뀌는 권역 | - | 38곳(강변). 권역 ID 282개는 같다 |
| 내려받는 크기(gzip) | 40.7KB | 41.4KB |
| 보이는 모습 | 한강이 거의 메워짐 | 한강이 비어 지도와 같음 |
| 화면에서 282번 요청하는 대안 | - | 원본 5.9MB라 쓰지 않는다([ADR-016](../../history/ADR-016-static-zone-outlines.md)) |

- [ ] `pnpm outlines:generate`, 이어서 `pnpm outlines:check`. 차이가 38줄인지, 폭과 높이가 `2156×3400` 그대로인지 본다.
- [ ] 확인: `pnpm test src/features/worldcup/selection-map` 통과. 강변의 비교한 권역(여의도, 잠실)이 눌린다. 실제 지도에서 여의도와 미사를 열어 한강이 칠해지지 않는지 본다(백엔드 #267).
- [ ] ADR-016의 `압구정과 옥수에만 적용` 문장을 고친다. 커밋 `feature(web): 내 선택 지도의 경계에서 한강을 뺌`

### Task 5: 모바일 리포트의 회차 줄 고정

**Files:** Modify `src/features/weekly-report/panel.css` · Test `e2e/mobile-lists.spec.ts`

- [ ] 실패하는 E2E: 폭 360·390·863에서 리포트를 300 내려도 `주차 탐색`의 자리가 그대로이고 요약은 화면 밖이다. 고정 줄 아래로 목록이 비치지 않는다. 랭킹은 기존 검사(제목만 남고 `급지`·`정렬`은 올라감)를 그대로 통과한다.
- [ ] 실패하는 E2E: 준비 중 안내가 있을 때 회차 줄이 제목 바로 아래에 있고 안내는 그 아래에서 올라간다. 첫 발행 전에는 제목만 고정된다.
- [ ] 구현(모바일 배치에서만): 제목 아래 여백 8을 회차 줄의 안쪽 여백으로 옮기고, 회차 줄을 `top: 54px`, 안쪽 여백 `8 20 16`, 배경 `--bg-surface`로 고정한다. 고정 영역의 높이는 116이다(답의 그림과 같음). 제목과 회차 줄은 `order: -1`이다. 내렸을 때의 아래 선은 회차 줄이 있으면 회차 줄에, 없으면 제목에 둔다. `scroll-padding-top`도 116과 54로 나눈다.
- [ ] 확인: `mobile-lists`, `mobile-shell`, `report-shell` E2E 통과(Chromium·WebKit). 랭킹과 리포트를 내린 화면을 찍어 답의 그림과 견준다. 커밋 `feature(web): 모바일 리포트의 회차 줄을 고정`

---

## PR 2: 60판 결과와 공유 (작업 6~7)

브랜치 `feature/designer-answers-sixty`, PR 1 병합 뒤 `develop`에서 시작

### Task 6: 60판 결과의 첫 문장

**Files:** Modify `worldcup/api/{contracts,validation,test-data}.ts`, `fixture-results.ts`, `results/{personality.ts,sixty-result.tsx}` · Test `api/client.test.ts`, `results/results.test.tsx`

**Interfaces:** Produces
`SixtyResult.types: { type: PersonalityType; eligibleRounds: number; supportingRounds: number }[]`,
`PERSONALITY[type].description: (n: number, m: number) => string`

- [ ] 실패하는 검증 테스트: `types`가 여섯 유형을 서버 순서대로 담지 않거나, `m > n`이거나, 대표 유형의 `m`이 0이면 거부한다.
- [ ] 실패하는 화면 테스트: 여섯 유형 모두 아래 문장이 나온다. 대표 유형의 `types[]`가 `26, 22`이고 입지 지표가 `20, 16`이면 `26판 중 22판`이다. 내 기록의 마지막 결과도 같다.

| 유형 | 첫 문장 (`/`에서 줄바꿈) |
| --- | --- |
| LOCATION | 더 오래되거나 작거나 가격이 높은 단지여도 / n판 중 m판에서 급지가 높은 쪽을 골랐어요. |
| NEW_BUILD | 같은 권역에서 연식이 5년 이상 차이 난 / n판 중 m판에서 더 새 단지를 골랐어요. |
| LARGE_COMPLEX | 같은 권역에서 500세대 이상 차이 난 / n판 중 m판에서 세대수가 더 많은 단지를 골랐어요. |
| HIDDEN_VALUE | 같은 권역에서 넓이당 가격이 20% 이상 차이 난 / n판 중 m판에서 가격이 더 낮은 단지를 골랐어요. |
| SEOUL | 서울과 경기, 인천 단지가 만난 / n판 중 m판에서 서울 쪽을 골랐어요. |
| METRO_AREA | 서울과 경기, 인천 단지가 만난 / n판 중 m판에서 경기, 인천 쪽을 골랐어요. |

- [ ] 구현: 둘째 문장은 그대로 셋째 줄이다. 줄바꿈 자리는 답의 두 그림(입지)을 다른 유형에도 맞춘 것이다. 예시 데이터에도 유형별 판 수를 넣는다.
- [ ] 확인: PC·태블릿에서 세 줄이 지표 칸과 겹치지 않고(위 124, 지표 218), 폭 360에서 카드가 넘치지 않는다. 커밋 `feature(web): 60판 결과의 설명에 실제 판 수를 표시`

### Task 7: 공유 창이 없을 때의 [공유하기]

**Files:** Modify `results/{share-button,share-actions}.tsx`, `results/results.css`, `mobile/mobile.css` · Test `share-button.test.tsx`, `mobile/worldcup-screen.test.tsx`, `e2e/{mobile-record,mobile-worldcup,tablet-worldcup}.spec.ts`, `e2e/usecases/worldcup/{share,tablet-worldcup}.spec.ts`

**Interfaces:** `share-actions.tsx`에서 `useShareActions(result, say): { save(): Promise<void>; copy(): Promise<void> }`를 꺼내 PC의 두 버튼, 시트, 메뉴가 함께 쓴다.

- [ ] 구현 전에 Figma 파일에서 새 시트와 메뉴를 찾아 치수를 맞춘다. 없으면 답의 그림에서 잰 아래 값을 쓴다.
  - 모바일: `BottomSheet`(`label="공유하기"`), 제목 `공유하기`, 줄 높이 57, 좌우 16, 줄 사이 선 1.
  - 태블릿: 176×104, 줄 높이 52, 오른쪽 끝을 카드에 맞추고 버튼 아래에 둔다. 아이콘 18, 왼쪽 18, 글자는 44에서 시작.
- [ ] 실패하는 테스트:
  - `navigator.share`가 없어도 [공유하기] 하나가 보인다. 누르면 모바일은 시트, 태블릿은 메뉴에 [이미지 저장]·[링크 복사]가 있다.
  - 공유 창이 `NotAllowedError`로 실패하면 바로 같은 시트나 메뉴가 열린다. `AbortError`면 아무것도 열리지 않는다.
  - 유형이 없으면 시트 없이 바로 링크를 복사하고 `링크를 복사했어요`를 알린다. 복사가 막히면 기존 안내를 보인다.
  - 항목을 누르면 닫히고 안내가 보이며 포커스가 [공유하기]로 돌아온다.
  - 태블릿 메뉴는 바깥 누르기, Escape, 다시 누르기로 닫힌다. Escape에 월드컵 창은 닫히지 않는다.
  - 모바일 시트는 뒤로 가기로 시트만 닫힌다. 내 기록의 결과 시트 위에서도 같다.
  - 1280 이상으로 돌리면 메뉴가 닫히고 두 버튼으로 바뀐다. 포커스 이어짐은 기존 테스트 그대로다.
- [ ] 구현: `failed` 상태와 `.wcr-share-fallback`을 없앤다. 아래 두 버튼은 공유 창이 없어도 반씩 나란하다. `mobile-record.spec.ts`의 `in two lines` 검사를 `side by side`로 바꾼다.
- [ ] 확인: 바꾼 단위 테스트와 E2E 통과. 태블릿 768·1024, 모바일 360·390 화면을 답의 그림과 견준다. 커밋 `feature(web): 공유 창이 없으면 공유 시트와 메뉴를 보임`

---

### Task 8: 문서와 마무리 (각 PR에 나눠 담는다)

- [ ] 문서마다 버전, 날짜, 변경 이력을 함께 고친다.

| 문서 | 내용 |
| --- | --- |
| `specs/ranking/{requirements,acceptance-criteria,decisions}.md` | 모으는 중 행의 `—`와 순위 없음, 3-9 답 확정 |
| `product/weekly-report-panel.md`, `product/platform-support.md` | 두 자리 평균, `권역 N곳`, 회차 줄 고정 |
| `specs/app-shell/{requirements,acceptance-criteria,decisions}.md` | 리포트의 고정 범위(AS-22), 검색창 170·200 |
| `specs/search/requirements.md` | 검색창 170·200 |
| `specs/map-exploration/{requirements,decisions}.md` | 지도 문구, 압구정 부근 확정(6), 구 평균 자릿수 확정(2), 목록 설명 확정(7) |
| `specs/worldcup/{requirements,acceptance-criteria,decisions}.md` | 새 설명과 공유 시트(기준 33·40). 남은 검토에서 3·4·5·8·9·14·16·17 정리 |
| `qa/catalog/worldcup.yaml` | UC-WC-020-E2, UC-WC-021-E2의 문장. `pnpm qa:validate`로 확인 |
| `architecture/{worldcup,app-shell}.md` | 공유 구조, `types[]`, 고정 줄 |

- [ ] PR마다 `pnpm check`와 전체 E2E를 돌린다. 유즈케이스 E2E는 PR 2에서 격리 백엔드(`geupjido-e2e`)로 돌리고 끝나면 가상머신을 끈다.
- [ ] 휴대폰·태블릿 실기기 확인은 이 계획에 없다. PR에 하지 않았다고 적는다.
