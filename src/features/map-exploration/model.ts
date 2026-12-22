import type {
  Apartment,
  ExplorationData,
  LatLng,
  MapLabel,
  Point,
  Size,
} from './types';

export const ZONE_LEVEL = 12.5;
export function visibleLabels(
  data: ExplorationData,
  zoom: number,
  selected?: string,
  /** 구→권역 첫 진입에서 권역 응답 전까지 구 라벨만 둔다 (사용자 결정 B). */
  holdDistricts = false,
): MapLabel[] {
  const labels: MapLabel[] =
    zoom < ZONE_LEVEL || holdDistricts ? [...data.districts] : [...data.zones];
  const zone = data.zones.find((x) => x.id === selected);
  if (zone && !labels.some((x) => x.id === zone.id)) labels.push(zone);
  return labels;
}
export function visibleApartments(
  data: ExplorationData,
  zoom: number,
  selected?: string,
) {
  return [
    ...new Map(
      data.apartments
        .filter((x) => zoom >= 14.5 || x.id === selected)
        .map((x) => [x.id, x]),
    ).values(),
  ];
}
export function polygonOpacity(zoom: number) {
  return zoom < 12.5 ? 0 : 0.3 - Math.max(0, Math.min(1, zoom - 13.5)) * 0.2;
}
type Rect = { x: number; y: number; width: number; height: number };
const intersects = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;
/**
 * 라벨 이름 (디자인 1-1). 구 라벨은 시 이름을 뺀 구 이름만 쓴다
 * (`고양시 일산동구` → `일산동구`). 권역 이름과 접근성 이름·hover 카드는 그대로다.
 */
export function labelName(item: Pick<MapLabel, 'kind' | 'name'>) {
  return item.kind === 'gu' ? item.name.replace(/^\S+시\s+/, '') : item.name;
}
/**
 * 라벨 폭 = 좌우 여백 8·8 + 급지 칩 40 + 간격 4 + 이름 폭. 이름 폭은 한글·한자
 * 한 자를 11px(실제 글꼴 약 10.4px보다 넉넉함), 그 밖의 글자를 7.5px로 잡는다.
 * 최소 폭은 4글자 이름이 들어가는 104px(Figma Map/Label, 12/22)이고, 그보다 긴 이름만 늘어난다.
 */
const LABEL_CHROME = 8 + 40 + 4 + 8;
const wide = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff]/;
const textWidth = (text: string) =>
  [...text].reduce((sum, ch) => sum + (wide.test(ch) ? 11 : 7.5), 0);
export const LABEL_MIN_WIDTH = LABEL_CHROME + 4 * 11;
export function labelWidth(name: string) {
  return Math.max(LABEL_MIN_WIDTH, Math.ceil(LABEL_CHROME + textWidth(name)));
}
export const LABEL_HEIGHT = 53;
/** 집 모양 높이. Figma `label-house.svg`(86 × 40.69)와 같다. */
export const LABEL_HOUSE_HEIGHT = 40.6943;
/**
 * 폭 `width`의 집 모양 path. Figma 86px 집 모양의 왼쪽 모서리·지붕 꼭대기·오른쪽
 * 모서리를 그대로 두고 그 사이만 늘린다 (모서리 둥글기와 지붕 높이는 유지).
 */
export function labelHousePath(width: number) {
  const c = width / 2,
    r = (x: number) => +(width - x).toFixed(4),
    m = (x: number) => +(c + x).toFixed(4);
  return [
    'M0 13.2126C0 12.3151 0.5979 11.5275 1.4624 11.2862',
    `L${m(-2.1504)} 0.2944C${m(-0.7437)} -0.0981 ${m(0.7437)} -0.0981 ${m(2.1504)} 0.2944`,
    `L${r(1.4624)} 11.2862C${r(0.5979)} 11.5275 ${width} 12.3151 ${width} 13.2126`,
    `V34.6943C${width} 38.008 ${r(2.6863)} 40.6943 ${r(6)} 40.6943`,
    'H6C2.6863 40.6943 0 38.008 0 34.6943V13.2126Z',
  ].join('');
}
const labelRect = (p: Point, width: number): Rect => ({
  x: p.x - width / 2,
  y: p.y - LABEL_HEIGHT,
  width,
  height: LABEL_HEIGHT,
});
const pinRect = (p: Point): Rect => ({
  x: p.x - 14,
  y: p.y - 33,
  width: 28,
  height: 33,
});
const inView = (p: Point, s: Size) =>
  p.x >= 0 && p.y >= 0 && p.x <= s.width && p.y <= s.height;
export function layoutOverlays(
  labels: MapLabel[],
  apartments: Apartment[],
  project: (p: LatLng) => Point,
  size: Size,
  selectedZone?: string,
  selectedApartment?: string,
) {
  const reserved: Rect[] = [];
  const placedLabels = [...new Map(labels.map((x) => [x.id, x])).values()]
    .sort(
      (a, b) =>
        Number(b.id === selectedZone) - Number(a.id === selectedZone) ||
        (a.area !== undefined && b.area !== undefined
          ? b.area - a.area
          : a.id.localeCompare(b.id)),
    )
    .map((item) => {
      const name = labelName(item),
        width = labelWidth(name),
        point = project(item.point),
        rect = labelRect(point, width);
      const showLabel =
        item.id === selectedZone || !reserved.some((x) => intersects(x, rect));
      if (showLabel && inView(point, size)) reserved.push(rect);
      return { item, point, showLabel, name, width };
    })
    .filter((x) => inView(x.point, size));
  const pins = [...new Map(apartments.map((x) => [x.id, x])).values()]
    .filter((item): item is Apartment & { point: LatLng } => !!item.point)
    .map((item) => ({
      item,
      point: project(item.point),
      showName: false,
      namePlacement: 'above' as 'above' | 'below',
    }))
    .filter((x) => inView(x.point, size));
  for (const pin of pins.sort(
    (a, b) =>
      Number(b.item.id === selectedApartment) -
        Number(a.item.id === selectedApartment) ||
      b.item.households - a.item.households,
  )) {
    const fullWidth = pin.item.name.length * 12 + 16;
    const width =
      pin.item.id === selectedApartment ? fullWidth : Math.min(150, fullWidth);
    const name = {
      x: pin.point.x - width / 2,
      y: pin.point.y - 59,
      width,
      height: 22,
    };
    const covered = reserved.some((x) => intersects(x, name));
    if (pin.item.id === selectedApartment) {
      // 디자인 5-3: 선택 단지 이름표가 라벨을 가리면 핀 아래(꼬리 끝 + 4)로 옮긴다.
      pin.showName = true;
      if (covered) {
        pin.namePlacement = 'below';
        name.y = pin.point.y + 4;
      }
    } else {
      pin.showName =
        !covered &&
        !pins.some((x) => x !== pin && intersects(pinRect(x.point), name));
    }
    if (pin.showName) reserved.push(name);
  }
  return { labels: placedLabels, pins };
}
export function formatPrice(value?: number | null) {
  return value == null ? '—' : `${(value / 10000).toFixed(2)}억`;
}
export function formatArea(value?: number | null) {
  return value == null ? '—' : `${Math.round(value)}m²`;
}

/**
 * Where `권역` goes when no zone is selected: the centre of the Figma zoom-13
 * example (`594:20846`, around 압구정). Designer answer 5-4 "서울 도심";
 * whether that means this point or City Hall awaits designer confirmation.
 */
export const ZONE_LEVEL_DEFAULT_CENTER: LatLng = { lat: 37.527, lng: 127.028 };
