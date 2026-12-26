import { worldcupApi, type WorldcupApi } from './api/client';
import { browserSeen } from './seen-results';
import { loadZoneOutlines } from './selection-map/outlines';
import type { WorldcupSource } from './source';
export function createLiveWorldcupSource(
  api: WorldcupApi = worldcupApi,
): WorldcupSource {
  return {
    api,
    label: '익명 쿠키로 이어하기 · 급지·순위는 3시간마다 반영',
    seen: browserSeen,
    outlines: loadZoneOutlines,
    timeline: { visible: false, entries: [] },
  };
}
export const liveWorldcupSource = createLiveWorldcupSource();
