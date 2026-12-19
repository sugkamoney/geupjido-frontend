# 화면 매끄러움 측정(smoothness probe)

> 상태: 현재 · 최종 수정: 2026-12-20

기능 E2E는 "동작하는가"만 본다. 이 측정은 새로고침·화면 전환 때 **깜빡임·덜컥거림·불필요한 다시 그리기**가 있는지 본다.
통과/실패를 가리는 테스트가 아니라 수치를 내는 측정이다.

## 실행

```sh
pnpm qa:smoothness                       # 데스크톱·Android(CPU 4배 느림)·iPhone WebKit
PROBE_LATENCY=600 pnpm qa:smoothness --grep frames   # 화면 연속 캡처(눈 확인용)
```

- 설정: `playwright.smoothness.config.ts`(fixture 지도 빌드, 포트 4273). 기본 E2E(`playwright.config.ts`)는 `e2e/smoothness/`를 건너뛴다.
- API는 모두 route로 막고 `PROBE_LATENCY`(기본 250ms) 뒤에 답한다. 실제 NAVER 지도와 백엔드는 쓰지 않는다.
- 결과: `test-results/smoothness/<project>.json`, 연속 캡처는 `test-results/smoothness/frames/`, 영상은 `test-results/smoothness-artifacts/`.

## 재는 것(`e2e/smoothness/probe.ts`)

앱 스크립트보다 먼저 주입해 매 프레임 기록한다.

| 지표 | 뜻 | 기준 |
|---|---|---|
| `flashes` | 잠깐(400ms 미만) 보였다 사라진 UI(로딩 문구 등) | 새로고침·재조회에서는 없어야 한다 |
| `blinks` | 사라졌다 600ms 안에 다시 나타난 UI | 없어야 한다 |
| `cls` | 레이아웃 밀림 합(Layout Instability API, Chromium만) | 0.1 미만, 목표 0 |
| `jankFrames`·`worstFrame` | 50ms 넘는 프레임 수·가장 긴 프레임 | 전환 중 0 |
| `commits`·`domChurn` | React 커밋 수(DevTools 훅)·DOM 노드 추가/삭제 수 | 정착 뒤 idle 구간 0 |

시나리오: `/`·`/map-exploration`·`/map-exploration/fixtures`·`/worldcup` 첫 방문 1회+새로고침 2회(각각 정착 뒤 2.5초 idle 측정),
지도 이동·확대·축소, 권역 라벨, 검색, 리포트→랭킹→지도, 지도 상태 카드, 월드컵 열기·고르기·닫기, 창 focus 재조회.

## 깜빡임을 막는 규칙

측정에서 찾은 세 가지를 고치며 정한 규칙이다. 배경은 [ADR-015](../history/ADR-015-no-blink-loading.md).

- **같은 범위의 재조회는 이전 데이터를 유지한다.** 로딩 문구로 되돌리지 않는다. 범위(권역·주차 등)가 바뀔 때만 비운다.
  월드컵 읽기 모델 `useRead(load, scope, refresh)`는 `refresh` 토큰(판 수 revision, 1분 시계, 창 focus)이 바뀌어도
  `scope`가 같으면 데이터를 유지하고, 재조회가 실패해도 마지막 성공 데이터를 둔다. react-query는 `keepPreviousData`를 쓴다.
- **한 화면을 여러 요청이 채우면 한 번에 그린다.** 주간 리포트 패널은 첫 열기에서 목록과 최신 상세가 모두 올 때까지
  "리포트를 불러오는 중이에요." 한 줄만 보이고, 머리말·주차 탐색·본문·비교 버튼을 같은 프레임에 그린다. 주차 이동은 머리말을 유지한다.
- **짧은 로딩은 로딩 문구를 보이지 않는다.** `useDelayedFlag`(`src/components/ui/use-delayed-flag.ts`, 400ms)로
  로딩이 400ms를 넘길 때만 문구를 띄운다. 지도 상태 카드("불러오는 중"·"갱신 중"), 랭킹("랭킹을 불러오는 중이에요."와
  탭 숫자 자리 "–"), 지도 데이터 상태("지도 데이터를 불러오고 있어요.")에 쓴다. 기다리는 동안 이전 라벨·값은 그대로 둔다.
- **새로고침은 마지막 성공 결과로 먼저 그린다.** 서비스 지역 목록은 `localStorage`(`geupjido.map.cities.v1`,
  `src/features/map-exploration/api/city-cache.ts`)에 두고 `initialData`로 바로 지도를 띄운 뒤 백그라운드에서 다시 받는다.
  저장본은 읽을 때 `parseCities`로 다시 검증하고, 깨졌거나 빈 목록이면 버린다. 저장소가 막혀 있으면 첫 방문처럼 동작한다.

## 2026-12-20 측정 결과(수정 후)

| 항목 | 수정 전 | 수정 후 |
|---|---|---|
| `/` 새로고침 | "서비스 지역을 불러오고 있어요" 카드 260~360ms 뒤 지도로 교체(전 기기) | 첫 프레임부터 지도(첫 방문만 카드) |
| 리포트 열기 | 2단계 로딩, 비교 버튼 노출 후 밀림, CLS 0.112 | 한 번에 표시, CLS 0 |
| 월드컵 닫기·1분마다·창 focus | 타임라인이 "불러오고 있어요"로 돌아감 | 기존 목록 유지 |
| 지도 상태 카드 첫 로딩(데스크톱) | "불러오는 중" 약 260ms | 문구 없이 값이 채워짐 |
| 랭킹 열기 | "랭킹을 불러오는 중이에요."와 탭 숫자 "–" 약 250ms | 문구 없이 숫자가 채워짐 |
| 검색 입력 중 | 지도 데이터 상태 문구가 켜졌다 꺼짐 | 없음 |

남은 항목: 첫 방문의 서비스 지역 카드(저장본이 없을 때), 월드컵 대화상자 첫 열기의 "오늘 진행을 불러오고 있어요"·"대진을 불러오고 있어요"
(약 250ms). 측정에서 랭킹 탭이 `flashes`로 잡히는 것은 탭 이름 옆에 숫자가 채워져 텍스트 키가 바뀐 것이고 깜빡임은 아니다.
모바일 월드컵·권역 라벨 전환과 iPhone WebKit 휠 확대는 측정 경로가 아직 없다.
