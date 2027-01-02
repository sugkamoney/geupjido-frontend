# API 명세 사본 INDEX

- [2027-01-02 배포 OpenAPI](openapi-2027-01-02.json): 계약 타입 생성(`pnpm api:generate`)의 고정 입력. 공개 개발 API에서 읽은 사본. 앞 사본과 비교해 권역 상세의 단지(`MapComplex`)에 가격 출처 `priceSource`(`APARTMENT_SALE`·`PRESALE_OR_OCCUPANCY_RIGHT`·`null`)만 추가됐다(백엔드 #275).
- [2026-12-26 배포 OpenAPI](openapi-2026-12-26.json): 앞 사본. 그때 쓴 문서가 가리키므로 남겨 둔다. 그 앞 사본과 비교해 월드컵 비교 기록이 한 쪽 3개에서 4개로 바뀌고 양쪽 단지에 `cityName`이 생겼다(백엔드 #261). 기록 항목의 이름이 `WorldcupPersonalHistoryEntry`로 나뉘어 타임라인의 `Entry`와 겹치지 않는다. 내 기록 요약(`/worldcup/me`)과 마지막 60판 결과(`/worldcup/results/60/latest`) 경로가 새로 생겼고, 프런트는 아직 부르지 않는다. 지도 경계와 60판 결과는 설명 문구만 바뀌었다.
- [2026-12-24 배포 OpenAPI](openapi-2026-12-24.json): 앞 사본. 그때 쓴 문서가 가리키므로 남겨 둔다. 그 앞 사본과 비교해 기존 스키마는 월드컵 `MatchCard`만 바뀌었고(`zoneId`·`regionCode`·`initialTier` 추가), 월드컵 30판·60판 결과, 내 선택 지도, 비교 기록 경로가 새로 생겼다.
- [2026-11-20 배포 OpenAPI](openapi-2026-11-20.json): 앞 사본. 그때 쓴 문서가 가리키므로 남겨 둔다.
- [생성·검증 방식](../map-api-read-layer.md#배포-openapi-고정과-생성-타입)

- [월드컵 required/null 보강·런타임 검증·동일 출처 쿠키](../worldcup.md#계약과-파일-책임)
