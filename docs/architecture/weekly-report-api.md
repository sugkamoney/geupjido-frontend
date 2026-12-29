# 공개 주간 리포트 조회와 패널 통합

`src/features/weekly-report/`의 공개 주간 리포트 읽기 계층은 데스크톱과 모바일 웹에서 공통 사용한다. 독립 패널의 사용자 동작은 [제품 문서](../product/weekly-report-panel.md)에 기록한다.

- `contracts.ts`는 고정 OpenAPI 생성 타입의 필수 필드를 보강하고 상세의 `changedGradeZoneCount`, `previousReportId`, `nextReportId`에 명시적 `null`을 허용한다. `fixtures.ts`도 같은 타입을 사용한다.
- `validation.ts`는 응답 필드와 중첩 배열, 시각, 비교 유무, 상세 응답의 ID 일치를 검증한다. 응답 계약 위반은 필드 경로를 담은 `WeeklyReportContractError`로 반환한다. 서버 목록 순서와 이전·다음 ID는 그대로 전달한다.
- `client.ts`는 동일 출처 `GET /api/v1/reports` 및 `GET /api/v1/reports/{reportId}`에 `AbortSignal`과 `cache: 'no-store'`를 전달한다. ID는 양의 안전 정수다. HTTP 오류는 상태와 응답 코드를 담은 `WeeklyReportApiError`로 전달한다. `isWeeklyReportNotFound`는 HTTP 404와 `REPORT_NOT_FOUND`가 함께 있을 때 참이다.
- `query.ts`의 `weeklyReportListOptions`·`useWeeklyReportList`와 `weeklyReportDetailOptions`·`useWeeklyReportDetail`은 목록과 ID별 상세를 별도 키로 보관한다. 유효한 ID가 선택되면 상세 구독을 활성화한다. 마지막 관찰자가 상세에서 이탈하면 TanStack Query가 진행 중 요청을 취소한다. 네트워크·5xx 실패에는 300ms 뒤 한 번 재시도한다. 상세의 `nextReportId`는 다음 발행 후 바뀔 수 있으므로 일반 쿼리 재검증을 유지한다.

## 발행 상태와 시각

| 목록 상태 | 의미 |
| --- | --- |
| `COLLECTING` | 조건을 충족한 첫 발행본을 준비할 때까지 수집 중 |
| `PREPARING` | 현재 마감본 공개 준비 중 또는 21시 공개 대기 |
| `DELAYED` | 예정 시각이 지났으며 현재 마감본 공개 대기 중. 서버는 예정 시각이 지나면 바로 이 값을 준다 |
| `PUBLISHED` | 현재 마감본 공개 완료 |

`PREPARING`과 `DELAYED`에서도 이전 발행본이 남아 있으면 조회할 수 있다. 전체 공개본이 없을 때 목록의 `collectingZones`는 마지막 3시간 집계에서 수집 중인 권역을 최대 5개 반환한다. 발행본이 생기면 목록의 배열은 비고 상세에는 해당 주의 스냅샷이 들어온다. `expectedReleaseAt`은 준비·지연 중인 기간의 공개 예정 시각 또는 다음 공개 예정 시각이다.

발행본이 없을 때 패널은 `mapStatusQueryOptions()`를 함께 구독해 `participantCount`, `validVoteCount`, `voteBasedZoneCount`를 "지금까지"에 쓴다. 상태 카드와 쿼리 키가 같아 값을 나눠 쓰며, 발행본이 있으면 구독하지 않는다. 예정 시각과 남은 날은 `release-date.ts`가 계산한다. `Intl`의 한국어 오전/오후 표기는 실행 환경에 따라 `PM`으로 나올 수 있어 직접 만든다. 남은 날의 기준 시각은 목록을 받은 시각(`dataUpdatedAt`)이다.

화면의 지연 여부는 [`use-release-delay.ts`](../../src/features/weekly-report/use-release-delay.ts)가 정한다. `DELAYED`이면서 `expectedReleaseAt`에서 30분을 넘었을 때만 지연이고, 그 전의 `DELAYED`는 `PREPARING`과 같게 그린다. 30분이 되는 시각에 타이머가 목록을 한 번 다시 읽고 응답 뒤에 화면을 바꾼다. 그래서 예정 시각 전에 받은 `PREPARING` 목록도 갱신되고, 그사이 발행됐다면 지연 안내가 잠깐 보이지 않는다. 판단에는 기기 시각을 쓴다.

한국 시간 일요일 18시의 `periodEnd`는 표 집계 마감이며, 마감 정각부터의 표는 다음 기간에 포함된다. `cutoffCompletedAt`은 마감 계산 완료 시각이다. `publishedAt`은 21시 이후 실제 공개 시각이며 지연 시 21시보다 늦다. 시간과 상태는 서버 값으로 읽는다.

권역 급지와 그 변화는 앱 공통 규칙대로 소수 둘째 자리부터 버린 한 자리로 보인다(`components/ui/tier.ts`, 디자인 답 1-2). 구별 평균 급지와 그 변화는 `toFixed(2)`로 끝자리 0까지 늘 두 자리로 적는다(1-2 예외, 디자이너 답 2026-12-28로 확정). 경계까지 거리는 `Intl.NumberFormat`으로 한두 자리를 적는다(`0.3`, `0.25`). 칩 색은 버린 표시값의 정수부다.

첫 발행본은 직전 비교가 없으므로 `changedGradeZoneCount`와 `previousReportId`가 `null`이고 상승·하락·구별 비교 목록이 빈 배열이다. 비교 가능한 주에 바뀐 급지 구간이 없으면 변경 수는 0이다. 구간 내 소수값이 달라졌다면 변경 수가 0이어도 상승·하락 행이 있을 수 있다.

## 근거와 검증

- [지도 상태·리포트 준비 문서](map-status-weekly-report-prep.md), [고정 OpenAPI](api/openapi-2026-11-20.json), [백엔드 계약](https://github.com/sugkamoney/geupjido-backend/blob/2cf4066edc6dda5a6398350d0a5589742bad4e55/docs/architecture/report-tab-api.md)
- 2026-11-27 개발 환경에서 `GET /v3/api-docs`의 리포트 경로 2개와 `WeeklyReport*` 스키마 7개가 고정본과 일치했다. 두 명세는 200 응답을 기술하며 상세의 명시적 null과 404는 백엔드 DTO·계약서로 확인했다.
- 개발 `GET /api/v1/reports`는 200과 `Cache-Control: no-store`, `COLLECTING`, 발행본 0건, 수집 권역 5건을 반환했다. 미발행 ID `9007199254740991`는 404와 `REPORT_NOT_FOUND`를 반환했다. 이 오류 응답에는 `Cache-Control`이 없었다.
- 개발 환경에 공개본이 없어 상세 200은 기존 발행 픽스처를 모의 HTTP 응답으로 연결해 검증했다. `pnpm test src/features/weekly-report/api.test.ts`는 목록 4개 상태, 상세 탐색·캐시 격리·취소, 오류와 응답 검증을 검사한다. 개발 검증은 GET만 사용했다.


## 앱 셸 통합 인터페이스

`src/features/weekly-report/panel.tsx`에서 `WeeklyReportPanel`을 가져와 기존 `QueryClientProvider` 아래에 렌더링한다. 패널은 호스트 너비를 채우며 데스크톱 고정 헤더와 본문 스크롤을 사용하려면 호스트가 높이를 정한다. 패널 CSS는 기능에서 직접 불러온다. 페이지 라우트와 표시 여부는 호스트가 관리한다.

- `onSelectZone(zoneId: string)`은 권역 상세를 여는 데 사용한다. 권역 ID는 발행 당시 값이므로 현재 지도에서 누락된 권역의 404는 호스트에서 처리한다.
- `onSelectCity(cityId: string)`은 기존 구 경계로 지도를 확대하는 데 사용한다.
- `onCompare(origin: HTMLElement)`는 기존 월드컵 시작 흐름에 연결한다. `origin`은 클릭한 비교 버튼이며 모달 닫힘 후 포커스 복귀에 사용한다. WebKit은 버튼 클릭 시 포커스를 보장하지 않으므로 `document.activeElement` 대신 이 값을 쓴다.
- 콜백은 선택 사항이다. 생략하면 해당 행은 읽기 전용이며 비교 버튼은 콜백을 제공한 경우에 표시한다.

### 실제 지도 연결

`ExplorationPage`는 `live`일 때 AppShell의 `report` 슬롯에 패널을 공급한다(픽스처 경로 `/map-exploration/fixtures`는 제외). 셸 쪽 세션·포커스·배치는 [앱 셸 구조](app-shell.md#리포트-슬롯-연동)를 따른다.

- `onSelectZone`은 랭킹과 같은 `useZoneNavigation().navigate(id, signal, ...)`를 사용한다. 성공하면 권역 라벨 선택과 같은 상태 갱신 후 미리 받은 상세를 `rankingDetail`로 넘기고 `onZoneSelected()`를 호출한다. 패널 세션의 `signal`이 취소되면 늦은 응답을 버린다.
- 상세 조회가 실패하면(현재 지도에서 사라진 권역의 404 포함) 해당 ID로 권역 상세를 열어 기존 실패 안내와 다시 불러오기를 재사용한다. 이때 상세 조회가 한 번 더 발생한다. 지도 중심 좌표를 알 수 없으므로 카메라는 이동하지 않는다.
- `onSelectCity`는 현재 지도 데이터의 `districts`에서 같은 ID의 구 라벨을 찾아 기존 구 선택(`fit`)을 실행한다. 백엔드 계약상 리포트의 `cityId`는 `GET /api/v1/map/cities`의 `id`와 같다. 없으면 아무 동작도 하지 않는다.
- `onCompare(origin)`은 권역 범위 없이 `openWorldcup(origin)`을 호출한다.

목록의 최신 항목을 기본 선택한다. 사용자가 고른 주는 패널 인스턴스가 관리하며, 이전·다음 이동에 상세의 링크 ID를 사용한다. 새 주의 상세가 로딩 중일 때는 해당 주의 기존 목록 날짜만 표시할 수 있다. 캐시를 재검증하다 실패하면 이미 가져온 데이터를 유지하며, 사용자 재시도는 실패한 쿼리만 다시 가져온다.

## 패널 검증

- `panel.test.tsx`는 기존 조회 훅과 응답 검증을 그대로 거쳐 첫 발행 전 세 상태와 지도 상태 조회 실패, 준비·지연 중 이전 발행본 열람, 서버 링크 탐색, 비교 불가와 0곳, 목록·상세 실패 복구, 호스트 콜백, 30분 지연 경계와 열린 패널의 전환을 검증한다.
- 2026-12-01 임시 Playwright 하네스에서 데스크톱 Chromium(1280×720), 좁은 Chromium(320×640), 모바일 WebKit(iPhone 13 에뮬레이션)의 가로 넘침, SVG 아이콘 8개의 크기, Enter·Space 주차 전환과 포커스 유지, 비교 버튼을 확인했다. Chromium은 Tab, WebKit 에뮬레이션은 Option+Tab으로 버튼에 포커스할 수 있었다. 모바일 제품 진입점은 후속 통합 범위다.
- 같은 날 데스크톱에서 개발 서버 목록을 GET으로 연결했다. 응답은 HTTP 200, `COLLECTING`, 발행본 0건, 수집 권역 5곳이었으며 패널에서도 5곳을 확인했다. 발행 상세는 픽스처로 검증했다.
- 2026-12-02 셸 통합: `src/features/map-exploration/report-navigation.test.tsx`가 권역 이동·실패 폴백·패널 닫힘 시 취소·구 확대·비교 시작·픽스처 경로 제외를 검증한다. 브라우저 회귀는 `e2e/report-shell.spec.ts`가 담당한다.
