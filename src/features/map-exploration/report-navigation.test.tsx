import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AppShellProps } from '../../components/app-shell/types';
import { ExplorationPage } from './exploration-page';
import { FixtureMapAdapter } from './fixture-adapter';
import { createMapApi } from './api/client';
import { cityData, createLiveSources } from './api/live-source';
import { cityRecord, detailRecord as baseDetail } from './api/test-data';
import {
  weeklyReportDetailFixtures,
  weeklyReportListFixtures,
} from '../weekly-report/fixtures';
import { fixtureWorldcupSource } from '../worldcup/source';

const selected = vi.fn();
vi.mock('../worldcup/worldcup-dialog', () => ({
  WorldcupDialog: ({
    origin,
    zone,
  }: {
    origin: HTMLElement;
    zone?: { name: string };
  }) => (
    <div role="dialog" aria-label="월드컵">
      {origin.textContent} · {zone?.name ?? '전체'}
    </div>
  ),
}));
vi.mock('../../components/app-shell/app-shell', async () => {
  const { useLayoutEffect, useState } = await import('react');
  return {
    AppShell({ detail, map, report }: AppShellProps) {
      const [session, setSession] = useState<AbortController>();
      useLayoutEffect(() => () => session?.abort(), [session]);
      return (
        <>
          <button onClick={() => setSession(new AbortController())}>
            리포트 열기
          </button>
          <button
            onClick={() => {
              session?.abort();
              setSession(undefined);
            }}
          >
            리포트 닫기
          </button>
          {session &&
            report?.({ signal: session.signal, onZoneSelected: selected })}
          {detail && (
            <section aria-label="권역 상세">
              <h2>{detail.title}</h2>
              {detail.content}
            </section>
          )}
          {map({
            frame: { x: 0, y: 0, width: 1000, height: 800 },
            level: 'zone',
          })}
        </>
      );
    },
  };
});

afterEach(() => {
  selected.mockClear();
  vi.unstubAllGlobals();
});

const { latest } = weeklyReportDetailFixtures;
const rising = latest.risenZones[0]!;
const city = latest.cityChanges[0]!;
const target = { lat: 37.3, lng: 127.4 };
const zoneDetail = {
  ...baseDetail,
  zone: {
    ...baseDetail.zone,
    id: rising.zoneId,
    name: '지도 상세 권역',
    center: { latitude: target.lat, longitude: target.lng },
  },
};

function start({
  live = true,
  zone = () => Response.json(zoneDetail),
}: {
  live?: boolean;
  zone?: (signal: AbortSignal) => Promise<Response> | Response;
} = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/v1/reports')
      return Response.json(weeklyReportListFixtures.PUBLISHED);
    if (url === `/api/v1/reports/${latest.reportId}`)
      return Response.json(latest);
    return zone(init!.signal!);
  });
  vi.stubGlobal('fetch', fetchMock);
  const data = cityData([{ ...cityRecord, id: city.cityId }]);
  const adapter = new FixtureMapAdapter(data.overview);
  const center = vi.spyOn(adapter, 'center');
  const fit = vi.spyOn(adapter, 'fit');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExplorationPage
        live={live}
        data={data}
        adapter={adapter}
        worldcupSource={fixtureWorldcupSource}
        source={createLiveSources(createMapApi()).source}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '리포트 열기' }));
  return { center, fetchMock, fit };
}

const risingRow = async () =>
  within(
    await screen.findByRole('region', { name: '많이 올라간 권역' }),
  ).getByRole('button', { name: new RegExp(rising.zoneName) });

it('opens the selected report zone on the map with the shared detail', async () => {
  const { center, fetchMock } = start();
  fireEvent.click(await risingRow());
  expect(
    await screen.findByRole('heading', { name: '지도 상세 권역' }),
  ).toBeVisible();
  expect(center).toHaveBeenCalledWith(target, expect.any(Number), true);
  expect(selected).toHaveBeenCalledTimes(1);
  expect(
    fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/v1/map/')),
  ).toHaveLength(1);
});

it('falls back to the detail failure state when a published zone is gone', async () => {
  const { center } = start({
    zone: () => Response.json({ code: 'ZONE_NOT_FOUND' }, { status: 404 }),
  });
  fireEvent.click(await risingRow());
  const detail = await screen.findByRole('region', { name: '권역 상세' });
  expect(
    await within(detail).findByText('권역 정보를 불러오지 못했어요.'),
  ).toBeVisible();
  expect(
    within(detail).getByRole('button', { name: '다시 불러오기' }),
  ).toBeVisible();
  expect(center).not.toHaveBeenCalled();
  expect(selected).toHaveBeenCalledTimes(1);
});

it('drops a pending zone selection when the report closes', async () => {
  let signal: AbortSignal | undefined;
  const { center } = start({
    zone: (requestSignal) => {
      signal = requestSignal;
      return new Promise(() => {});
    },
  });
  fireEvent.click(await risingRow());
  await vi.waitFor(() => expect(signal).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: '리포트 닫기' }));
  expect(signal?.aborted).toBe(true);
  expect(screen.queryByRole('region', { name: '권역 상세' })).toBeNull();
  expect(center).not.toHaveBeenCalled();
  expect(selected).not.toHaveBeenCalled();
});

it('fits a city row to its service bounds and starts the Worldcup from compare', async () => {
  const { fit } = start();
  const cities = await screen.findByRole('region', { name: '구별로 보면' });
  fireEvent.click(
    within(cities).getByRole('button', { name: new RegExp(city.cityName) }),
  );
  expect(fit).toHaveBeenCalledWith(
    expect.objectContaining({ sw: { lat: 37, lng: 126 } }),
    48,
    [12.55, 13.5],
    true,
  );
  fireEvent.click(screen.getByRole('button', { name: '비교하러 가기' }));
  expect(screen.getByRole('dialog', { name: '월드컵' })).toHaveTextContent(
    '비교하러 가기 · 전체',
  );
});

it('keeps the report slot off the fixture route', () => {
  start({ live: false });
  expect(screen.queryByRole('heading', { name: '리포트' })).toBeNull();
});
