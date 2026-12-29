# 월드컵 실제 API 구조와 검증

> 상태: 실제 API 연동·자동 검증 완료, 실서버 쓰기·실기기 검증 남음 · 버전: 1.22 · 갱신: 2026-12-29

제품 기준은 [월드컵 SDD](../product/specs/worldcup/README.md), 구현 선택의 근거는 [ADR-009](../history/ADR-009-worldcup-server-game-state.md)다. develop `0b545035` 기반의 지정 Orca worktree에서 FE만 변경했다. 코드 작성·수정은 100% AI다. 최초 인계는 구현·검증까지였고, 후속 사용자 요청으로 커밋·push·develop 대상 PR 생성까지 승인됐다. merge는 포함하지 않는다.

## 계약과 파일 책임

- `api/contracts.ts`: 기존 지도 API 위치의 생성 `components` 타입을 재사용한다. 배포 OpenAPI의 월드컵 DTO는 required/null 표현이 부족해 `Required`와 실제 nullable 필드를 읽기 전용 BE 문서에 따라 보강한다. 생성 파일은 수정하지 않는다.
- `api/validation.ts`: 모든 네트워크 JSON을 unknown으로 받아 카드(급지1.0~5.9)·고정10판·연속 확정 기록·다음 판·완료·좌우 합100 또는 비공개 null·진행 수·목록을 검증한다. 계약 오류는 예시값으로 복구하지 않는다. 카드의 `zoneId`·`regionCode`·`initialTier`는 서버가 이 값을 저장하기 전에 만든 게임에서 `null`이다. `initialTier`가 `null`이면 `zoneTier`로 대신하지 않는다. 60판을 마친 날의 진행은 `nextMilestone`과 `roundsUntilNextMilestone`이 모두 `null`이다.
- `api/client.ts`: 상대 `/api/v1/worldcup`와 `credentials: 'include'`, `cache: 'no-store'`, AbortSignal을 사용한다. 서버 오류 메시지를 그대로 UI에 노출하지 않고 status/code를 구분한다. 요청 전·응답·JSON 해석 후 취소를 확인한다.
- 30판·60판 결과(`GET /results/30`, `/results/60`)는 `api.result30`·`api.result60`으로 읽는다. 계산은 서버가 하고 프런트는 값끼리 맞는지만 확인한다. 30판은 `state`가 `READY`일 때만 `tendency`와 `alignedPercent`가 있다. 60판은 대표 유형이 있을 때만 이름·강도가 있고 이미지를 저장할 수 있으며, 지표는 입지·신축·대단지·가치 순서의 4개다. `types`는 여섯 유형이 정해진 순서로 있고 `m`이 `n`보다 크지 않으며 대표 유형의 `m`이 1 이상인지 확인한다. 카드의 설명은 대표 유형의 `types[]` 판 수를 쓴다. 입지 지표(`metrics[]`)는 조건이 더 넓어 같은 이름이라도 판 수가 다르다. 화면에 쓰지 않는 점수(`score`, `supportPercent`)는 읽지 않는다. 아직 판이 모자라면 409 `RESULT_NOT_READY`, 오늘 기록이 없으면 404 `RESULT_NOT_FOUND`다. 화면은 `results/`가 그린다.
- 내 기록 요약(`GET /me`)은 `api.myRecord`, 마지막으로 60판을 마친 날의 결과(`GET /results/60/latest`)는 `api.latestResult60`으로 읽는다. 둘 다 GET이고 쿠키를 새로 만들지 않는다.
  - 처음 온 방문자도 `/me`는 200이다. 이름과 번호는 둘 다 `null`이거나 둘 다 있다. 오늘 마친 판과 남은 판은 더해서 60이고, 누적은 오늘보다 적을 수 없다. 어긋나면 계약 오류로 다룬다.
  - `/results/60/latest`는 오늘이 아닐 수도 있는 `/results/60`과 같은 모양이라 같은 검증(`parseSixtyResult`)을 쓴다. 60판을 마친 날이 없으면 404 `RESULT_NOT_FOUND`다.
- 내 선택 지도(`GET /selections/map`)와 비교 기록(`GET /selections/history?page=&zoneId=`)은 `api.selectionMap`·`api.history`로 읽는다. 화면은 [내 선택 지도](#내-선택-지도)다.
  - 둘 다 이 방문자의 모든 날짜를 세고, 쿠키가 없으면 200과 빈 값이 온다. 오류로 다루지 않는다.
  - 지도의 색은 서버 `band`로만 정한다. 서버는 비율을 반올림하기 전에 `band`를 나누므로 13/44판은 30%로 보이면서 `BELOW_30`이다. 비율과 `band`가 어긋나 보여도 오류가 아니다. 판 수와 맞는지(0판 `NO_COMPARISON`, 1~4판 `LOW_SAMPLE`)만 확인한다. `hasSelection`은 화면에 쓰지 않으므로 다른 값과 맞는지 보지 않는다.
  - 기록은 한 쪽이 4개이고 최근 100판까지다. 범위를 벗어난 쪽은 `items`만 비고 전체 수는 그대로 온다. 권역을 주면 그 권역이 다른 권역과 붙은 판만 온다. 같은 선택 비율(`consensus`)은 화면에 쓰지 않아 읽지 않는다.
  - 권역 비교 게임과 넘긴 판은 지도와 기록 어디에도 없다. 일반 월드컵의 같은 권역 판은 기록에만 있다.
- `live-source.ts`: 실제 서버를 부르는 `WorldcupApi`를 화면에 넘긴다. 예시 데이터로 대신하지 않는다.
- `fixture-api.ts`: 예시 경로(`/worldcup?scenario=`, `/map-exploration/fixtures`)가 쓰는 `WorldcupApi`다. 서버 계약과 같은 모양의 게임·진행·결과를 페이지 메모리에만 두고 서버를 부르지 않는다. 그래서 예시 경로도 실제와 같은 hook으로 움직이고, 권역 비교 시작 조건(단지 5곳)과 하루 60판 한도도 같다. 새로고침하면 처음으로 돌아간다. `scenario` 값은 `mixed`(기본)·`hidden`·`unavailable`·`failure`·`pending`·`sparse`·`long`과, 각 판을 고르기 직전에서 시작하는 `end10`·`end20`·`end30`·`end60`, 30판·60판 결과에서 시작하는 [결과 시나리오](#결과-예시-시나리오), 선택 지도를 보는 `map`(오늘 59판)과 `map-full`(오늘 60판), 내 기록을 보는 `me`(어제 60판, 오늘 12판)다. 내 기록의 이름은 서버처럼 첫 게임을 시작한 뒤에 생긴다. 두 지도 시나리오는 다섯 색이 모두 있고 기록이 100판까지 차 있다. 고른 판은 `fixture-picks.ts`가 서버와 같은 규칙으로 지도와 기록에 센다. 서버 계약에는 비율을 숨기는 이유가 하나뿐이라 `unavailable`은 `hidden`과 같게 보인다.
- `source.ts`: 화면이 받는 `WorldcupSource`(`api`, 안내 문구, 예시 타임라인, 결과를 본 기록 `seen`, 권역 경계 `outlines`)를 정한다. `api`는 늘 있으므로 실제 경로인지는 `ExplorationPage`의 `live`로 구분한다. 예시 경로는 서버 타임라인을 읽지 않는다.
- `use-live-worldcup.ts`: 세션별 게임 snapshot, 일반/권역 scope, 제출 잠금, 불확실한 응답 복구, 피드백/다음 판 타이머, 날짜 경계를 소유한다. 실제 경로와 예시 경로가 함께 쓰는 하나뿐인 진행 hook이다.
- `flow.ts`: 오늘 판 수로 다음 화면(`endAfter`), 지나가는 알림(`toastAfter`), 진행판의 목표와 10칸(`railGoal`, `railCells`)을 정하는 순수 함수다.
- `seen-results.ts`: 오늘 30판·60판 결과를 보았는지 `localStorage`에 한국 날짜로 남긴다. 저장이 막히면 페이지 메모리에만 남긴다. 날짜는 서버가 준 값을 쓴다. 실제 경로는 `browserSeen`을, 예시 경로는 페이지 메모리만 쓰는 `createPageSeen`을 `WorldcupSource.seen`으로 넘긴다. `createPageSeen`도 날짜별로 기억하므로 어제 결과를 본 것이 오늘 `60판 완료!`를 건너뛰게 하지 않는다. 그래서 예시 주소는 새로고침할 때마다 같은 화면에서 시작하고 실제 기록을 건드리지 않는다.
- `results/`: 30판·60판 결과다. `use-result.ts`가 결과를 읽고 다시 시도하며, `result-frame.tsx`가 제목과 불러오는 중·실패를, `thirty-result.tsx`와 `sixty-result.tsx`가 카드를 그린다. 30판 결과의 문구와 값은 `thirty-shape.ts`가 정하고 진행 막대도 같이 쓴다. 카드는 응답만 받고 아무것도 계산하지 않는다(정수 반올림만 한다). 유형의 이름·설명·그림은 `personality.ts`에 있다.
- `results/use-share-actions.ts`, `results/share-actions.tsx`, `results/share-button.tsx`, `results/share-image.ts`: [이미지 저장]·[링크 복사]와 [공유하기]다. 창의 60판 결과는 `ShareLinks`가 태블릿이면 글자 모양의 [공유하기] 하나, PC면 두 버튼을 고른다. 폭이 1280을 넘나들어 버튼이 바뀔 때 거기 있던 포커스는 새 첫 버튼으로 옮긴다. 이미지는 Canvas 2D로 1080×1920을 그린다. 글꼴(800 포함)과 그림을 먼저 불러온 뒤 그리므로 글꼴이 늦어도 다른 글꼴로 저장되지 않는다.
- `selection-map/`: [내 선택 지도](#내-선택-지도)와 거기에 그릴 [권역 경계](#권역-경계-파일)다. `outlines.ts`가 경계 타입, 파일 불러오기, 누른 자리에서 가까운 권역 찾기(`nearestZone`)를, `build-outlines.ts`가 투영과 단순화를 맡는다.
- `my-record/`: [내 기록](#내-기록) 패널과 거기서 여는 창이다. `record-panel.tsx`가 패널을, `labels.ts`가 날짜와 시각 문구를, `record-dialog.tsx`가 결과 창과 내 선택 지도 창을 맡고 크기는 `record-dialog.css`에 있다. `last-result.tsx`(마지막 60판 결과와 안내)와 `use-notice.ts`(잠깐 보이는 안내)는 창과 모바일 시트가 함께 쓴다.
- `start-link.ts`: 시작 링크 `/?worldcup=start`를 만들고 읽고 지운다. `LiveMapPage`가 `/`와 `/map-exploration`에서 읽어 `ExplorationPage`에 넘기고, 월드컵이 실제로 열린 뒤 `replace`로 이 값만 지운다. 다른 쿼리와 hash는 적힌 그대로 둔다.
- `use-live-data.ts`, `live-data.tsx`: 타임라인 읽기와 되풀이해 읽는 공통 hook(`useRead`, `useReadClock`), scope별 취소, 오류·빈 목록·재시도, 타임라인 이동의 로컬 취소·오류 UI를 담당한다. 실제 상세 조회·이동의 권위와 최신 탐색 취소는 ExplorationPage가 소유한다. 페이지 성공 revision·재진입·1분 주기·window focus에서 재조회한다. 전체 선택5건 미만이면 타임라인 영역을 숨긴다.
- `window/window-dialog.tsx`: 월드컵 창과 내 기록 창이 함께 쓰는 native dialog다. 열기·닫기, 화면 잠금, Tab 순환, 한글 조합 중 Escape, 닫은 뒤 포커스 복귀를 맡는다. 창에는 제목 `#worldcup-title`이 있어야 한다.
- `worldcup-dialog.tsx`: 처음 설명을 맡고, 설명 뒤에는 진행 hook을 한 번만 만든다. `useWorldcupSurface()`가 `window`(태블릿·PC)와 `screen`(모바일) 가운데 하나를 고르고 `WindowDialog` 안의 `WorldcupWindow`나 `MobileFrame` 안의 `WorldcupScreen`을 그린다. 모바일 경계를 넘으면 화면이 새로 만들어져 서버의 현재 게임을 다시 읽고, 태블릿과 PC 사이나 태블릿을 돌릴 때는 다시 읽지 않는다.
- `mobile/`: 휴대폰의 탭 화면이다. [모바일 화면](#모바일-화면)에 적는다.
- `track.tsx`, `track.css`, `use-track-results.ts`: 오늘 60판의 진행 막대와 그 끝의 두 결과다. 모바일과 세로 태블릿이 함께 쓴다. 결과는 막대가 보일 때만 읽는다. 30·60판이 되면 결과 API를 읽어 비율과 유형 그림을 넣는다.
- `use-media.ts`: 어느 화면을 쓰는지와 reduced motion을 읽는다. 폭 기준은 셸의 `layout.ts`를 따른다. 창의 상태는 지도 페이지의 `worldcup-host.tsx`가 맡고, 모바일이면 셸에 `worldcupTab`으로 알린다.
- `window/play-view.tsx`, `use-play-view.ts`, `card-facts.ts`: 창과 모바일이 함께 쓴다. 고치면 두 화면이 같이 바뀐다. `usePlayView`가 hook의 상태를 화면에 쓸 값(움직임, 10칸, 권역 이름, 누르면 넘어가기)으로 바꾸고, `PlayMain`이 대진·불러오기·실패·끝 화면·결과 가운데 하나를, `PlayStatus`가 스크린리더 안내와 짧은 알림을 그린다. `cardFacts`는 카드의 값과 읽는 이름을 정한다.
- `window/`의 나머지: 월드컵 창이다. `worldcup-window.tsx`는 창 틀 안에 진행(`ProgressRail`, 세로 태블릿은 `ProgressTop`)·`PlayMain`·[내 선택 지도]를 놓고, 지도를 여닫는 상태만 가진다. 크기는 [태블릿 창](#태블릿-창)에 적는다. `progress-rail`·`match-cards`(창의 카드)·`house`·`window-button`·`intro-steps`·`end-screens`가 부분을 그린다. 모바일은 이 가운데 진행판(10칸 `SetCells`는 함께 쓴다)과 창의 카드만 쓰지 않는다. 그림 자료는 `art-data.ts`(움직이는 조각의 좌표·색)와 `public/assets/worldcup/`에 있다.
- `window/use-scene.ts`: 판이 끝난 카드를 0.18초 더 그려 밀려나는 움직임을 만든다. 20·40·50판 뒤에는 그 전에 10칸이 0.52초 물결친다. 모바일은 일반 월드컵에 10칸을 그리지 않으므로 물결 없이 바로 밀려난다. 끝 화면으로 갈 때와 reduced motion에서는 기다리지 않는다. hook의 진행은 이 움직임을 기다리지 않는다.
- `ExplorationPage`: 월드컵 진입 scope·읽기 refresh revision과 타임라인 이동 요청을 소유한다. 실제 지도 메뉴/권역 상세를 활성화하고 실제 source에는 예시 본인 타임라인을 추가하지 않는다.

게임 카드에는 권역 ID만 있고 좌표가 없다. 실제 경로에서는 이 카드로 지도를 옮기지 않으며 `navigationZone`을 만들지 않는다. 예시 경로는 페이지가 가진 예시 권역에서 같은 ID를 찾아 `navigationZone`을 붙이므로(`withNavigation`), 내 선택 줄을 눌러도 그 권역이 열린다. 서버 타임라인에는 실제 zoneId가 있으므로 지도 source.loadZone으로 좌표·geometry를 확인한 다음 기존 선택 경계로 이동한다. 급지 없는 타임라인 행에 임의 급지를 표시하지 않는다.

## 게임 흐름과 경합

1. 진입하면 scope의 `GET .../games/current`를 조회한다. `404 GAME_NOT_FOUND` 또는 완료된 최근 게임이면 시작으로 간다. 권역 신규 시작 전 zones의 canStart를 확인하고 부족하면 alternatives를 조회한다. 이어갈 미완료 권역 게임은 신규 후보 조건으로 막지 않는다.
2. `POST .../games`는201 신규 또는200 이어하기다. 일반 경로와 `/zones/{zoneId}/games` 경로를 분리한다. 고정 matchups에서 서버 nextRoundNumber에 해당하는 판만 표시한다.
3. 선택/넘김을 동기 잠금 후 `PUT .../current/rounds/{n}/vote` 또는 `/skip`으로 보낸다. 선택 body는 selectedComplexId, 넘김은 본문이 없다. 응답 게임과 해당 확정 기록·roundResult를 확인한 뒤에만 성공 callback을 호출한다. 비율은 서버 available/leftPercent/rightPercent만 사용한다.
4.409 충돌과404 게임 소실은 새 성공을 만들지 않고 해당 흐름의 현재 상태로 재동기화한다. GAME_UNAVAILABLE은 부족 안내·권역 대안, DAILY_GAME_LIMIT_REACHED는 일일 종료로 구분한다.
5. 네트워크·응답 검증 실패로 결과가 불확실하면 재시도에서 먼저 current를 읽는다. 같은 snapshot의 같은 선택/넘김이 저장됐으면 재전송 없이 성공을 확인한다. 다른 확정 기록·다른 게임이면 최신 진행으로 돌아가며 본인 새 선택으로 세지 않는다. 미저장일 때만 같은 요청을 보낸다. 시작 응답 유실도 재시도 GET으로 이미 생성된 게임을 찾는다.
6.10판 완료 후 피드백 시간을 마치면 최신 current를 확인하고 다음 게임을 시작한다. 다른 탭에서 이미 시작한 미완료 게임이 있으면 그것을 이어간다. 일일 한도에 도달하면 자동 생성/재전송을 멈춘다.
7. 한국 날짜는 Asia/Seoul로 비교한다. 일반 조회·시작·재시도 GET이 자정을 가로지르면 새 날짜 current를 읽는다. 열린 전날 카드도 다음 입력 전에 다시 읽고 투표하지 않는다. 권역 비교는 날짜로 초기화하지 않는다.

### 10판마다 멈추는 단계

10·30·60판과 권역 비교의 끝에서 늘 멈춘다. 고른 뒤 넘어가는 시간은 `progressDelay`가 정한다(공개 0.7초, 비공개 0.45초, reduced motion 0.6초).

| 때 | 하는 일 |
|---|---|
| 일반 월드컵을 열 때 | `/progress`를 먼저 읽는다. 60판이면 `current`만 읽고 `end: 'sixty'`, 30판이고 그날 30판 결과를 본 적이 없으면 `end: 'thirty'`, 그 밖에는 대진 |
| 10판째를 저장한 뒤 | `/progress`를 다시 읽는다. 10·30·60판이면 `end`에서 멈추고, 20·40·50판이면 `toast`와 함께 다음 게임으로 간다 |
| 권역 비교 10판째 뒤 | `/progress`를 읽지 않고 `end: 'zone'` |
| `/progress`를 읽지 못함 | 결과 화면만 건너뛰고 대진으로 이어진다. 판 수(`done`)는 비워 둔다 |

판 수는 서버의 `completedRounds`(넘긴 판 포함)를 기준으로 하고, 게임 안에서는 저장된 기록 수를 더해 센다. `end`에서는 게임을 새로 시작하지 않는다. `proceed()`는 `feedback`에서는 남은 시간을 건너뛰고 `end`에서는 다음 대진을 부르며, 잇달아 불러도 한 번만 움직인다.

`toast`는 다음 게임 내내 상태에 남는다. `RoundToast`가 2.6초를 재고, 태블릿을 돌려도 unmount되지 않게 dialog가 창 옆에 둔다.

### 30판·60판 결과

`end: 'thirty'`는 `ThirtyEnd`, `end: 'sixty'`는 `SixtyEnd`가 그린다. `SixtyEnd`는 그날 결과를 본 기록이 없으면 `SixtyBurst`(`60판 완료!`)부터 보인다. 두 화면 모두 서버 날짜(`state.date`)를 key로 써서 날짜가 바뀌면 새로 읽는다.

- 본 기록은 결과 카드가 실제로 그려진 뒤 응답의 `date`로 남긴다. 불러오는 중이거나 실패하면 남기지 않는다.
- 결과를 읽는 동안 화면이 사라지면 요청을 취소하고 늦은 응답을 버린다.
- `RESULT_NOT_FOUND`(404)와 `RESULT_NOT_READY`(409)는 자정이 지난 경우일 수 있어 `play.expire()`를 부른다. `expire()`는 `/progress`를 다시 읽어 날짜가 바뀌었을 때만 안내와 함께 오늘 대진으로 간다. 날짜가 같거나 읽지 못하면 `false`를 돌려주고 결과 자리에 실패와 [다시 시도]를 보인다. 같은 날의 잘못된 응답 때문에 결과와 대진 사이를 되풀이하지 않게 하려는 것이다.
- [이미지 저장]·[링크 복사]의 안내는 `play.say(text)`로 띄운다. `notice`와 같은 자리와 시간을 쓰고 매번 새 `id`라 같은 문구도 다시 보인다.
- 링크 복사는 Clipboard API만 쓴다. 보안 연결이 아니거나 권한이 막히면 복사가 막혔다고 알린다.

### 태블릿 창

창은 하나이고 크기만 다르다. `window.css`의 `.wcw-stage`가 `--wcw-*` 변수(폭, 높이, 진행판과의 간격, 내용의 자리, 닫기와 알림의 높이)를 배치별로 정하고 나머지 규칙은 변수를 쓴다. 내용의 폭은 세 창 모두 688이다.

| 창 | PC | 가로 태블릿(1024~1279px) | 세로 태블릿(768~1023px) |
|---|---|---|---|
| 월드컵 | 1048×640 | 992×640 | 728×670 |
| 월드컵의 내 선택 지도 | 1048×640 | 992×640 | 728×854 |
| 내 기록의 60판 결과 | 784×502 | 728×446 | 728×446 |
| 내 기록의 내 선택 지도 | 1048×576 | 992×576 | 728×792 |

월드컵의 내 선택 지도가 세로에서 더 높은 것은 `.wcw`의 `data-tall-map`으로 정한다. `:has()`로 안쪽의 `data-layout`을 보면, 지도를 연 채 태블릿을 돌렸을 때 WebKit이 스타일을 다시 계산하지 않아 창이 670에 머물고 [비교 계속하기]가 잘린다.

- 요소가 달라지는 곳만 `usePortraitTablet()`(`layout.ts`)을 쓴다. 세로는 `ProgressRail` 대신 `ProgressTop`을, `SelectionMap`에 `tall`을 넘긴다. CSS는 `html[data-layout='tablet']`과 `max-width: 1023px`로 나눈다.
- 진행 hook과 지도의 상태는 배치를 모르므로 돌려도 판, 결과, 보던 권역과 쪽이 남는다. 지도의 두 부분은 `key`로 순서만 바꿔 포커스도 남는다.
- 모바일로 줄어 창을 연 버튼까지 사라지면 `WindowDialog`는 셸이나 새 화면이 이미 옮긴 포커스(내 기록 탭, 설명의 [다음])를 그대로 둔다. 아무도 받지 않았을 때만 지금 고른 메뉴로 보낸다.
- 닫기 버튼은 터치 화면의 공통 규칙으로 44가 되므로, 태블릿에서는 시안의 32 자리를 가운데에 두고 넓힌다.
- 검증: `e2e/tablet-worldcup.spec.ts`(자리·잘림·돌리기·공유·낮은 화면).

### 모바일 화면

`WorldcupScreen`은 PC 창과 같은 진행 hook, 같은 부품을 쓰고 배치만 `mobile/mobile.css`가 정한다. 문구와 조건을 복사하지 않는다.

- **함께 쓰는 것:** `usePlayView`(판이 끝난 카드의 움직임, 권역 이름, 10칸), `PlayMain`(대진·불러오기·실패·끝 화면·결과), `cardFacts`(카드의 값과 읽는 이름), `IntroSteps`, `RoundToast`다. 모바일만 다른 것은 `PlayMain`에 넘기는 `Card`(`MobileCard`)와 `Share`(`ShareButton`)다. `Share`가 있으면 60판 결과의 [내 선택 지도]가 그 옆(`.wcr-actions`)에 선다.
- **내 선택 지도:** `WorldcupScreen`이 PC 창처럼 `mapOpen`만 갖고, 열려 있는 동안 `paused`를 넘겨 진행이 넘어가지 않게 한다. 지도에는 `useBackLayer`를 써서 뒤로 가기와 지금 탭 누르기가 결과로 돌아온다.
- **자리:** `.wcm`은 셸 밖에 그려지고 탭 바 위까지 채운다. 셸의 `--shell-tab-bar`가 보이지 않아 `mobile.css`가 58px과 안전 영역을 `--wcm-tabs`로 다시 적는다. 탭 바 높이를 바꾸면 함께 고친다.
- **안내 문구:** `screenNote`는 예시 경로만 넘긴다. 시안보다 위의 여백(높이 16)에 겹쳐 그려 예시와 실제의 배치가 같다. 실제 경로의 문구(`익명 쿠키로 이어하기…`)는 시안에 자리가 없어 모바일에서 보이지 않는다.
- **나가기:** 닫기 버튼이 없다. 다른 탭을 누르면 셸이 `worldcupTab.onClose`를 부른다. 월드컵 자체에는 뒤로 가기 칸(`useBackLayer`)을 쓰지 않는다. 자기 버튼([지도 보기])으로 닫을 때만 포커스를 돌려주고, 탭을 눌러 나가면 누른 탭에 둔다.
- **스크롤:** 문서가 아니라 `.wcm-page`가 스크롤된다. 설명의 단계, 끝 화면, 결과가 바뀌면 `useFromTop`이 맨 위로 올린다. 대진 사이에서는 올리지 않는다.
- **공유:** `ShareButton`은 결과를 받자마자 이미지를 그려 두고, 누르면 기다리지 않고 `navigator.share`를 부른다. Safari는 누른 직후가 아니면 공유 창을 막는다. `AbortError`(방문자가 닫음)가 아닌 오류나 `navigator.share`가 없는 경우 모바일은 `BottomSheet`, 태블릿(`link`)은 버튼 아래 메뉴를 연다. 유형이 없으면 열지 않고 바로 복사한다. 저장과 복사는 `useShareActions`를 PC의 두 버튼과 함께 쓴다. 메뉴는 `document`의 capture 단계에서 Escape를 먼저 받아 월드컵 창이 함께 닫히지 않게 한다. Safari는 누른 버튼에 포커스를 주지 않으므로 열기 전에 [공유하기]에 포커스를 옮겨, 닫을 때 돌아올 자리를 만든다. 공유 창이 열린 동안의 두 번째 누름은 무시한다.

### 결과 예시 시나리오

`/worldcup?scenario=<이름>`으로 연다. 값은 `fixture-results.ts`에 있다.

| 이름 | 보이는 것 |
|---|---|
| `r30` | 30판 결과: 같은 쪽 |
| `r30-mixed` | 30판 결과: 둘 다 |
| `r30-different` | 30판 결과: 다른 쪽 |
| `r30-few` | 30판 결과: 비교한 판 적음 |
| `r30-no-comparable` | 30판 결과: 비교할 판 없음 |
| `r30-skipped` | 30판 결과: 모두 넘김 |
| `r60` | 60판 결과: 입지 근본파 |
| `r60-new-build` | 60판 결과: 신축 개척파 |
| `r60-large-complex` | 60판 결과: 대단지 안정파 |
| `r60-hidden-value` | 60판 결과: 숨은 가치 발굴파 |
| `r60-seoul` | 60판 결과: 서울 중심파 |
| `r60-metro-area` | 60판 결과: 수도권 생활권파 |
| `r60-early` | 60판 결과: `가장 가까운 유형` 꼬리표와 판이 모자란 지표 |
| `none` | 60판 결과: 유형 없음 |

`end30`과 `end60`은 마지막 판을 고르기 직전에서 시작하므로 `60판 완료!`까지 이어서 볼 수 있다.

`ratio`는 되찾은 판에서 비어 있다(`undefined`). 서버가 비율을 숨긴 `hidden`과 구분해야 "고른 사람이 적어서"라고 잘못 말하지 않는다. `notice`는 고른 결과가 아니라 대진이 바뀐 이유를 알리는 문구다. 올 때마다 `id`가 바뀌어 같은 문구도 새 요소로 그려지고, hook이 2.2초 뒤나 다음 판이 저장될 때 지운다.

서버는 외부 game ID·version·startedAt을 제공하지 않는다. 프론트는 10판 snapshot과 이미 확인한 선택/넘김 기록으로 변경을 확인한다. 서로 다른 두 게임의 snapshot이 완전히 같고 기존 확정 기록도 구분되지 않는 극단적 경합은 클라이언트만으로 식별할 수 없다. 다중 탭에서 조회와 PUT 사이의 원자적 게임 버전 조건이 필요해지면 BE 계약 보완을 검토한다.

모든 요청과 타이머는 scope 변경·unmount에서 취소한다. 취소를 무시하는 응답도 생존 flag·signal로 차단한다. 닫기가 서버의 이미 저장된 선택을 롤백한다는 의미는 아니다. 닫힌 사이 저장된 판은 다음 current로 복구된다.

### 내 선택 지도

`WorldcupWindow`는 지도를 열고 닫는 상태(`mapOpen`)만 갖고 진행 hook은 그대로다. 열려 있는 동안 창을 누르거나 Enter를 쳐도 넘기기로 세지 않는다. 고른 뒤의 hook 타이머는 그대로 흘러 돌아오면 다음 판이고, `10판 완료!`의 3초는 끝 화면이 다시 그려질 때 새로 센다. 판을 보내는 중에 열었으면 저장이 끝날 때 `revision`을 바꿔 넘긴다. `SelectionMap`은 보던 권역·쪽·포커스를 둔 채 집계와 기록만 뒤에서 다시 읽으므로 방금 고른 판이 빠지지 않는다. 다시 읽지 못하면 앞의 값을 그대로 둔다. 진행판의 `MapButton`은 화면에서는 왼쪽이지만 DOM에서는 카드 뒤에 있어 Tab이 단지 카드에 먼저 간다.

- `SelectionMap({ source, layout?, onBack?, onContinue?, canContinue, revision? })`이 두 읽기를 모두 갖는다. 월드컵 창 밖에서도 쓸 수 있고 `onContinue`가 없으면 이어 하기 버튼이, `onBack`이 없으면 뒤로 버튼이 없다.
- `layout`은 `split`(기본, PC와 가로 태블릿. 기록이 왼쪽이다), `tall`(세로 태블릿. 지도가 먼저이고 기록은 두 칸 두 줄이며 창 크기에 고정된다), `stack`(모바일. 지도가 먼저이고 `.wcs`가 스크롤된다)이다. DOM 순서도 함께 바뀌어 읽는 순서가 화면과 같다.
- `stack`의 스크롤은 `useSteadyScroll`이 맡는다. 그 목록에서 본 가장 큰 높이를 `min-height`로 지켜 쪽 버튼이 움직이지 않게 하고, 내용이 짧아져 브라우저가 스크롤을 당기기 전의 자리로 되돌린다. 다른 권역으로 바뀌면 높이를 새로 재고, 제목보다 아래에 있었으면 제목으로 올린다. 폭이 바뀌었으면 다음에 쪽을 넘길 때 높이를 새로 잰다.
- `ZoneMap`의 그림은 상자에 비율대로 맞춰 가운데 놓인다(모바일은 남는 자리가 생긴다). 누른 자리를 지도 좌표로 바꿀 때 이 여백을 뺀다.
- 기록은 요청한 것(`request`)과 보이는 것(`shown`)을 따로 두어 제목·쪽·목록이 새 응답과 함께 바뀐다. 요청이 바뀌면 앞 요청을 취소한다. 지도 쪽은 집계와 경계 파일을 각각 읽고 실패한 것만 다시 읽는다.
- `ZoneMap`은 SVG path에 `role="button"`을 주고 Tab은 한 권역에만 둔다(roving tabindex). 포커스 고리와 선택 테두리는 이웃 권역에 가리지 않게 따로 맨 위에 그린다.
- 누르면 먼저 브라우저가 맞힌 path(`event.target`)를 믿는다. `click`의 좌표는 정수라 4px 권역을 좌표로 다시 찾으면 옆 권역이 나온다. 비교한 권역을 맞히지 못했을 때만 `nearestZone`으로 12px(`REACH_PX`) 안을 찾는다.
- 경계 파일(`import()`)은 한 번 실패해도 다시 요청된다. Chromium과 WebKit에서 빌드된 앱으로 확인했다. 그래서 [다시 시도]에 별도 처리가 없다.
- 서버에는 있고 경계 파일에는 없는 권역은 지도에 그려지지 않지만 기록에서 열 수 있고 말풍선도 나온다.

2026-12-26에 실제 경계 파일의 권역 282곳을 1280×800에서 확인했다. 서버 응답은 모두 모의 값이고 개발 서버에는 쓰지 않았다. 권역 ID가 개발 서버와 같은지는 `pnpm outlines:check`로 따로 보았다. 모두 화면에 누를 자리가 있었다. 비교한 212곳의 안쪽을 눌렀을 때 210곳이 그 권역을 열었고, 나머지 2곳(목동)은 원래 경계가 이웃과 겹쳐 위에 보이는 권역이 열렸다.

### 내 기록

레일의 패널과 휴대폰의 탭 화면이다. 실제 지도와 예시 경로의 모든 폭에 메뉴가 있다.

- `worldcup-host.tsx`가 `useWorldcupSurface()`를 보고 앱 화면 틀의 `record` 슬롯에 태블릿과 PC는 `RecordPanel`, 모바일은 `RecordScreen`을 넘긴다. 어느 창(`result`·`map`)을 어디서 열었는지도 여기에 있고, 모바일로 줄면 지운다. 다시 넓혀도 창과 패널은 저절로 열리지 않는다.
- 모바일의 `RecordScreen`(`mobile/record-screens.tsx`)은 `RecordPanel`을 `onClose` 없이 그려 닫기 버튼을 뺀다. 연 것(`result`·`map`)은 이 컴포넌트의 상태라 탭을 옮기거나 폭이 바뀌면 함께 사라진다. 결과는 `BottomSheet` 안의 `LastResult`이고, 지도는 `layout="stack"`인 `SelectionMap`이다. 지도가 열린 동안 패널은 `hidden`으로 남겨 돌아왔을 때 다시 읽지 않는다.
- 결과의 모양(`.wcr-*`)은 월드컵 탭(`.wcm`)과 시트(`.wcm-sheet`)가 `mobile.css`의 같은 규칙을 쓴다. 시트에 넣을 것을 바꾸면 두 곳을 함께 본다.
- 패널의 값은 모두 `api.myRecord` 하나에서 온다. 월드컵을 닫을 때(`revision`), 1분마다, 창으로 돌아올 때 다시 읽는다. 다시 읽는 동안과 다시 읽기에 실패했을 때는 앞의 값을 그대로 둔다.
- `어제 결과 열기`의 어제는 응답을 받은 때의 한국 날짜로 정한다. 렌더할 때마다 시각을 읽지 않는다. 오늘 판이 남았으면 결과는 오늘 것이 아니므로, 방문자 시계가 조금 늦어 같은 날로 보여도 `어제`로 적는다.
- 누를 수 없는 칸과 버튼은 `disabled` 대신 `aria-disabled`를 쓴다. 60번째 판을 마치고 월드컵을 닫으면 포커스가 [내일 다시 할 수 있어요]로 돌아와야 하기 때문이다.
- 내 선택 지도 창은 `SelectionMap`을 `onContinue` 없이 그린다. 뒤에 진행 중인 판이 없어 돌아갈 곳이 없고, 저장을 기다리는 판도 없어 `revision`을 넘기지 않는다. 높이는 `record-dialog.css`가 정한다.
- 창 아래 문구는 `RecordDialog`의 `note`로 받는다. 예시 경로만 `검토용 예시` 문구를 넘긴다. 실제 경로의 문구는 월드컵을 이어 하는 창의 말이라 넘기지 않는다.
- 결과 창은 60판 결과의 카드(`SixtyResultCard`)와 공유 버튼(`ShareLinks`)을 그대로 쓴다. 지난 날의 결과일 수 있어 설명에 날짜를 적고, 유형이 없을 때의 문구도 `past`로 바꾼다. 결과가 404면 창을 닫고 패널을 다시 읽는다. 다른 실패는 [다시 시도]를 보인다.

예시는 `/worldcup?scenario=me`(어제 결과 있음), `mixed`(처음 온 방문자), `r60`·`none`(오늘 60판), `map-full`(기록이 찬 내 선택 지도)이다. 예시의 오늘은 2026-11-20로 고정돼 있어, 실제 시계로 열면 `me`의 칸은 `11월 19일 결과 열기`다. E2E(`e2e/my-record.spec.ts`)는 시계를 그날로 맞춘다. 실제 지도의 레일과 권역 상세 위에 뜨는 창은 같은 파일이 모의 응답(`e2e/helpers/live-map.ts`)으로 확인한다. 모바일은 `e2e/mobile-record.spec.ts`가 본다.

### 권역 경계 파일

`selection-map/zone-outlines.json`은 권역 282곳의 이름·경로·중심을 484×340에 맞춰 단순화한 생성 파일이다(gzip 약 41KB). 손으로 고치지 않는다. 고른 이유와 다시 만들 때는 [ADR-016](../history/ADR-016-static-zone-outlines.md)에 있다.

| 명령 | 하는 일 |
|---|---|
| `pnpm outlines:generate` | 서버에서 경계를 읽어 파일을 다시 만든다. 한 곳이라도 실패하면 파일을 바꾸지 않는다 |
| `pnpm outlines:check` | 파일의 권역 ID가 서버와 같은지 본다. 네트워크가 필요해 `pnpm check`와 CI에는 없다 |

둘 다 GET만 하고 뒤에 서버 주소를 붙일 수 있다. 붙이지 않으면 가장 최근 [OpenAPI 사본](api/INDEX.md)의 서버를 쓴다.

- 길이와 좌표는 모두 0.1px 단위 정수다. `nearestZone`의 `point`와 `reach`도 같은 단위이므로 12px은 `120`이다.
- 구멍도 하나의 고리로 들어 있으므로 `fill-rule="evenodd"`로 칠한다.
- `WorldcupSource.outlines()`가 돌려준다. 실제 경로는 `import()`로 이 파일을 읽어 첫 화면 묶음에 들어가지 않는다. 예시 경로는 `fixtures.zones`의 경계로 같은 모양을 만든다.
- `build-outlines.ts`는 Node 스크립트와 예시 경로가 함께 쓴다. Node가 타입만 지우고 바로 실행하므로 이 파일에서는 타입만 import한다.

## 읽기·숫자·접근성

서버 progress는 오늘 일반 선택+넘김 확정 판을 센다. 권역 비교가 성공해도 progress의 일반 수를 로컬 증가시키지 않고 재조회한다. 지도 급지·순위·유효표를 즉시 갱신했다고 표시하지 않는다.

타임라인은 공개 최근20건이고 같은 쿠키의 mine을 `나`로 표시한다. 전체 목록5건 임계값과 권역 목록 빈 결과를 분리한다. API가 없는 급지·좌표를 만들지 않고, 상세 조회 실패에는 재선택을 안내한다. 필터 변경·응답 취소·목록 스크롤은 기존 shell 컨테이너를 유지한다.

첫 설명 키는 `geupjido.worldcup.intro.v2`이고 익명 쿠키와 별개다. 예전 화면의 키 `v1`은 읽지 않는다. `WorldcupDialog`가 열릴 때 기록을 한 번 읽어 보일지 정하고, 설명이 화면에 나온 뒤 effect에서 기록한다. 그래서 StrictMode에서 effect가 두 번 돌아도 설명이 사라지지 않는다. 설명의 버튼은 단계가 바뀌어도 같은 요소라 누르고 있는 Enter(`event.repeat`)를 막는다. 카드는 처리 중에도 `disabled` 대신 `aria-disabled`를 써서 focus를 잃지 않고, 고른 뒤 같은 버튼의 Enter가 다음 판으로 넘기기가 된다. dialog.showModal·배경 inert·정/역 Tab 순환·IME Escape 보호·body overflow 복원·원래 trigger 또는 지도 메뉴 focus 복귀를 유지한다. 비동기 상태가 바뀌어도 유효한 닫기 focus를 빼앗지 않는다. 모바일은 창이 아니라 탭 화면이라 dialog·중앙 배치·닫기 설명이 해당하지 않으며 [모바일 화면](#모바일-화면)을 따른다. 모바일 타임라인은 미제공이다.

## 배포·쿠키

[고정 OpenAPI](api/INDEX.md)와 BE main `2e4aab80`의 [게임](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-game-api.md), [카드](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-card-api-contract.md), [권역](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-zone-selection-api.md), [타임라인](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-timeline-api.md), [배포 인계](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/dev-api-frontend-handoff.md)를 대조했다. BE를 수정하지 않았다.

프론트는 동일 출처 상대 `/api`를 사용한다. 로컬 Vite는 기존 MAP_API_PROXY_TARGET으로 대상을 선택하며 운영도 같은 origin 경로를 전달해야 한다. gjd_uid는 HttpOnly·Secure·SameSite=Lax라 JS로 읽거나 localStorage에 저장하지 않는다. 개발 API 절대 주소를 브라우저에서 직접 호출하는 교차 사이트 방식으로 바꾸지 않는다. Safari 실연동은 신뢰할 수 있는 HTTPS 프론트 또는 HTTPS 동일 사이트 배포에서 검증해야 한다.

## 검증 기록

Node24.15.0·pnpm11.13.0을 사용했다. 실행 명령은 `npx --yes --package=node@24.15.0 --package=pnpm@11.13.0 -- <명령>`이다. 최종 결과는 다음과 같다. 이번 실행 환경은 macOS이며 Linux WebKit 검증을 대체하지 않는다.

| 검사 | 기대 | 현재 결과 |
|---|---|---|
| 시작 baseline `pnpm test` | 기존 단위 회귀 |236개 통과 |
| API·상태·읽기 테스트 | 계약·409·응답 유실·시작 유실·날짜·scope·타임라인 stale | 27개 추가 단위 테스트 포함 전체263개 통과. 두 일반 자정 경계와 필터 scroll 회귀는 실패→성공 확인, 권역 게임은 자정 뒤에도 유지 확인 |
| `pnpm check` | 토큰·타입·lint·format·단위·운영 build | 단위263개(30파일)·전체 품질 gate·운영 빌드 통과 |
| 실제 월드컵 경로 E2E | desktop Chromium/mobile Chromium·WebKit | 전체156개 통과·48개 플랫폼 조건 제외·실패0. 실제 월드컵/쿠키·후속 리뷰는25개 통과·14개 모바일 타임라인/desktop 배치 조건 제외 |
| 격리 HTTPS cookie E2E | Secure/HttpOnly/SameSite·PUT 쿠키·새로고침 이어하기 | 세 브라우저 통과 |
| 공유 개발 API GET | progress·zones·timeline 배포 응답 |2026-11-20 progress·zones·timeline 조회, 쿠키 없는 진행0. current는404 GAME_NOT_FOUND·Set-Cookie 없음. 배포 월드컵 경로는 고정 OpenAPI와 동일 |
| 실제 개발 서버 POST/PUT | 실제 DB 저장 |미실행: 격리 BE/DB 미제공, 공유 DB에 가상 표를 기록하지 않음 |
| 실기기 iOS/Android·VoiceOver·IME/주소창/회전 | 물리 기기 조합 |장치 없음, 자동화의 WebKit/Pixel 모사는 실기기 검증이 아님 |

쿠키 검증은 `e2e/helpers/worldcup-server.ts`의 루프백 전용 HTTPS 서버에서 실제 Set-Cookie·HTTP 요청으로 수행한다. 자체 서명 인증서를 만들고 테스트 context에서 인증서 오류만 허용한다. 브라우저 쿠키를 수동 주입하지 않으며 공유 API·DB로 연결하지 않는다. 테스트 종료 시 서버와 임시 인증서를 정리한다. 종료 시 서버가 받은 TCP 소켓을 모두 끊는다. 이렇게 해야 Chromium이 미리 열어 두고 요청은 보내지 않은 TLS 소켓 때문에 `server.close()`가 기다리지 않는다([ADR-012](../history/ADR-012-e2e-https-server-socket-teardown.md), [Q&A-014](../learning/frontend/q-and-a/QA-FE-014-https-test-server-close-hang.md)). 같은 spec의 회귀 테스트가 요청 없는 TLS 소켓을 연 채 종료를 확인한다. Spring 서비스·실제 배포 CORS·공인 인증서의 종합 검증은 아니다.

초기 route.fulfill 기반 쿠키 검사는 WebKit에서 Set-Cookie가 전달되지 않아 실패했고, 이를 실제 HTTPS transport 검사로 분리했다. 초기 데스크톱 테스트는 패널 열기를 누락해 실패했으며 실제 메뉴 진입 절차로 고쳤다. 타임아웃을 늘리거나 실패를 무시하지 않았다. 내장 브라우저는 iab 연결 불가로 프로젝트 Playwright와 캡처를 사용했다. 모바일·데스크톱 실제 API 카드 캡처에서 대표 거래·계약일, 기존 자산·버튼·대진 배치를 확인했다.

PR10은 최종 재확인(2026-11-20)에도 OPEN이다. 부모의 ResizeObserver 스크롤 수정은 이 기준 develop에 없고 임의 병합·중복 수정하지 않았다. macOS의 기존 수동 목록 스크롤 회귀는 세 엔진에서 통과했으며 Linux WebKit의 알려진 지연 최초 ResizeObserver 이슈가 해결됐다고 주장하지 않는다. 이 child에서는 Linux를 실행하지 않았다. PR10 병합 후 정상 develop 통합·Linux 전체회귀가 남는다.

`requesting-code-review` 스킬의 읽기 전용 독립 리뷰에서 재시도 current GET 중 자정 변경 누락1건을 확인해 실패 회귀와 수정으로 해소했다. 재리뷰에서 추가 Critical/Important는 없었다. 다음 세트 E2E도 literal 판번호 `[10,1,2,3,4,5,6,7,8,9,10]`으로 강화했다. 타임라인은 칩 전환 시 scroll0, 다른 권역의 지연 조회 중/완료 뒤 scroll200 유지 회귀를 통과했다.

전체 E2E 뒤 지도 테스트의 미지정 타임라인 GET을 명시적으로 격리했다. 변경한 지도 API E2E15건은 세 엔진에서 재검사해 모두 통과했으며 전체 결과와 구분한다. 최초 전체 실행의 proxy ECONNREFUSED는 이 미지정 읽기 요청이 원인이었고 제품 성공을 만든 것은 아니다. 타임아웃·재시도·플랫폼 제외 정책은 변경하지 않았다.

최종 `pnpm check`, `pnpm test:e2e --workers=2`와 `git diff --check`를 사용한다. 제외48건은 기존34건, 실제 타임라인2종의 모바일4건, 리뷰 후속 desktop 전용5종의 모바일10건이다. 물리 기기·실제 NAVER SDK와 새 월드컵 쓰기의 결합, 실제 배포 CORS·DB 저장·Linux는 미검증이다.

## 변경 이력

| 버전 | 날짜 | 변경 |
|---|---|---|
|0.1|2026-10-15|검토용 source·모달·My Picks·타임라인 구현 |
|0.2|2026-10-27|유효한 focus 보존 |
|1.0|2026-11-20|실제 게임·권역 대안·진행·타임라인·쿠키·경합·날짜 계약과 현재 검증으로 갱신 |
| 1.1 | 2026-11-20 | PR #11 최신 지도 탐색 경합·가변 모달 높이 회귀 보완 |
| 1.2 | 2026-11-20 | 실제 개발 Origin CORS 확인·5.x 카드 급지 검증 보완 |
| 1.3 | 2026-11-20 | E2E 생성 HTML의 개발 서버 새로고침 간섭 차단 |
| 1.5 | 2026-12-24 | 30판·60판 결과 API와 카드의 초기 급지·권역·지역 값 추가 |
| 1.6 | 2026-12-24 | 예시 경로도 같은 진행 hook을 쓰도록 메모리 `WorldcupApi`로 교체, 10판마다 멈추는 단계 추가 |
| 1.7 | 2026-12-25 | 1101px 이상 새 창(`window/`)과 기존 화면(`compact-play`) 분리, 폭 기준 `use-media`, 새 창에 `stops: true` 연결, 설명 키 `v1`·`v2` 분리와 보인 때 기록, 바뀐 대진 안내 `notice` 추가 |
| 1.8 | 2026-12-25 | 30판·60판 결과(`results/`)와 이미지 저장·링크 복사, 시작 링크, 예시 경로와 나눈 본 기록, 결과 예시 시나리오 추가 |
| 1.9 | 2026-12-26 | 60판을 마친 날의 `roundsUntilNextMilestone`을 백엔드 계약대로 `null`로 검증 |
| 1.10 | 2026-12-26 | 내 선택 지도와 비교 기록 읽기, 예시 시나리오 `map`·`map-full` 추가 |
| 1.11 | 2026-12-26 | 내 선택 지도의 권역 경계 파일(`selection-map/`)과 만드는 명령 추가 |
| 1.12 | 2026-12-26 | 내 기록(`my-record/`)과 요약·마지막 60판 결과 읽기, 함께 쓰는 `WindowDialog`, 예시 시나리오 `me` 추가 |
| 1.13 | 2026-12-26 | 내 선택 지도 화면의 구조, 작은 권역 누르기, 경계 파일 재시도 추가 |
| 1.14 | 2026-12-27 | 저장이 끝난 뒤 내 선택 지도가 보던 권역과 쪽을 둔 채 다시 읽도록 `revision` 추가 |
| 1.15 | 2026-12-27 | 내 기록을 실제 지도에 공개하고 내 선택 지도 창을 연결, 실제 경로의 창 아래 문구 제거 |
| 1.16 | 2026-12-27 | 휴대폰의 탭 화면(`mobile/`), 진행 막대(`track.tsx`), [공유하기](`share-button.tsx`) 추가, 화면을 고르는 `useWorldcupSurface`, 월드컵의 뒤로 가기 칸 제거 |
| 1.17 | 2026-12-27 | 모바일 예시 화면의 안내 문구(`screenNote`) 추가, 창과 모바일이 함께 쓰는 파일(`play-view.tsx` 등)을 파일 목록에 반영 |
| 1.18 | 2026-12-28 | 모바일 내 기록 탭(`record-screens.tsx`)과 `SelectionMap`의 `layout`·`onBack`, 스크롤 자리 지키기, 60판 결과의 지도 버튼 추가 |
| 1.19 | 2026-12-28 | 셸의 PC 경계가 1280px로 바뀌어 새 창의 폭 기준(1101px)이 셸과 따로임을 명시 |
| 1.20 | 2026-12-28 | 태블릿 창(`--wcw-*`, `ProgressTop`, `tall`, `ShareLinks`)과 `track.css` 추가, 예전 화면(`compact-play.tsx`, `stops`, `feedback`, `DailyProgress`, 설명 `v1`)과 창의 1101px 기준 삭제 |
| 1.21 | 2026-12-29 | 세로 태블릿의 내 선택 지도 높이를 `:has()` 대신 `data-tall-map`으로 정함(WebKit에서 회전 뒤 높이가 남는 문제) |
| 1.22 | 2026-12-29 | 60판 결과의 `types[]` 판 수 읽기, 공유 창이 없을 때의 시트와 메뉴(`use-share-actions.ts`) |

## PR 제출

2026-11-20 후속 요청으로 기능 브랜치를 커밋·push하고 develop 대상 [PR #11](https://github.com/sugkamoney/geupjido-frontend/pull/11)을 생성했다. 이후 사용자 리뷰의 두 재현을 같은 PR의 후속 수정으로 반영한다. 최신 origin/develop은 시작 기준과 같고 PR10은 OPEN이어서 부모의 스크롤 수정 커밋은 포함하지 않는다. 게시 전 pnpm check와 diff를 재확인한다.

## PR #11 리뷰 회귀 보완

당시의 기록이다. 여기서 말하는 My Picks와 600px 창은 2026-12-28에 지웠다.

2026-11-20 사용자 리뷰의 두 재현을 실패 테스트로 확인했다. 전체 타임라인에서 A 상세를 기다리다 검색으로 B를 고르면 A가 늦게 덮었고,1280×780·긴 단지명에서 My Picks의 y는−26.5px(높이800에서는−16.5px)였다.

타임라인 조회 scope와 지도 탐색의 수명을 분리했다. LiveTimeline은 버튼 요청의 자식signal을 전달하고 ExplorationPage의 useZoneNavigation이 source.loadZone용 controller를 소유한다. 새 라벨/검색/목록 선택, 랭킹 권역 선택, 상세 닫기, 지도 명령은 동기적으로 이전 이동을 취소한다. MapSurface의 onNavigationStart를 실제 포인터 시작·휠·유효한 더블클릭·이동/줌 키 입력에서 호출한다. 카메라 revision 변화 자체는 취소 기준이 아니다. 이전 선택의 이동 애니메이션 프레임이나 화면 크기 조정이 더 최신 타임라인 클릭을 취소해서는 안 되기 때문이다. 취소를 무시한 source도 resolve 뒤 controller·자식signal을 검사하므로 최신 선택을 덮지 않는다. 자식 취소·unmount·source 교체도 정리하며, 이전 finally가 새 요청 ref를 지우지 않게 동일 controller인지 확인한다.

My Picks의 절대 배치는 유지하되 실측 높이를 부모의 레이아웃 높이에 포함했다. 고정 높이 임계값을 늘리는 방식은 진행/이름/피드백/글자 크기가 바뀔 때 같은 문제가 생겨 사용하지 않았다. 기존 데스크톱 중앙 정렬 검사는 창 단독이 아닌 전체 묶음 중심을 확인한다. 모바일 전체화면·상단 내부 판·닫기·넘김 배치는 유지한다.

검증: 지연 타임라인 E2E, 취소를 무시하는 source의 같은 권역 재검색·목록 선택·상세 닫기·키보드 pan·휠 zoom·이전 애니메이션 프레임 통합 테스트,779/780/800/1080 높이의 긴 이름·진행 현황·My Picks 위치와 스크롤/닫기 회귀를 추가했다. `pnpm check`는262개(30파일)와 빌드를 통과했다. 독립 리뷰에서 카메라 revision 구독이 이전 애니메이션의 남은 프레임으로 새 요청을 취소하는 경계를 추가로 확인했고, 실패 회귀 뒤 실제 입력 기반 취소로 수정했다. 최종 좁은 재리뷰에서는 추가 Important 이상이 없었다. 전체 E2E 결과는 아래 최종 실행 기록을 따른다.


최종 실행 기록(리뷰 후속): Node24.15.0·pnpm11.13.0에서 `pnpm check`262개 통과, `pnpm test:e2e --workers=2`156개 통과·48개 플랫폼 조건 제외·실패0. macOS desktop Chromium·mobile Chromium/WebKit과 NAVER 오류 구성을 실행했다. 새 제외10건은 desktop 전용 지연 타임라인1건과 높이4종의 모바일 project 조건이다. 기존 모바일 whole-screen·짧은 화면·focus·넘김 회귀도 통과했다. 공유 API 쓰기·실기기·Linux는 이번 후속에서도 미실행이다.


## 로컬 대진 로드 오류 확인

2026-11-20 실제 실행에서 `http://127.0.0.1:5173`의 Origin은 개발 API에서403 `Invalid CORS request`, `http://localhost:5173`은 허용됨을 확인했다. 같은 포트라도 두 host는 다른 Origin이다. `changeOrigin: true`는 upstream Host를 바꾸며 브라우저 Origin을 허용된 값으로 바꾸는 설정이 아니다. 기존 허용 localhost 주소를 사용하고 서버 CORS를 임의 완화하거나 프록시에서 Origin을 숨기지 않는다. `.env.example`의 NAVER 서비스 URL도 localhost를 기준으로 한다. 최초 실행 안내에서 IP 주소를 연 것은 잘못이었으며 localhost로 다시 열었다.

확인은 개발 API OPTIONS와 프록시 경유 GET으로 수행했다. POST 사전 요청은 IP Origin403·localhost Origin200, current GET은 IP Origin403·localhost Origin404 GAME_NOT_FOUND였다. 후자의404는 익명 쿠키 없는 조회에서 정상이며 신규 시작으로 진행하는 조건이다. 이 진단에서 공유 개발 API의 게임·투표 쓰기는 하지 않았다.

추가로 공개 zones 응답의 급지 최대5.8을 읽어, 카드 검증의 `<=5`가 유효한5.x 대진을 거부함을 발견했다. BE `V3__expand_zone_tier_range.sql`은1.0~5.9를 허용한다. 검증을 이 범위에 맞추고5.8·5.9 수용,5.91·6·비유한 숫자 거부 회귀를 추가했다. 지도 카드의 정수 등급은 여전히 floor(tier)1~5를 사용한다. 새 게임을 쓰지 않고 합성 계약 응답으로 실제 화면의 대진 로드·투표 후5.x 급지 공개를 검증한다.

급지 검증 후속 검사: `pnpm check`263개와 빌드 통과. 새5.x 대진 E2E는 desktop Chromium·mobile Chromium/WebKit3건 통과(합성 API). 직전 전체 E2E156개 통과·48개 조건 제외와 구분한다. 개발 API 진단은 OPTIONS·GET만 수행했다.


## 개발 화면 새로고침 간섭

2026-11-20 사용자 확인 중 개발 서버 로그에 E2E 산출물 HTML 변경의 `page reload`가 반복된 것을 확인했다. `server.watch.ignored`에서 dist-e2e·test-results·playwright-report를 제외한다. 소스 변경에 대한 정상 갱신은 유지한다. 실제 설정을 사용한 임시 루트 Vite 서버의 생성 HTML 변경은 수정 전 새로고침3건→수정 후0건, 앱 HTML 변경의 전후 양성 대조는 모두 감지했다. 실행 화면을 켠 채 테스트 빌드를 수행한 개발 환경 간섭이며, 제품 실행 중 주기적인 문서 새로고침으로 단정하지 않는다.

직접 확인할 화면은 소스 수정·E2E 빌드로 바뀌지 않는 별도 production build의 preview로 제공할 수 있다. 현재 사용 origin은 localhost:5173을 유지하며 NAVER 공개 Client ID와 개발 API 프록시를 실행 환경에서 전달한다. 실제 서버 저장·투표는 이 진단에 포함하지 않는다. 검증 범위와 HMR·API 재조회의 차이는 [Q&A-011](../learning/frontend/q-and-a/QA-FE-011-dev-reload-during-e2e.md)을 따른다.

현재 직접 확인용 화면은 저장소 밖의 독립된 임시 production build를 `http://localhost:5173`에서 preview로 제공한다. HTML에 `@vite/client`가 없고 NAVER 공개 Client ID가 빌드에 포함됐음을 값 노출 없이 확인했다. 실제 API proxy의 Origin 포함 current GET은 정상404 GAME_NOT_FOUND였다. 이 preview는 후속 소스 수정·테스트 빌드가 바꾸지 않으며, 변경을 보여주려면 다시 빌드해 교체해야 한다.

감시 수정 후 `pnpm check`263개와 운영 build가 통과했다. 개발 서버 감시 동작의 수정이므로 UI 전체 E2E는 반복하지 않았고, 실제 설정을 읽은 격리 Vite 서버에서 생성 HTML 무시·앱 HTML 정상 갱신을 직접 검증했다.
