# 프론트엔드 기반 구축 현황과 다음 단계

> **낡음(2026-12-19)**: 2026-11-20 이후 현황이 반영되지 않았다. 현재 현황은 [2026-12-19 점검](2026-12-19-implementation-review.md)을 따른다.
>
> 상태: 초기화·디자인 시스템·AppShell·지도·검색·월드컵 develop 통합 완료, 실제 NAVER 지도 연결 구현·자동 검증 완료 · 기준 날짜: 2026-11-20

## 현재 지도 연동 상태 (2026-11-20)

기본 `/`·`/map-exploration`은 실제 지도·서버 검색·권역 상세·단지 목록을 사용한다.
예시는 `/map-exploration/fixtures`에서 분리한다. 배포 면적·상세 좌표를 반영하고
선택 권역 보존과 이름 직접 일치 강조를 보완했다. 상태 카드·랭킹·리포트는 후속이다.
월드컵 API 연동의 현재 상태는 아래 총괄 인수 절을 따른다.
한강 수면 제외와 물리 기기 검증은 남아 있다. [최종 검증](map-integration-finalization.md)을 따른다.

지도 연동 PR #9 병합 후 WebKit CI의 수동 목록 스크롤 실패를 재현했다.
동일 크기의 늦은 ResizeObserver 최초 알림이 사용자 스크롤을 덮는 원인을 보완했다.
작업 브랜치에서 단위 237개와 Linux 전체 E2E 131개가 통과했다.
2026-11-20 11:40 KST GitHub 확인에서 [PR #10](https://github.com/sugkamoney/geupjido-frontend/pull/10)은
CI SUCCESS·OPEN이며, `develop` 병합은 아직 완료되지 않았다.
검증 범위와 원격 CI 상태는 [후속 조사](webkit-list-scroll-ci.md)를 따른다.

## 월드컵 child 총괄 인수 (2026-11-20 11:40 KST)

[PR #11](https://github.com/sugkamoney/geupjido-frontend/pull/11)은 11:38:45 KST에
`d32a9f74948063996c090af97ee243de9631e381`로 병합됐다.
최종 child HEAD는 `36f498b7ded588004d6c972bbebca0a8982b410b`이며
[Frontend CI](https://github.com/sugkamoney/geupjido-frontend/actions/runs/44661313700)는 SUCCESS다.
총괄에서 보고 전문과 GitHub 상태를 대조해 **구현·자동 검증 완료**로 인수했다.
이 절의 제품 현황은 병합된 월드컵 기준이다. PR #10 충돌 해결 과정에서
`origin/develop@d32a9f7`을 스크롤 수정 브랜치에 통합했다. PR #10 자체의 develop 병합은 별도다.

- 일반·권역 고정 10판, 시작/이어하기·선택/넘김·비율·다음 게임·하루 한도·권역 대안,
  오늘 일반 진행 현황과 서버 공개 타임라인을 실제 지도 AppShell에 연결했다.
- (2026-12-28에 My Picks와 600px 창은 지웠다. 지금 화면은 [월드컵 SDD](../product/specs/worldcup/README.md)를 본다.)
- My Picks는 현재 페이지에서 확인한 선택만 담고, 오늘 진행 수는 일반 선택+넘김이며
  권역 비교는 제외한다. 전체 과거 개인 선택 이력·개인 리포트는 제공하지 않는다.
- 동기 제출 잠금·취소·scope 전환·409 재동기화·응답 유실 뒤 GET 저장 확인·한국 날짜 경계를 처리했다.
  타임라인 이동 경합, My Picks 상단 잘림, 유효한 5.x 급지 거부와 E2E 산출물의 개발 서버 재로딩도 보완했다.

검증 수치는 child 보고 기준이며 이 총괄 인수에서 재실행한 결과가 아니다.

| 검증 | 인수한 결과·범위 |
| --- | --- |
| 최종 `pnpm check` | 30파일·263개 단위 테스트, 토큰·타입·lint·format·빌드 통과 |
| 지도·모달 리뷰 수정 뒤 전체 E2E | macOS desktop Chromium·mobile Chromium/WebKit·NAVER 오류 구성 156개 통과·48개 조건 제외·실패 0 |
| 이후 5.x 급지 보완 | 관련 3개 브라우저 E2E 통과. 전체 통과 수에 합산하지 않음 |
| 이후 dev watcher 보완 | 격리 Vite에서 산출물 HTML의 재로딩 3건→0건, 앱 HTML의 정상 변경 감지 유지. 해당 동작과 check 검증, 전체 E2E는 다시 실행하지 않음 |
| 쿠키·저장 후 재조회·새로고침 이어하기 | 격리 HTTPS·모의 BE에서 HTTP 검증. 실서버 DB 저장 검증과 구분 |
| 개발 API | GET/OPTIONS로 계약·조회·CORS 확인. 실서버 시작→선택/넘김→저장→재접속 전체 흐름은 미검증 |

남는 검증은 실서버 전체 투표 흐름·실제 배포 CORS/쿠키·물리 iOS/Android·VoiceOver/IME와
월드컵 child의 Linux 검사다. 자동 검사 통과를 실서버 투표 저장 성공으로 표현하지 않는다.
BE 수정·공유 DB 가상 투표는 수행하지 않았다.
PR #10 충돌 해결 과정에서 스크롤 수정과 월드컵을 통합해 check 264개와 macOS 전체 E2E
159개 통과·48개 조건 제외를 확인했다. 첫 실행의 쿠키 테스트 정리 timeout 관찰과
재검사·원격 CI의 구분은 [스크롤 후속 조사](webkit-list-scroll-ci.md)를 따른다.

사용자 확인용 `http://localhost:5173/`와 월드컵 child 작업공간은 별도 요청 없이 종료·제거하지 않는다.
이 서버는 독립 production build의 고정 프리뷰이며 이후 소스 변경이 자동 반영되지 않는다.
현재 개발 API는 `http://127.0.0.1:5173` Origin을 차단하므로 `localhost`로 접근한다.
한강 BE geometry·물리 기기 검증·상태 카드·민심 전환·랭킹·공개 주간 리포트는 후속이다.
이 중 데스크톱 민심 전환은 이후 [급지 기준 스위치](map-basis-switch.md)로 구현했다(2026-12-04).

아래는 당시 구현과 검증 기록이며 현재 API 미연결 요약으로 사용하지 않는다.

## 현재 구현

디자인 시스템 PR #2는 `2c3a1f4`, AppShell PR #3은 `d3971c5`로 develop에 병합됐다. PR #3의 터치 합성 click 누락은 pointerup 처리와 Linux 재현으로 보완했고 지도 구현에서도 유지한다. 이전 app-shell workspace와 서버는 정리됐다.

`feature/map-exploration`은 develop `d3971c5`에서 시작했다(인수인계 기록 `36adf0c`). `/`와 `/map-exploration`은 명시적인 검토용 지도·데이터로 구/권역 라벨·핀·선택 면·제스처·상세/목록 선택을 제공한다. `/app-shell`, `/design-system` 기존 검토·회귀 경로도 유지한다. 코드 작성·수정은 100% AI로 수행했다. `pnpm check` RTL 48개와 production build, 전체 브라우저 66개가 통과했다(24개 플랫폼 적용 제외). 독립 리뷰의 pointer 종료/focus 복귀 2건은 회귀 실패→성공으로 보완했다. PR #4 전체 코드리뷰의 중요 결함 5건도 재현·수정했다(마커 제거 후 gesture, 짧은 화면 목록, 접힌 선택 행, 최신 source 표시, 긴 이름 충돌). 키보드 접힘 focus와 WebKit 후속 touch click 회귀도 포함한다. 후속 사용자 요청으로 클릭 확대·이동을 300ms에 걸쳐 전환하며, 이동 효과 줄이기·연속 클릭·직접 gesture 중단도 검증했다.

2026-10-14 백엔드 develop 읽기 전용 재확인은 `dfb7cc4`이며 batch 데이터 수집 기반 외 제품 지도·검색·상세 API는 아직 없다. 잠정 UI source와 지도 adapter를 분리했고 당시에는 실제 NAVER 지도를 연결하지 않았으나 현재 브랜치에서 실제 NAVER GL 지도와 검토용 WGS84 좌표를 연결했다(아래 "NAVER 지도 연결"). 제품 API·검증된 geometry·시세·단계·투표 집계는 여전히 연결하지 않았다. 검토 데이터가 실제 가격이나 집계라는 안내는 없다. [지도 구조·검증 결과](map-exploration.md)와 [현재 제품 SDD](../product/specs/map-exploration/README.md)를 따른다.

## 검색 구현

`feature/search`는 지도 브랜치 `63c0c74`에 stack한 기존 Orca workspace에서 구현했다(시작 HEAD는 핸드오프 문서 `f82d708`). 검색은 공백/대소문자 정규화·부분 일치·그룹 제한·정렬·원문 강조와 IME/키보드·touch 선택을 제공한다. 모바일 전체 검색·기존 SearchField/토큰·지도 selection/motion/frame을 재사용한다. viewport와 무관한 교체형 비동기 SearchSource로 화면 밖 대상을 찾는다. source는 직접 작성한 frontend 계약이며 실제 제품 API나 backend 생성 타입이 아니다. 코드는 100% AI 작성·수정이다. SDD는 [검색](../product/specs/search/README.md)을 따른다.

`pnpm check`(67개 테스트·품질 gate·빌드)와 desktop/mobile 브라우저 82개가 통과했다(29개 플랫폼 적용 제외). 지도 PR #4 리뷰 수정 통합 후 검색 후보보다 최신 상세 값을 우선하는 통합 회귀도 검증했다. 사용자 요청의 추가 독립 리뷰에서 확인한 Important 3건(모바일 재진입·이미 열린 상세의 focus 복귀·동일 검색어의 옛 응답 재활성화)을 회귀 실패→성공으로 수정했다. Figma 검색 컴포넌트·데스크톱 결과/빈 결과와 모바일 전체 검색을 시각 대조했다. 결과와 실제 API/SDK·실기기 IME/키보드/VoiceOver 미실행 사유는 [검증 기록](search.md)에 기록한다. 후속 사용자 요청으로 검색 feature push·PR·merge까지 승인됐다. 지도 PR #4는 develop 1cf3013에 병합된 것을 확인했고, 추가 지도 리뷰 수정 203c0b4까지 검색 브랜치에 통합해 검색 PR base를 develop으로 정리했다.

## 월드컵 구현

검색 PR #5는 develop `49f9e5b`에 병합됐고 이 기준과 인수인계 `694d98e`에서 현재 `feature/worldcup`에서 검토 UI를 구현·검증했다. 기존 검색 workspace는 정리됐으며 현재 지정된 workspace만 변경한다. 월드컵 설명·권역/단지 대진·선택/넘김·누적 My Picks·데스크톱 타임라인을 구현한다. 제품 기준은 [월드컵 SDD](../product/specs/worldcup/README.md), source·모달·검증은 [월드컵 구조](worldcup.md)다. 실제 투표/대진/비율 공개/급지 갱신 정책은 미확정이며 API·NAVER 연결은 없다. `VITEST_MAX_WORKERS=2 pnpm check`는 78개 단위 테스트와 품질 gate·운영 빌드를 통과했고, 이어 순차 실행한 브라우저는 108개 통과/33개 플랫폼 제외다. 데스크톱 Chromium·모바일 Chromium/WebKit 검증과 실제 기기/API 한계는 구조 문서에 기록했다. 코드 작업은 100% AI다. 이번 요청은 커밋까지이며 push·PR·merge는 포함하지 않는다.

## NAVER 지도 연결

`feature/integrate-naver-map-sdk`(develop `5830f1e` 기준)에서 실제 NAVER GL 지도 위에 기존 라벨·핀·선택 면 overlay를 연결했다. 좌표는 실제 서울 기준의 검토용 WGS84이며 제품 API·검증된 geometry·실제 시세는 여전히 미연결이다. 빌드 시점 provider(`VITE_MAP_PROVIDER`)로 NAVER와 fixture를 고르고 실사용 경로에는 grid 대체가 없다. `pnpm check`는 단위 176개(19파일)와 build가 통과했고 전체 브라우저 116개 통과·34개 플랫폼 제외다(NAVER 오류 구성 포함). 실제 SDK는 데스크톱 실제 GPU Chrome에서 수동 smoke했으며 드래그 뒤 창 크기 변경·Slow 3G·이동 효과 줄이기·모바일 핀치는 수동 미검증(자동 테스트만)이다. 모바일 실기기와 NAVER 기본 POI·행정동 라벨 숨김은 후속이다. 코드는 100% AI 작성이며 브랜치·PR 상태는 GitHub 기준으로 확인한다. 구조·smoke 표·알려진 한계는 [지도 탐색 구조](map-exploration.md#naver-지도-연결-2026-10-27), 결정은 [ADR-007](../history/ADR-007-naver-gl-map-and-react-overlay.md)을 따른다.

## 후속 연결과 정책

공개 지도/상세 API 및 백엔드 생성 OpenAPI, 실제 geometry CRS와 지점 대조, NAVER 키/GL 스타일 metadata를 확보한 뒤 운영 adapter·source와 실제 SDK smoke를 이어 연결한다. 행정동 라벨·아파트 POI 숨김은 다음 단계이며 실제 fractional zoom은 NAVER GL 연결에서 확인했다(위 NAVER 지도 연결 절). 검색 알고리즘·결과·지도 선택 연결은 [검색 구조](search.md)에서 구현했다. 실제 검색 API와 월드컵 투표/대진/집계 연결은 후속 작업이다. 월드컵 UI는 위 현재 작업에서 진행한다.

모바일 웹은 지원한다. 기존 breakpoint·시트 높이·좁은 desktop 배치는 검토 가정이다. 실제 iOS/Android gesture·키보드/주소창·접근성 및 최소 viewport/OS는 추가 검토한다. 미정 급지/단계/투표 정책을 임의 계산하지 않는다.

후속 사용자 요청으로 브랜치를 push하고 develop 대상 [PR #4](https://github.com/sugkamoney/geupjido-frontend/pull/4)를 생성했다. 이 workspace의 검토 서버(5174)는 종료했으며 후속 작업은 상위 workspace에서 이어간다. PR #4는 2026-10-14 develop 1cf3013에 병합됐다. 검색 PR #5는 develop 49f9e5b에 병합됐다. 당시 지도 CI는 [PR checks](https://github.com/sugkamoney/geupjido-frontend/pull/4/checks), 재개 순서는 [인수인계](map-exploration-handoff.md)를 따른다.

## 9월에 확정한 기반 기준

급지도 프론트엔드는 React·TypeScript 기반 Vite SPA로 시작한다. 초기 품질 보증
범위는 1280×720 CSS px 이상의 데스크톱 Chrome·Edge·Safari 최신 안정 버전이며,
모바일 웹은 차단하지 않되 정식 지원과 QA 범위에서는 제외한다.

- 지도 제공자는 NAVER Maps JavaScript API v3다.
- 운영 웹과 Spring Boot API는 같은 origin에서 제공하고 API는 `/api` 경로를 쓴다.
  로컬 개발에서만 Vite `/api` 프록시를 사용한다.
- 경계는 GeoJSON `FeatureCollection`, 단지는 bounds·zoom 기반의 경량 viewport
  응답으로 제공한다.
- 단지 조회는 임시로 zoom 12~13에서 cluster, 14~21에서 개별 단지를 표시하며 zoom
  0~11에서는 요청하지 않는다. 실제 디자인·기획과 성능 검증 뒤 이 기준을 조정할 수 있다.
- 백엔드가 생성한 OpenAPI JSON이 계약의 단일 기준이다. 프론트는 검토된 버전의
  사본으로 TypeScript 타입을 생성한다.

상세 계약과 지도 SDK 운영 기준은 [지도 API·운영 기준 설계](../superpowers/specs/2026-09-19-map-api-and-runtime-design.md)에
기록한다. 기술 선택의 현재 기준은 [프론트엔드 기반 기술 구조](frontend-foundation.md),
선택 이유는 [ADR-002](../history/ADR-002-frontend-foundation.md)에서 확인한다.

## 9월 당시 작업 상태

- 프론트 애플리케이션 코드, 패키지 설정, CI, 배포 설정은 아직 만들지 않았다.
- 백엔드 `develop`의 `3cf1fc1` 기준에는 지도 controller·GeoJSON DTO·지도 API
  OpenAPI 명세가 없다. 따라서 현재 지도 API 문서는 구현 결과가 아니라
  프론트·백엔드가 합의해 구현할 계약이다.
- 지도 API 계약의 설계 문서는 리뷰 보완 사항까지 반영했지만, 백엔드 담당자의
  endpoint·응답 스키마 승인과 OpenAPI 생성이 선행되어야 실제 타입 사본을 만들 수 있다.

## 9월 당시 진행 순서

1. **백엔드 지도 API 계약 확정**

   지도 경계·단지 viewport·단지 상세 endpoint를 OpenAPI로 정의한다. GeoJSON
   좌표 순서, ID, zoom·bounds 제한, cluster `oneOf`, ETag와 오류 응답을 설계 문서와
   대조한다.

2. **프론트 프로젝트 초기화**

   pnpm 기반 React + TypeScript strict + Vite SPA를 만들고, ESLint·Prettier,
   Vitest·React Testing Library·MSW·Playwright의 최소 실행 구성을 추가한다.

3. **계약 기반 API 계층 구축**

   백엔드 OpenAPI JSON의 고정 사본을 추가하고 `openapi-typescript`와
   `openapi-fetch`를 구성한다. 백엔드 구현 전에는 같은 응답 계약으로 MSW mock을
   제공한다.

4. **지도 어댑터와 지도 화면 구현**

   NAVER SDK 단일 loader, 인증·네트워크 오류 분기, 지도 객체·listener 정리,
   GeoJSON Feature 참조 Map을 구현한다. 이어서 경계와 단지 query를 TanStack Query로
   연결한다.

5. **배포·통합 검증**

   개발 `/api` 프록시, 운영 동일 origin `/api`, SPA deep-link fallback을 설정한다.
   지도 SDK 인증, 경계 캐시, 단지 요청 취소·오래된 응답 차단, 최소 desktop viewport를
   브라우저 테스트와 Safari smoke test로 검증한다.

## PR 진행 상태

2026-10-15 후속 사용자 요청으로 feature push와 develop 대상 [PR #6](https://github.com/sugkamoney/geupjido-frontend/pull/6) 생성을 진행했다. 최초 커밋 한정 범위는 해당 후속 요청으로 확장됐다. 검토 서버(5175)는 종료했고 workspace와 브랜치는 유지한다. merge는 수행하지 않았다. PR 본문에는 기존 78개 단위/108개 브라우저 검증과 실제 기기·API 미실행 한계를 기록했다.
