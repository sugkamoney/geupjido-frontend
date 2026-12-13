# qa — 유즈케이스 자동 QA

디자인(Figma)·백엔드 문서/OpenAPI·프런트 SDD에서 뽑은 유즈케이스를 실제 백엔드에 붙는 E2E로 실행한다.
설계: [docs/superpowers/specs/2026-12-12-auto-qa-design.md](../docs/superpowers/specs/2026-12-12-auto-qa-design.md)

## 폴더

- `catalog/<feature>.yaml` — 유즈케이스 카탈로그. 사람이 `status: approved`로 바꾼 항목만 테스트가 된다.
- `sources.yaml` — 기능별 Figma 노드 범위.
- `sources.lock.json` — 추출·실행 당시 소스 버전(Figma 추출 시각, 백엔드·프런트 커밋).
- `scripts/` — 검증·보고·로컬 백엔드 스크립트.
- `report/latest.md` — 최근 실행 보고서.

## 명령

```bash
pnpm qa:validate   # 카탈로그 형식 검사
pnpm qa:e2e        # 유즈케이스 E2E 실행 (로컬 백엔드 필요)
pnpm qa:report     # 결과와 카탈로그를 합쳐 report/latest.md 작성
```

## 로컬 백엔드

유즈케이스 E2E는 백엔드 저장소(`sugkamoney/geupjido-backend`)를 로컬로 띄워 `http://localhost:8080`에 붙는다.
백엔드 README 방식은 `docker compose up -d`(PostGIS 16·Redis 7) + `./gradlew bootRun`(Java 21)이다.

### 데이터 적재 조사 (2026-12-13, 백엔드 `f3f33ae`)

빈 DB는 Flyway 마이그레이션으로 표만 생기고 권역·단지·급지·대표 거래가 없다. 그래서 대진을 만들 수 없다(`409 GAME_UNAVAILABLE`).
백엔드 저장소에서 확인한 적재 경로는 다음과 같고, 모두 이 저장소에서 그대로 쓰기 어렵다.

| 경로                                                        | 필요한 것                                                                            | 판단                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------- |
| `scripts/complex/import_complexes.py`·`complete_import.py`  | 공공데이터포털 공동주택 목록·기본정보 API 키(`.env`), 법정동 수백 개 배치, 호출 한도 | API 키가 필요하고 수 시간 걸린다 |
| `scripts/complex/import_locations.py`, `scripts/location/*` | VWorld 키, Git 제외된 `data/location/source`·`boundary` 원본                         | 비공개·외부 파일 필요            |
| `data/trade/README.md` 실거래 소급                          | `DATA_GO_KR_SERVICE_KEY`, 계약월별 API 조회                                          | API 키 필요                      |
| `scripts/test/worldcup-*-smoke`                             | 이미 채워진 로컬 `geupjido` DB를 복제                                                | 원본 DB가 전제                   |

고정 시드·테스트 fixture SQL은 없다. 이 내용은 백엔드 요청(설계 6.8 2번 시드)에 넣는다.
