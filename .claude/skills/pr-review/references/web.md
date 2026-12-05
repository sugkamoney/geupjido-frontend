# web 체크리스트 (`src/**`, `e2e/**`, `public/**`, `scripts/**`, 빌드·테스트 설정)

`criteria.md`와 함께 쓴다. 각 항목은 "무엇을 확인 — 과거 사례(문서 경로와 절)"다. 체크리스트에 없는 결함도 실패 시나리오가 있으면 지적한다. 링크된 spec(`docs/product/specs/**`)·구조 문서(`docs/architecture/**`)·ADR과 다르게 동작하면 설계 불일치다.

1. **데스크톱·모바일 웹 동작 일치:** 한쪽 배치(데스크톱 레일·패널 / 모바일 시트·전체 화면 검색)에 넣은 규칙·수정이 다른 쪽에도 같은 의미로 들어갔는가. 짧은 높이(예: 667×375, 320×568, 390×320)에서 목록·선택 행·닫기 버튼에 닿을 수 있는가. 의도한 차이는 `docs/product/`에 적혀 있어야 한다 — `docs/architecture/map-exploration.md`(PR #4 전체 코드리뷰 보완: 펼친 시트 목록 높이 0, 접힌 선택 행 잘림), `docs/product/platform-support.md`, `docs/history/ADR-004-mobile-web-support.md`
2. **포인터·터치 입력:** 터치·펜 탭을 합성 click에 맡기지 않고 pointerup에서 한 번만 처리하며, 후속 호환 click·mousedown·touchend가 바뀐 배치의 다른 요소(시트 손잡이, 사라진 결과 행 아래 지도)를 활성화하지 않는가. pointercancel·핀치·6px 이상 이동 뒤 탭이 선택으로 처리되지 않는가 — `docs/architecture/app-shell.md`(PR #3 CI 보완: Linux에서 click 생략), `docs/architecture/map-exploration.md`(PR #4 보완: compatibility click), `docs/architecture/search.md`(추가 독립 리뷰: 후속 mousedown이 지도에 focus)
3. **pointer capture·종료:** 드래그 중 요소가 제거되거나 지도 밖에서 놓아도 pointerup/cancel/lostpointercapture/blur로 상태가 끝나고 unmount 때 listener가 정리되는가 — `docs/architecture/map-exploration.md`(독립 리뷰와 경계 판단, PR #4 보완 표 1행)
4. **focus 복귀:** 상세 닫기·결과 선택·재시도·breakpoint 전환·zoom으로 origin 요소가 사라졌을 때 focus가 BODY로 빠지지 않고 남은 대상(지도 메뉴, 닫기 버튼, 검색 입력)으로 돌아가는가. WebKit 버튼 click은 native focus를 보장하지 않는다 — `docs/architecture/app-shell.md`(실패에서 수정한 항목과 리뷰), `docs/architecture/search.md`(실패 보완과 독립 리뷰: 재시도 버튼 제거 시 focus 유실)
5. **비동기 응답 경합:** 이전 요청을 AbortSignal로 취소하고, 취소를 무시하는 source의 완료도 요청 식별(query·입력 revision·scope·선택 id·generation)로 버리는가. A→B→A, 닫기→다시 열기, 빠른 선택 변경 뒤 옛 응답이 표시되지 않는가 — `docs/architecture/search.md`(추가 독립 리뷰 표 3행), `docs/architecture/worldcup.md`(리뷰 초점: close/reopen·scope 변경의 stale 성공)
6. **최신 값 우선순위:** 상세 source의 최신 권역·단지 값이 viewport·검색 후보의 옛 값보다 우선하고, 다른 권역·소속의 응답은 오류로 처리하는가 — `docs/architecture/map-exploration.md`(PR #4 보완 표 4행, 검색 연결)
7. **지도 adapter 계약:** 준비 전 명령 보관(절대 명령 최신 하나만, 상대 명령 no-op), 프로그램 이동을 사용자 조작으로 보지 않음, frame이 0이거나 좁을 때 NaN 없음, `destroy()` 정리와 StrictMode 이중 mount에서 지도 하나만 남음. Fixture와 NAVER adapter가 같은 의미로 동작하는가 — `docs/architecture/map-exploration.md`(NaverMapAdapter 필수 계약, 리뷰 초점)
8. **NAVER loader:** attempt id·disposed로 늦은 load·error·timeout·인증 콜백을 무시하고, 종료 상태가 sticky이며, 재시도 전 실패한 script·지도를 정리하는가 — `docs/architecture/map-exploration.md`(loader), `docs/architecture/naver-map-sdk-handoff.md`
9. **카메라 애니메이션:** 새 명령이 이전 RAF를 취소하고 generation으로 큐에 남은 callback을 무시하며, 직접 wheel·pinch는 클릭의 목표 zoom이 아니라 현재 표시 zoom에서 시작하고, reduced-motion이면 즉시 적용하는가 — `docs/architecture/map-exploration.md`(클릭 카메라 전환: 추가 독립 리뷰 Important 1건)
10. **키보드·IME:** IME 조합 중 Enter(229)·Escape를 확정·닫기로 오인하지 않고, Escape 전파 단계가 정의대로이며(`type=search` 기본 동작 포함), combobox/listbox ARIA 상태가 실제 열림 상태와 같은가 — `docs/architecture/search.md`(리뷰 초점, 실패 보완과 독립 리뷰: 두 번째 Escape가 값을 지움)
11. **텍스트 처리:** 길이·강조 범위를 code point 기준으로 다루고 정규화로 길이가 바뀌어도 원문 span이 맞으며, 정렬 동률이 locale에 의존하지 않는가 — `docs/architecture/search.md`(데이터·접근성 구현 결과)
12. **fixture·운영 경계:** 검토용 fixture 데이터를 운영 데이터처럼 재사용하지 않고(예: 보이는 지도 응답을 전체 검색 catalog로 사용), fixture 전용 시나리오가 실제 경로에 섞이지 않는가 — `docs/history/ADR-005-map-fixture-boundary.md`, `docs/architecture/search.md`(데이터·접근성 구현 결과)
13. **디자인 시스템 경계:** `src/styles/tokens.css`는 `scripts/generate-design-tokens.mjs`가 만든 파일이므로 손으로 고치지 않고 `figma-tokens.json`과 함께 바뀌었는가. 표시 컴포넌트(`src/components/ui`)에 제품 정책이 들어가지 않는가 — `docs/history/ADR-005-design-system-source-and-boundaries.md`, `docs/architecture/design-system.md`
14. **E2E 신뢰성:** 테스트가 중간 프레임이 아니라 최종 상태를 기다리고, 고정 대기·재시도 증가·skip으로 실패를 가리지 않으며, 플랫폼 project 제외가 의도한 범위인가. 테스트가 잘못된 구현에서도 통과하면 P2로 낸다 — `docs/architecture/app-shell.md`(PR #3 CI 보완: 대기·재시도 늘리지 않음), `docs/architecture/search.md`(PR #5 CI의 배치 전환 검사 보완)

`pnpm-lock.yaml`과 생성된 `src/styles/tokens.css`의 줄 단위 내용은 리뷰하지 않는다. 의존성 변경은 `package.json`에서 본다.
