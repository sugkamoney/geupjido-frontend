# FE·BE·디자인 현황 점검 (2026-12-19)

> 확인: 2026-12-19 · 상태: 원격 코드·문서·Figma 구조 검토 완료 · 이전 점검: [2026-11-15](2026-11-15-implementation-review.md)(낡음)

## 확인 기준

| 대상 | 기준 |
|---|---|
| FE | `develop` `890cefb` (PR #34까지 병합, 열린 PR 없음) |
| BE | `develop` `8af2c59`, `main` `28f45ff` |
| Figma | [작업공간](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU) 페이지·섹션 구조, 열린 댓글 0건 |

이번 점검에서는 코드와 문서만 읽었다. 앱 실행, 테스트 재실행, 픽셀 대조는 하지 않았다.
예외로 개발 API의 압구정 경계 GET 한 번만 실제로 호출했다.

## FE 완료

- 앱 셸, 실제 NAVER 지도, 서버 검색, 권역 상세·단지 목록이 develop에 있다.
- 지도에는 초기/민심 기준 스위치와 상태 카드(남은 시간 배지)가 있다.
- 랭킹과 공개 주간 리포트가 실제 API에 연결돼 있다.
- 월드컵은 일반·권역 게임, 선택·넘김, 하루 한도, 대안 권역, 오늘 진행, 타임라인을 실제 API로 쓴다.
- 디자이너의 12-11 답변은 PR #29~#31로 반영했다(디자인 문의 #27 닫힘).
- 유즈케이스 E2E는 백엔드 격리 E2E 환경(`compose.e2e.yml`, `/__e2e/*`)에 연결했다(PR #32~#34).
  2026-12-15 월드컵 승인 34개가 실패 0으로 통과했다. 자세한 내용은 [자동 QA 구조](auto-qa.md)를 따른다.

## BE 제공과 FE 사용

BE의 제품 API 25개 중 FE가 21개를 쓴다(BE develop `8af2c59` 컨트롤러 기준, E2E 제어용 `/__e2e/*` 5개 제외). FE의 21개는 OpenAPI 사본(`api/openapi-2026-11-20.json`)의 operation 수와 같다.

| 영역 | BE API | FE |
|---|---|---|
| 지도 | `map/cities`·`zones`·`complexes`·`zones/{id}`·`search`·`status` | 사용 |
| 랭킹·리포트 | `rankings/zones`, `reports`, `reports/{id}` | 사용 |
| 월드컵 게임 | 일반·권역 게임 시작·현재·선택·넘김, `zones`, `alternatives`, `progress`, `timeline` | 사용 |
| E2E 제어 | `/__e2e/reset`·`clock`·`progress`·`pairs`·`publication` | 테스트에서만 사용 |
| **새 월드컵 IA (12-12)** | `worldcup/results/30`, `results/60`, `selections/map`, `selections/history` | **미사용** |

새 월드컵 API의 화면별 호출 순서는 BE [IA 연동 안내](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-ia-frontend-handoff.md)를 따른다.
BE [#217](https://github.com/sugkamoney/geupjido-backend/issues/217)의 확정 답변에 FE가 반영 계획을 회신했다(2026-12-19).
FE의 고정 OpenAPI 사본은 2026-11-20 것이라 새 API 네 개가 없다.
FE의 "내 선택 지도"는 지금 페이지에서 고른 것만 보여 준다. BE의 같은 이름은 누적 지도를 뜻한다. 연결할 때 이름을 바꾼다.

## 디자인과 FE의 차이

| 영역 | Figma | FE | 남은 것 |
|---|---|---|---|
| 데스크톱 지도·검색·상세·랭킹·리포트·상태 카드·타임라인 | `926:2534` 확정, `05 핸드오프 보기`(`1025:2`) | 구현 | 문구 세부 확인 |
| 지도 투표함 버튼·말풍선 | `987:1994` Map/Vote Button 확정 | 미구현 | 구현(다음 작업) |
| 새 월드컵 두 칸 모달 | `1033:5287` (확정 전) | 예전 한 칸 모달 | 시안 확정 뒤 구현 |
| 30판 결과·내 선택 지도 | `1035:5397` (예전 '내 선택 리포트') | 미구현 | BE 의미에 맞는 시안 |
| 10판 종료·60판 결과 | 없음 | 미구현 | 시안 필요 |
| 모바일 | `669:7132` (낡은 초안) | 임시 배치 | 최신 시안 필요 |
| 좁은 데스크톱(1280/1440, 768~1100px) | 없음 | 임시 배치 | 시안 필요 |
| 리포트 발행 전·지연 | 없음 | 임시 문구 | 디자인 다듬는 중 |

디자이너에게 확인할 항목은 FE [#36](https://github.com/sugkamoney/geupjido-frontend/issues/36)에 모았다.
새 월드컵 화면 5건, 문구 7건, #27에서 남은 항목 5건이다.

## 검증하지 않은 것

- 실제 서버에서 월드컵 시작→선택·넘김→저장→재접속까지 이어지는 흐름
- 배포 환경의 쿠키·CORS
- 물리 iOS/Android 기기, VoiceOver, 한글 입력기
- 유즈케이스 E2E의 mobile WebKit과 CI 편입
- 월드컵 외 기능(지도·검색·랭킹·리포트)의 유즈케이스 카탈로그

## BE 쪽 남은 것

- 선택 권역 면에 한강 수면이 들어간다. 개발 API 압구정 경계는 2026-12-19 기준 면 1개, ring 1개, hole 0개, 좌표 200개다.
  보완 요청은 BE [#253](https://github.com/sugkamoney/geupjido-backend/issues/253)으로 보냈다([요청 문서](map-boundary-backend-followup.md)).
- BE 문서는 개발 서버(`dev-api.geupjido.site`)만 다룬다. 운영 배포 문서는 없다.
- BE [#245](https://github.com/sugkamoney/geupjido-backend/issues/245)(격리 E2E 환경)는 제공이 끝났고 FE도 연결했다. 이슈만 열려 있다.

## 다음 순서

1. 지도 투표함 버튼·말풍선을 구현한다(확정 시안).
2. #36 답을 받으면 월드컵 명세를 갱신한다. 이어서 OpenAPI 사본을 갱신하고 새 API 네 개를 연결한다.
3. 유즈케이스 E2E를 CI와 mobile WebKit으로 넓힌다. 그 뒤 실기기와 실제 서버 흐름을 확인한다.
4. 모바일과 좁은 데스크톱은 시안이 오면 배치한다.
