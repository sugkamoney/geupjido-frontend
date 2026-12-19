# 월드컵 SDD

> 상태: 실제 API 연동·자동 검증 완료, 새 월드컵 IA 범위 추가(화면 확정 대기) · 버전: 1.2 · 최종 갱신: 2026-12-19

## 목표와 대상

살고 싶은 단지·권역을 비교하려는 데스크톱·모바일 웹 사용자에게 실제 대진과 선택·넘김, 익명 이어하기, 오늘 진행 현황을 제공한다. 데스크톱에서는 최근 공개 선택 타임라인도 제공한다.

기본 지도(`/`, `/map-exploration`)는 서버 월드컵을 사용한다. `/worldcup?scenario=`와 `/map-exploration/fixtures`는 실제 투표·집계와 무관한 명시적 검토 경로다. 서버 오류를 예시 대진이나 가짜 활동으로 대체하지 않는다.

## 범위와 기준

일반 10판 게임과 연속 다음 세트, 권역 안 단지 비교, 시작 불가 권역의 인접 대안, 선택 비율, 오늘 일반 월드컵 진행, 최근 선택 20건을 연결한다. 첫 설명·My Picks·모달 접근성·모바일 전체화면을 유지한다.

시각·동작 기준은 [Figma 작업공간](https://www.figma.com/design/VB4hekcKLXEAyuFPu4zhVU?node-id=378-8361)이며, 04 전체를 최종 승인된 화면으로 간주하지 않는다. 10판 이후 이어가기는 UC-W4, 비율 피드백은 UC-W2를 따른다. 실제 저장·대진·일일 한도는 현재 배포 계약에 맞춘다.

새 월드컵 IA(두 칸 모달, 10판 종료 화면, 30판·60판 결과, 누적 내 선택 지도, 권역별 개인 기록)는 범위에 넣었다(2026-12-19). 백엔드 계약은 확정됐고([IA 연동 안내](https://github.com/sugkamoney/geupjido-backend/blob/main/docs/architecture/worldcup-ia-frontend-handoff.md), [BE #217](https://github.com/sugkamoney/geupjido-backend/issues/217)) 화면은 디자인 확인([#36](https://github.com/sugkamoney/geupjido-frontend/issues/36)) 뒤 요구사항에 옮긴다. 확정 전까지 현재 구현을 유지한다.

공개 주간 리포트, 지도 상태 카드·브랜드·모바일 레이아웃 개편은 범위 밖이다.

- [요구사항](requirements.md), [인수 기준](acceptance-criteria.md), [결정](decisions.md)
- [기술 구조·검증·배포 계약](../../../architecture/worldcup.md)
- [구현 실행 계획](../../../architecture/plans/2026-11-20-worldcup-api.md)
- [디자인 자료 기준](../../design-handoff.md)
- 관련 Notion: 이번 요청에 제공된 연결 문서 없음.

## 변경 이력

| 버전 | 날짜 | 변경 |
|---|---|---|
| 0.1 | 2026-10-15 | 검토 UI와 잠정 가정 분리 |
| 1.0 | 2026-11-20 | 배포 계약에 따라 실제 일반·권역 게임, 진행·타임라인과 검토 경로 분리 |
| 1.1 | 2026-11-20 | PR #11 회귀 보완: 최신 지도 탐색 보존과 My Picks를 포함한 가변 높이 배치 |
| 1.2 | 2026-12-19 | 새 월드컵 IA(30·60판 결과·누적 선택 지도·개인 기록)를 범위에 추가, 화면은 디자인 확인 대기 |
