# ADR-013: develop 대상 PR을 Claude로 자동 리뷰한다

> 상태: 확정 · 날짜: 2026-12-05 · 영역: 프로젝트 공통

## 맥락

지금까지 PR 리뷰는 로컬 세션에서 `requesting-code-review` 스킬 등으로 직접 돌리고 결과를 `docs/architecture/**`의 "독립 리뷰"·"PR #n 전체 코드리뷰 보완" 절에 남겼다. 리뷰를 시작하는 일이 사람 손에 달려 있고, PR 화면에는 결과가 남지 않는다. 같은 작성자의 `wishlist-app` 저장소에는 GitHub Actions에서 도는 자동 리뷰가 이미 운영 중이다.

## 선택지

| 선택 | 내용 | 판단 |
| --- | --- | --- |
| A. `wishlist-app` 구성 이식 | 워크플로우·guard/history 스크립트·`pr-review` 스킬을 그대로 옮기고 영역·체크리스트만 바꿈 | 채택 |
| B. 공식 `code-review` 플러그인 그대로 | 설정이 적음 | 재리뷰가 막히고 영어로 게시되며 이 저장소의 체크리스트를 쓸 수 없음 |
| C. 로컬 리뷰 유지 | 추가 장치 없음 | 리뷰 누락과 PR에 결과가 남지 않는 문제가 그대로 |

## 결정

- `anthropics/claude-code-action`(커밋 SHA 고정)과 프로젝트 스킬 `.claude/skills/pr-review/`로 develop 대상 PR을 리뷰한다. 구독 토큰 시크릿 `CLAUDE_CODE_OAUTH_TOKEN`을 쓴다.
- 자동 리뷰는 `opened`·`reopened`·`ready_for_review`에서 돌고, 재리뷰는 쓰기 권한자의 `/review` 코멘트, 예비로 `workflow_dispatch`다. fork PR은 리뷰하지 않는다.
- 리뷰 영역은 web·docs·규칙 준수 세 가지다. `wishlist-app`의 server·client(KMP·Android·iOS) 구분은 이 저장소에 없으므로 web 하나로 합쳤다.
- web 체크리스트는 이 저장소의 지난 독립 리뷰 지적(포인터·터치 입력, focus 복귀, 비동기 경합, 지도 adapter·loader 계약, 모바일 짧은 화면)에서 만들었다.
- 리뷰는 required check가 아니며 merge를 막지 않는다.
- CI·자동화 변경을 위한 커밋·PR category `ci`를 `AGENTS.md`에 추가했다. `CLAUDE.md`는 `@AGENTS.md`를 import하므로 따로 고치지 않는다.

## 이유와 trade-off

- 이미 다른 저장소에서 권한 제한·재리뷰·실패 표시가 실전 검증된 구성이라, 새로 설계하는 것보다 위험이 작다.
- 이 저장소에서의 첫 실행은 병합 뒤에야 가능하다. `/review`와 dispatch는 develop에 워크플로우가 있어야 동작한다.
- 시크릿 토큰은 약 1년마다 갱신해야 한다.
- 리뷰 기준(`.claude/`·`CLAUDE.md`·`AGENTS.md`)은 PR 문맥에서 develop 것으로 복원되므로, 기준을 바꾸는 PR은 병합된 뒤부터 적용된다.

## 재검토 조건

- 자동 리뷰가 반복해서 노이즈를 내거나 놓친 결함이 생기면 `web.md`·`criteria.md`를 고친다.
- 저장소가 private이 되면 review job의 인증 없는 `git fetch`를 바꿔야 한다.
- `wishlist-app` 쪽 구성이 바뀌면 이 저장소에도 반영할지 검토한다.

사용법과 알려진 한계는 [PR 자동 리뷰](../architecture/pr-auto-review.md)에 둔다.
