# 디자인 시스템 자산

원본: 급지도 Figma 작업공간. 생김새는 해당 인스턴스 export를 보존한다.
임시 다운로드 URL은 코드·문서에 저장하지 않는다. SVG path나 root 크기를 수정하지 않는다.
사진 같은 그림(crown, house-screen, worldcup-intro)은 화면 배율 3배까지 선명한 크기의 무손실 WebP로 둔다. 손실 압축은 그러데이션에 얼룩이 보여 쓰지 않는다. 원본 PNG는 Figma 노드에서 다시 받는다.

| 파일                           | 원본 노드                      | 사용처 / 표시                               |
| ------------------------------ | ------------------------------ | ------------------------------------------- |
| icons/search.svg               | 154:249                        | Icon/Search · 24 그리드를 20으로            |
| icons/plus.svg                 | 154:256                        | Icon/Plus · MapControl                      |
| icons/minus.svg                | 154:262                        | Icon/Minus · MapControl                     |
| icons/expand.svg               | 154:269                        | Icon/Expand · MapControl                    |
| icons/close.svg                | 154:316                        | Icon/Close · CloseButton hover/pressed      |
| icons/versus.svg               | 154:284                        | Icon/Versus                                 |
| icons/chevron-left-16.svg      | 423:82                         | Icon/16/ChevronLeft · 16 그리드             |
| icons/chevron-right-16.svg     | 423:76                         | Icon/16/ChevronRight · 16 그리드            |
| icons/apartment-16.svg         | 423:97                         | Icon/16/Apartment · 16 그리드               |
| icons/plus-control.svg         | 460:1022 기본 variant          | MapControl 확대 · 20×20 · text/secondary    |
| icons/minus-control.svg        | 455:1042                       | MapControl 축소 · 20×20                     |
| icons/expand-control.svg       | 455:1046                       | MapControl 전체 보기 · 20×20                |
| icons/search-field.svg         | 454:921                        | SearchField 왼쪽 · 18×18                    |
| icons/close-field.svg          | 454:921                        | SearchField 지우기 · 16×16                  |
| icons/close-secondary.svg      | 459:855                        | CloseButton 기본 · 20×20                    |
| icons/versus-button.svg        | 460:898                        | Gradient Button · 18×18                     |
| icons/chevron-left-handle.svg  | 460:938                        | PanelHandle Collapse · 14×14                |
| icons/chevron-right-handle.svg | 460:938                        | PanelHandle Expand · 14×14                  |
| images/crown.webp              | Button Crown 507:3358          | 원본 1254×1254를 160×160으로 · 16×16, 20×20 |
| images/house-screen.webp       | Grade Card 453:1026 image fill | 컨텍스트 자산 1024×325 · cover/screen/88%   |

Icon 원본 SVG는 도형의 경계로 crop되어 있다. 자연 치수를 유지하고 24/16 그리드에
중앙 정렬한다. 자세한 구현은 [디자인 시스템](../../docs/architecture/design-system.md)을 따른다.
왕관은 SVG Icon/Crown을 사용하지 않는다.

fonts/pretendard-1.3.9/는 [Pretendard v1.3.9](https://github.com/orioncactus/pretendard/tree/v1.3.9)
npm 패키지의 `dist/web/variable/woff2-dynamic-subset/` 92개를 바이트 그대로 둔 것이다. 가변 글꼴이라 조각 하나에
모든 굵기가 들어 있다. 글자 범위는 `src/styles/pretendard.css`에 있고, 같은 패키지의
`pretendardvariable-dynamic-subset.css`에서 글꼴 이름과 경로만 바꿨다. 버전을 올리면 폴더 이름도 바꿔
브라우저에 남은 옛 파일과 섞이지 않게 한다. [OFL.txt](fonts/OFL.txt)에 라이선스·저작권을 포함한다.
제공 HTML의 subset font나 운영 CDN에 의존하지 않는다.

## 앱 화면 틀 자산

| 파일                            | 원본 노드 | 표시                          |
| ------------------------------- | --------- | ----------------------------- |
| images/shell-symbol.svg         | 594:21249 | 레일 28×30, 모바일 검색 22×24 |
| images/worldcup-intro.webp      | 594:21264 | 타임라인 시작 구역 349×128    |
| icons/shell-map.svg             | 594:21252 | 레일 지도 20×20               |
| icons/shell-versus-selected.svg | 594:21253 | 레일 월드컵 20×20             |
| icons/shell-ranking.svg         | 594:21254 | 검토용 비활성 메뉴 20×20      |
| icons/shell-report.svg          | 594:21255 | 검토용 비활성 메뉴 20×20      |

SVG는 원본 바이트를 보존한다. worldcup-intro는 원본 2172×724를 1152×384로 줄였다. 지도·월드컵 nav의 SVG는 mask로 원본 path를
유지하고 Rail/Item 설명(`460:905`)의 text/tertiary·선택 text/brand 상태 색을 적용한다.
기존 공통 Icon 컴포넌트의 색상 API를 변경하지 않는다.

## 지도 탐색 자산

Figma `187:273` Map/Label, `490:2113` Map/Apartment Pin의 context에서 원본 SVG를 받았다. 지도 바탕 스크린샷·실제 경계는 자산으로 사용하지 않는다.

| 파일                      | 원본 노드                        | 자연 크기 / 표시                                    |
| ------------------------- | -------------------------------- | --------------------------------------------------- |
| map/label-house.svg       | 244:665 vector fill              | 86×40.6943, 기본 집 배경                            |
| map/label-selected.svg    | 272:1210 vector fill             | 88×42.6943, 흰 테두리 포함 선택 배경                |
| map/dot-1.svg ~ dot-5.svg | 244:671, 272:1185/1193/1201/1209 | 8×8, 급지별 중심 점                                 |
| map/apartment-white.svg   | 490:2102, Icon/16/Apartment      | 16×16, 28×28 몸통 안 원본 흰 아이콘                 |
| map/pin-tail.svg          | 490:2104                         | 12.4142×6.20711, 원본 inset을 10×5 꼬리 slot에 적용 |

root width/height와 path를 보존한다. `MapSurface`의 해당 slot에서 사용하며 temporary URL은 저장하지 않는다. hover 점은 원본을 담은 wrapper를 1.25배 확대한다. 공통 GradeChip/Card·지도 컨트롤·레일 자산은 기존 것을 재사용한다.

## 검색 결과 자산

`icons/search-apartment.svg`는 Figma Search/Result Row `595:6566`의 원본16×16 단지 아이콘이다. 검색 인스턴스는 text/tertiary (#9AA0A8) override를 사용하므로 text/primary 기본 `apartment-16.svg`와 구분한다. 원본 width/height를 유지하고 30×20 슬롯의 가운데에 놓는다. 검색창 search-field/close-field와 GradeChip은 기존 공통 자산·토큰을 재사용한다.

## 월드컵 새 창 자산

`worldcup/type-*.svg` 6개와 `worldcup/result-*.svg` 4개는 12/24 핸드오프 `월드컵-에셋.zip`의 원본이다. `type-*`은 60판 결과의 유형 그림이며 화면에 218×188, 저장하는 이미지에도 같은 파일을 쓴다. `type-location.svg`는 처음 설명 3단계에 176×152로도 쓴다. `result-*`(같은 쪽·둘 다·다른 쪽·없음)은 30판 결과와 60판 유형 없음의 큰 집이며 176×206이다. 집·폭죽·빵빠레·설명 지도는 조각마다 움직여야 해서 같은 원본의 좌표와 색을 `src/features/worldcup/window/`의 `house.tsx`·`art.tsx`·`art-data.ts`에 옮겼다.

## 급지 기준 자산

| 파일                  | Figma node                 | 용도                        |
| --------------------- | -------------------------- | --------------------------- |
| icons/basis-price.svg | 914:2554, Icon/Basis/Price | 14×14, 초기 급지(표) 아이콘 |
| icons/basis-vote.svg  | 914:2547, Icon/Basis/Vote  | 14×14, 민심 급지 아이콘     |

export의 프레임 배경만 빼고 path·viewBox는 그대로 두었다. 스위치(20)·라벨 칩(12)·상세 칩(14)·마우스 카드 줄(16)에서 CSS mask로 써 색을 각 위치의 글자색으로 정한다. 급지 카드(16)도 같은 자산을 쓴다. 상태 카드의 초기 아이콘은 같은 원본의 16×16 export `src/features/map-status/assets/basis-initial.svg`다. 토스트 아이콘(934:4949)은 `src/features/map-basis/assets/basis-swap.svg`에 있다.
