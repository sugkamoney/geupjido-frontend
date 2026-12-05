# docs 체크리스트 (`docs/**`)

`criteria.md`와 함께 쓴다. 각 항목은 "무엇을 확인 — 근거(문서 경로)"다. 문서 지적의 등급은 보통 P2다. 문서가 틀려 구현이 spec을 어기게 되는 경우(예: spec과 구조 문서가 서로 다른 동작을 요구)는 그 결과에 맞는 등급을 쓴다. 문장 다듬기·표현 취향은 지적하지 않는다.

1. **INDEX 갱신:** 새 문서·이름이 바뀐 문서가 해당 폴더 `INDEX.md`에 등록·수정됐는가. 문서가 여럿이 되거나 하위 주제가 생긴 폴더에는 `INDEX.md`가 있어야 한다 — `AGENTS.md`(Documentation: Keep concise `INDEX.md` files current)
2. **기록 위치:** 현재 사용자 동작·UX 규칙·반응형·브라우저 지원은 `docs/product/`, 구조·상태·API 연동·테스트·빌드는 `docs/architecture/`, 프로젝트 맥락의 기술 설명은 `docs/learning/`(답한 질문은 `docs/learning/frontend/q-and-a/`), 결정 근거·대안은 `docs/history/`에 있는가. 제품 기획 질문을 learning Q&A로 두지 않고, 서식·이름 변경 같은 사소한 변경에 history 기록을 만들지 않는가 — `AGENTS.md`(Documentation), `docs/history/ADR-001-documentation-recording.md`
3. **기록 누락:** 의미 있는 제품 동작·구조·구현 근거가 바뀐 코드 변경에 대응하는 `docs/` 갱신이 있는가. 모바일 웹에서 다르게 동작하는 기능이면 지원·제한·보류 중 무엇인지 적혀 있는가 — `AGENTS.md`(Project scope, Documentation)
4. **SDD 문서 형식:** `docs/product/specs/<feature-slug>/`에 `README.md`·`requirements.md`·`acceptance-criteria.md`·`decisions.md`가 모두 있고, 각 문서 머리에 상태·현재 버전·마지막 수정일이 있으며, 본문에는 현재 정책만 두고 바뀐 내용은 끝의 `## 변경 이력` 표에 버전과 함께 남겼는가. 빈 미래 기능 폴더를 만들지 않았는가 — `AGENTS.md`(Spec-driven development), `docs/product/sdd-document-structure.md`
5. **product와 architecture 경계:** product 문서가 API 계약·상태 흐름·컴포넌트 경계·에러 처리·테스트 구현을 직접 담지 않고 architecture 문서로 링크하는가 — `AGENTS.md`(Spec-driven development)
6. 같은 규칙을 spec·구조 문서·ADR·handoff가 서로 다르게 쓰지 않는가(지원 viewport, 재시도 동작, fixture·운영 경계 등) — `docs/history/ADR-005-map-fixture-boundary.md`, `docs/architecture/map-exploration.md`(알려진 한계와 디자인 리뷰 항목)
7. 문서와 코드가 일치하는가: timeout·상한 같은 숫자, 파일·컴포넌트·hook 이름, 상태 이름, env 이름(`VITE_MAP_PROVIDER` 등)이 현재 코드와 같은가 — `docs/architecture/map-exploration.md`(loader·NaverMapAdapter 필수 계약)
8. **ADR 형식:** 새 ADR이 `docs/history/INDEX.md`의 기록 양식(상태·날짜·영역, 맥락·선택지·결정·이유와 trade-off·재검토 조건)을 따르고 번호가 기존 ADR과 겹치지 않는가 — `docs/history/INDEX.md`
9. 검증 기록이 실행한 것과 실행하지 않은 것, 통과·플랫폼 적용 제외·환경 실패를 구분하고, fixture·Playwright engine 검사를 실기기·운영 API·실제 브라우저 버전 보장처럼 쓰지 않는가 — `docs/architecture/search.md`(데이터·접근성 구현 결과: 미실행 범위), `docs/architecture/map-exploration.md`(PR #4 전체 코드리뷰 보완: 판단할 수 없는 범위)
10. 새 수정이 이전 기록의 서술(원인, 미연결·미검증 상태, "결함 없음" 판정 등)을 틀리게 만들었다면 그 서술도 고쳤는가 — `docs/architecture/map-exploration.md`(변경 이력 0.6: 과거 서술 정정)
11. 상대 링크가 실제 파일·절을 가리키는가(경로 깊이 `../` 수, 이동·이름 변경된 문서, 절 anchor)
12. 문서에 시크릿·토큰·개인 데이터·민감한 배포 정보가 없는가 — `AGENTS.md`(Documentation)
