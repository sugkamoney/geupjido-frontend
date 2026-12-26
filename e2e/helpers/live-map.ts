import type { Page } from '@playwright/test';
import {
  cityRecord,
  zoneRecord,
  pinRecord,
  detailRecord,
} from '../../src/features/map-exploration/api/test-data';
import { mapStatusFixture } from '../../src/features/map-status/map-status-card.fixture';
import { responseBody } from '../../src/features/ranking/api/test-data';
import {
  gameRecord,
  historyRecord,
  myRecordRecord,
  progressRecord,
  selectionMapRecord,
  sixtyRecord,
} from '../../src/features/worldcup/api/test-data';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../../src/features/weekly-report/fixtures';

export const { latest } = weeklyReportDetailFixtures;
// Point the published rows at the synthetic map catalog served below.
export const report = {
  ...latest,
  risenZones: [
    {
      ...latest.risenZones[0]!,
      zoneId: zoneRecord.id,
      zoneName: '리포트 상승 권역',
    },
  ],
  cityChanges: [{ ...latest.cityChanges[0]!, cityId: cityRecord.id }],
};

/** Answers the real map (`/`) from test data and lists what it asked for. */
export async function routes(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/')) requests.push(path);
  });
  await page.route('**/api/v1/map/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith('/cities')
        ? [cityRecord]
        : path.endsWith('/zones')
          ? [zoneRecord]
          : path.endsWith('/complexes')
            ? [pinRecord]
            : path.endsWith('/status')
              ? mapStatusFixture
              : detailRecord,
    });
  });
  await page.route('**/api/v1/reports', (route) =>
    route.fulfill({ json: weeklyReportListFixtures.PUBLISHED }),
  );
  await page.route(`**/api/v1/reports/${latest.reportId}`, (route) =>
    route.fulfill({ json: report }),
  );
  await page.route('**/api/v1/rankings/zones*', (route) =>
    route.fulfill({ json: responseBody() }),
  );
  let created = false;
  await page.route('**/api/v1/worldcup/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/timeline'))
      return route.fulfill({ json: { items: [] } });
    if (path.endsWith('/me')) return route.fulfill({ json: myRecordRecord });
    if (path.endsWith('/results/60/latest'))
      return route.fulfill({ json: sixtyRecord({ date: '2026-12-25' }) });
    if (path.endsWith('/selections/map'))
      return route.fulfill({ json: selectionMapRecord });
    if (path.endsWith('/selections/history'))
      return route.fulfill({ json: historyRecord });
    if (path.endsWith('/progress'))
      return route.fulfill({ json: progressRecord });
    if (request.method() === 'POST') {
      created = true;
      return route.fulfill({ status: 201, json: gameRecord() });
    }
    return created
      ? route.fulfill({ json: gameRecord() })
      : route.fulfill({ status: 404, json: { code: 'GAME_NOT_FOUND' } });
  });
  return requests;
}
