# SDD 기능 명세 INDEX

기능별 제품 요구사항의 현재 기준은 이 디렉터리에서 관리한다. 각 기능은
해당 폴더의 `README.md`에서 시작한다.

## 작성 규칙

- `_templates/`는 기능 문서를 시작할 때 복사하는 형식이며 활성 기능 목록에는
  포함하지 않는다.
- 기능 폴더는 SDD 작업을 시작할 때만 만든다. 빈 미래 기능 폴더는 만들지 않는다.
- 기능의 네 문서가 준비되고 `README.md`가 현재 기준을 설명할 수 있을 때 이
  INDEX의 활성 기능 목록에 등록한다.

## 활성 기능

> **상태 표기 낡음(2026-12-19 확인)**: 아래 항목의 상태·버전은 작성 당시 기록이다. 현재 상태와 버전은 각 기능 `README.md` 상단과 [2026-12-19 현황 점검](../../architecture/2026-12-19-implementation-review.md)을 따른다.

- [앱 화면 틀](app-shell/README.md) · 실제 지도 레일에 랭킹·리포트·내 기록, 모바일 하단 탭에 월드컵·랭킹·리포트·내 기록, 태블릿은 패널 하나 · v0.11

- [지도 탐색](map-exploration/README.md) · 검토 UI 구현·검증 완료, 실제 연동 대기 · v0.5 (낡음)
  - 최신 Figma·MD의 라벨/핀·선택 상세를 구현하며 실제 지도·API 연결은 별도 추적

- [검색](search/README.md) · 검토용 검색 구현·검증 완료, 실제 API 연결 대기 · v0.3 (낡음)

- [랭킹](ranking/README.md) · 패널 구현·픽스처 검증, 앱 셸 연동 대기 · v0.1 (낡음)

## 문서 템플릿

- [_templates/README.template.md](_templates/README.template.md)
- [_templates/requirements.template.md](_templates/requirements.template.md)
- [_templates/acceptance-criteria.template.md](_templates/acceptance-criteria.template.md)
- [_templates/decisions.template.md](_templates/decisions.template.md)

- [월드컵](worldcup/README.md) · 실제 게임·권역 비교·진행·타임라인 API 연동, 1101px 이상 새 창과 모바일 탭 화면, 30·60판 결과, 1101px 이상과 모바일의 내 선택 지도·내 기록 · v1.8
