import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { LiveExplorationPage } from './live-page';
import { MapApiError, createMapApi } from './api/client';
import {
  cityRecord,
  detailRecord,
  pinRecord,
  zoneRecord,
} from './api/test-data';
import { parseCities, parseZoneDetail, parseZones } from './api/validation';
import { readCachedCities, writeCachedCities } from './api/city-cache';
import { FixtureMapAdapter } from './fixture-adapter';
import type { MapStatusCardProps } from './map-status-slot';
import { mapStatusFixture } from '../map-status/map-status-card.fixture';
import { stubViewport } from '../../test/viewport';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function StatusProbe({ basis, phase, data, onRetry }: MapStatusCardProps) {
  return (
    <button data-testid="status-probe" onClick={onRetry}>
      {basis} {phase} {data?.initialTierZoneCount}
    </button>
  );
}
function mount(
  api: ReturnType<typeof createMapApi>,
  map = new FixtureMapAdapter(),
  mapStatusRenderer?: typeof StatusProbe,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <LiveExplorationPage
        api={api}
        createAdapter={() => map}
        mapStatusRenderer={mapStatusRenderer}
      />
    </QueryClientProvider>,
  );
  return queryClient;
}
describe('live exploration route', () => {
  it('mounts the map from the cached catalog on reload, then refreshes it', async () => {
    writeCachedCities(parseCities([cityRecord]));
    let resolve: (cities: ReturnType<typeof parseCities>) => void = () => {};
    const api = {
      ...createMapApi(),
      cities: vi.fn(
        () =>
          new Promise<ReturnType<typeof parseCities>>((r) => {
            resolve = r;
          }),
      ),
    };
    mount(api);
    // First render already shows the map, with no full-page loading card.
    expect(
      screen.getByRole('button', { name: '구 예시구' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('서비스 지역을 불러오고 있어요.'),
    ).not.toBeInTheDocument();
    expect(api.cities).toHaveBeenCalledTimes(1);
    await act(async () => resolve(parseCities([cityRecord])));
    expect(screen.getByRole('button', { name: '구 예시구' })).toBeVisible();
  });
  it('remembers a loaded catalog and forgets an empty one', async () => {
    const api = {
      ...createMapApi(),
      cities: vi.fn().mockResolvedValue(parseCities([cityRecord])),
    };
    const client = mount(api);
    await screen.findByRole('button', { name: '구 예시구' });
    expect(readCachedCities()).toEqual(parseCities([cityRecord]));
    api.cities.mockResolvedValue([]);
    await act(async () => {
      await client.refetchQueries({ queryKey: ['map', 'cities'] });
    });
    await screen.findByText('현재 서비스 지역이 없어요.');
    expect(readCachedCities()).toBeUndefined();
  });
  it('passes the last good snapshot through refresh failure and retries only status', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.classList.contains('shell-map-slot')
          ? new DOMRect(64, 0, 1216, 720)
          : new DOMRect();
      },
    );
    const status = {
      zoneCount: 6,
      initialTierZoneCount: 5,
      missingInitialTierZoneCount: 1,
      voteBasedZoneCount: 2,
      collectingZoneCount: 4,
      initialGradeCounts: [0, 2, 1, 1, 1].map((count, index) => ({
        grade: index + 1,
        count,
      })),
      validVoteCount: 95,
      participantCount: 21,
      lastCompletedAt: null,
      nextScheduledAt: null,
    };
    const path = '/api/v1/map/status';
    const request = vi.fn(async (url: string) =>
      Response.json(url === path ? status : { items: [] }),
    );
    vi.stubGlobal('fetch', request);
    const cities = vi.fn(async () => parseCities([cityRecord]));
    const client = mount({ ...createMapApi(), cities }, undefined, StatusProbe);
    const probe = await screen.findByTestId('status-probe');
    await waitFor(() => expect(probe).toHaveTextContent('initial ready 5'));

    const requestsBeforeRefresh = request.mock.calls.length;
    let failRefresh!: (response: Response) => void;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          failRefresh = resolve;
        }),
    );
    act(() => {
      void client.refetchQueries({ queryKey: ['map', 'status'] });
    });
    await waitFor(() =>
      expect(probe).toHaveTextContent('initial refreshing 5'),
    );
    failRefresh(Response.json({}, { status: 404 }));
    await waitFor(() =>
      expect(probe).toHaveTextContent('initial refresh-error 5'),
    );

    let finishRetry!: (response: Response) => void;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRetry = resolve;
        }),
    );
    fireEvent.click(probe);
    fireEvent.click(probe);
    expect(request.mock.calls.slice(requestsBeforeRefresh)).toEqual([
      [path, expect.objectContaining({ method: 'GET' })],
      [
        path,
        expect.objectContaining({
          method: 'GET',
          signal: expect.objectContaining({ aborted: false }),
        }),
      ],
    ]);
    await waitFor(() =>
      expect(probe).toHaveTextContent('initial refreshing 5'),
    );
    finishRetry(
      Response.json({
        ...status,
        initialTierZoneCount: 4,
        missingInitialTierZoneCount: 2,
        initialGradeCounts: status.initialGradeCounts.map((entry) =>
          entry.grade === 2 ? { ...entry, count: 1 } : entry,
        ),
      }),
    );
    await waitFor(() => expect(probe).toHaveTextContent('initial ready 4'));
    expect(cities).toHaveBeenCalledOnce();
  });

  it('asks for the status once in the mobile layout as well', async () => {
    stubViewport(390, 844);
    const request = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('/map/status')
        ? Response.json(mapStatusFixture)
        : Response.json({ items: [] }),
    );
    vi.stubGlobal('fetch', request);
    mount(
      { ...createMapApi(), cities: async () => parseCities([cityRecord]) },
      undefined,
      StatusProbe,
    );
    const probe = await screen.findByTestId('status-probe');
    await waitFor(() => expect(probe).toHaveTextContent('initial ready 5'));
    fireEvent.click(screen.getByRole('radio', { name: '민심 급지' }));
    expect(probe).toHaveTextContent('vote ready 5');
    expect(
      request.mock.calls.filter(([url]) => String(url).endsWith('/map/status')),
    ).toHaveLength(1);
  });

  it('offers initial failure retry and never falls back to example data', async () => {
    const api = {
      ...createMapApi(),
      cities: vi.fn().mockRejectedValue(new Error('offline')),
    };
    mount(api);
    await screen.findByText('지도 데이터를 불러오지 못했어요.');
    expect(
      screen.queryByRole('button', { name: '구 강남구' }),
    ).not.toBeInTheDocument();
    api.cities.mockResolvedValue(parseCities([cityRecord]));
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await screen.findByRole('button', { name: '구 예시구' });
  });
  it('requests the measured viewport and renders actual zone results', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 800,
      width: 1000,
      height: 800,
      toJSON() {},
    });
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
      zones: vi.fn(async () => parseZones([zoneRecord])),
    };
    const map = new FixtureMapAdapter();
    map.center({ lat: 37.5, lng: 127 }, 13);
    mount(api, map);
    // First labels wait for mount, the 200ms viewport timer, the request and
    // the render; under a loaded parallel run that can pass the default 1s.
    await screen.findByRole(
      'button',
      { name: '권역 예시권역' },
      { timeout: 3000 },
    );
    await waitFor(() => expect(api.zones).toHaveBeenCalled());
    const args = api.zones.mock.calls as unknown as [
      import('./api/contracts').MapBounds,
      AbortSignal,
    ][];
    expect(args[0]![0].west).toBeLessThan(127);
    expect(args[0]![0].east).toBeGreaterThan(127);
    expect(args[0]![1]).toBeInstanceOf(AbortSignal);
  });
  it('distinguishes an empty service catalog from a request failure', async () => {
    mount({ ...createMapApi(), cities: async () => [] });
    await screen.findByText('현재 서비스 지역이 없어요.');
    expect(
      screen.queryByRole('region', { name: '검토용 지도' }),
    ).not.toBeInTheDocument();
  });
  it('keeps the mounted map when background city refresh fails', async () => {
    const api = {
      ...createMapApi(),
      cities: vi.fn().mockResolvedValue(parseCities([cityRecord])),
    };
    const client = mount(api);
    await screen.findByRole('button', { name: '구 예시구' });
    api.cities.mockRejectedValue(new Error('offline'));
    await act(async () => {
      await client.refetchQueries({ queryKey: ['map', 'cities'] });
    });
    expect(screen.getByRole('button', { name: '구 예시구' })).toBeVisible();
    expect(
      await screen.findByText('서비스 지역 갱신에 실패했어요.'),
    ).toBeVisible();
  });
  it('does not replace the current viewport with a late previous viewport response', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 800,
      width: 1000,
      height: 800,
      toJSON() {},
    });
    let resolve!: (value: ReturnType<typeof parseZones>) => void;
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
      zones: vi
        .fn()
        .mockImplementationOnce(
          () =>
            new Promise((done) => {
              resolve = done;
            }),
        )
        .mockResolvedValue(
          parseZones([
            {
              ...zoneRecord,
              id: 'zone-b',
              name: '새권역',
              center: { longitude: 128, latitude: 37.5 },
            },
          ]),
        ),
    };
    const map = new FixtureMapAdapter();
    map.center({ lat: 37.5, lng: 127 }, 13);
    mount(api, map);
    await waitFor(() => expect(api.zones).toHaveBeenCalledTimes(1));
    act(() => map.center({ lat: 37.5, lng: 128 }, 13));
    await screen.findByRole('button', { name: '권역 새권역' });
    await act(async () => {
      resolve(parseZones([zoneRecord]));
    });
    expect(screen.getByRole('button', { name: '권역 새권역' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '권역 예시권역' }),
    ).not.toBeInTheDocument();
  });
  it('keeps current zone and pin labels while the next viewport loads', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 800,
      width: 1000,
      height: 800,
      toJSON() {},
    });
    const pending = () => new Promise<never>(() => {});
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
      zones: vi
        .fn()
        .mockResolvedValueOnce(parseZones([zoneRecord]))
        .mockImplementation(pending),
      complexes: vi
        .fn()
        .mockResolvedValueOnce([
          { ...pinRecord, location: { longitude: 127.002, latitude: 37.499 } },
        ])
        .mockImplementation(pending),
    };
    const map = new FixtureMapAdapter();
    map.center({ lat: 37.5, lng: 127 }, 15);
    mount(api, map);
    // First labels wait for mount, the 200ms viewport timer, the request and
    // the render; under a loaded parallel run that can pass the default 1s.
    await screen.findByRole(
      'button',
      { name: '권역 예시권역' },
      { timeout: 3000 },
    );
    await screen.findByRole('button', { name: /^지도 단지 / });
    // A small pan: a new viewport and a new request that has not answered yet.
    act(() => map.pan({ x: 20, y: 0 }));
    // The next request also goes out only after the 200ms viewport timer.
    await waitFor(() => expect(api.zones).toHaveBeenCalledTimes(2), {
      timeout: 3000,
    });
    await waitFor(() => expect(api.complexes).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: '권역 예시권역' })).toBeVisible();
    expect(screen.getByRole('button', { name: /^지도 단지 / })).toBeVisible();
  });
  it('drops zone labels below the zone level even while a request is pending', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 800,
      width: 1000,
      height: 800,
      toJSON() {},
    });
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
      zones: vi.fn(async () => parseZones([zoneRecord])),
    };
    const map = new FixtureMapAdapter();
    map.center({ lat: 37.5, lng: 127 }, 13);
    mount(api, map);
    // First labels wait for mount, the 200ms viewport timer, the request and
    // the render; under a loaded parallel run that can pass the default 1s.
    await screen.findByRole(
      'button',
      { name: '권역 예시권역' },
      { timeout: 3000 },
    );
    act(() => map.center({ lat: 37.5, lng: 127 }, 12));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: '권역 예시권역' }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: '구 예시구' })).toBeVisible();
  });
  describe('구→권역 first entry (사용자 결정 B)', () => {
    function crossToZoneLevel(zones: ReturnType<typeof createMapApi>['zones']) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 1000,
        bottom: 800,
        width: 1000,
        height: 800,
        toJSON() {},
      });
      const api = {
        ...createMapApi(),
        cities: async () => parseCities([cityRecord]),
        zones,
      };
      const map = new FixtureMapAdapter();
      map.center({ lat: 37.5, lng: 127 }, 12);
      mount(api, map);
      return { api, map };
    }
    it('keeps the 구 labels until the first zones response, then swaps', async () => {
      let resolve!: (value: ReturnType<typeof parseZones>) => void;
      const zones = vi.fn(
        () =>
          new Promise<ReturnType<typeof parseZones>>((done) => {
            resolve = done;
          }),
      );
      const { map } = crossToZoneLevel(zones);
      await screen.findByRole('button', { name: '구 예시구' });
      act(() => map.center({ lat: 37.5, lng: 127 }, 13));
      await waitFor(() => expect(zones).toHaveBeenCalled());
      expect(screen.getByRole('button', { name: '구 예시구' })).toBeVisible();
      expect(
        screen.queryByRole('button', { name: /^권역 / }),
      ).not.toBeInTheDocument();
      await act(async () => {
        resolve(parseZones([zoneRecord]));
      });
      expect(
        await screen.findByRole('button', { name: '권역 예시권역' }),
      ).toBeVisible();
      expect(
        screen.queryByRole('button', { name: '구 예시구' }),
      ).not.toBeInTheDocument();
    });
    it('drops the 구 labels when the zones request fails', async () => {
      const zones = vi.fn(async () => {
        throw new MapApiError(404);
      });
      const { map } = crossToZoneLevel(zones);
      await screen.findByRole('button', { name: '구 예시구' });
      act(() => map.center({ lat: 37.5, lng: 127 }, 13));
      // A 4xx is not retried, so the failure settles at once. waitFor's
      // default 1s is shorter than the 1.5s hold timer, so the labels must
      // drop through the failure path, not the hold timeout.
      await waitFor(() =>
        expect(
          screen.queryByRole('button', { name: '구 예시구' }),
        ).not.toBeInTheDocument(),
      );
      expect(zones).toHaveBeenCalledTimes(1);
    });
    it('drops the 구 labels after the hold timeout', async () => {
      const zones = vi.fn(() => new Promise<never>(() => {}));
      const { map } = crossToZoneLevel(zones);
      await screen.findByRole('button', { name: '구 예시구' });
      act(() => map.center({ lat: 37.5, lng: 127 }, 13));
      await waitFor(() => expect(zones).toHaveBeenCalled());
      expect(screen.getByRole('button', { name: '구 예시구' })).toBeVisible();
      await waitFor(
        () =>
          expect(
            screen.queryByRole('button', { name: '구 예시구' }),
          ).not.toBeInTheDocument(),
        { timeout: 3000 },
      );
    });
  });
  it('switches labels, detail and status card to the vote basis without refetching status', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.classList.contains('map-basis-switch')
          ? new DOMRect(0, 0, 160, 44)
          : new DOMRect(0, 0, 1000, 800);
      },
    );
    const status = {
      zoneCount: 2,
      initialTierZoneCount: 2,
      missingInitialTierZoneCount: 0,
      voteBasedZoneCount: 1,
      collectingZoneCount: 1,
      initialGradeCounts: [1, 2, 3, 4, 5].map((grade) => ({
        grade,
        count: 0,
      })),
      validVoteCount: 60,
      participantCount: 12,
      lastCompletedAt: null,
      nextScheduledAt: null,
    };
    const request = vi.fn(async () => Response.json(status));
    vi.stubGlobal('fetch', request);
    const voted = {
      ...zoneRecord,
      id: 'zone-v',
      name: '투표권역',
      center: { longitude: 127.03, latitude: 37.5 },
      voteTier: 1.4,
      rankingBasis: 'VOTE',
      voteRank: 3,
      voteRankTotal: 91,
    };
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
      zones: vi.fn(async () => parseZones([zoneRecord, voted])),
      zone: vi.fn(async (id: string) =>
        parseZoneDetail({
          ...detailRecord,
          zone: id === 'zone-v' ? voted : zoneRecord,
          complexes: [],
        }),
      ),
    };
    const map = new FixtureMapAdapter();
    map.center({ lat: 37.5, lng: 127.015 }, 13);
    mount(api, map, StatusProbe);
    // First labels wait for mount, the 200ms viewport timer, the request and
    // the render; under a loaded parallel run that can pass the default 1s.
    await screen.findByRole(
      'button',
      { name: '권역 투표권역' },
      { timeout: 3000 },
    );
    const probe = await screen.findByTestId('status-probe');
    await waitFor(() => expect(probe).toHaveTextContent('initial ready'));
    expect(screen.getAllByLabelText('초기 급지 2.1')).toHaveLength(2);
    const statusRequests = request.mock.calls.length;

    fireEvent.click(screen.getByRole('radio', { name: '민심 급지' }));
    expect(screen.getByRole('radio', { name: '민심 급지' })).toBeChecked();
    expect(screen.getByLabelText('민심 급지 1.4')).toBeVisible();
    expect(screen.getByLabelText('민심 급지 모으는 중')).toHaveTextContent('—');
    expect(screen.queryByLabelText('초기 급지 2.1')).not.toBeInTheDocument();
    expect(probe).toHaveTextContent('vote ready');
    expect(
      screen.getByText('민심 급지를 보고 있어요', { exact: false }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '권역 투표권역' }));
    const card = () => document.querySelector('.ui-grade-card');
    expect(card()).toHaveTextContent('민심 급지1.4급지가 나온 91곳 중 3위');
    await waitFor(() =>
      expect(api.zone).toHaveBeenCalledWith('zone-v', expect.anything()),
    );
    expect(screen.getByText('투표 점수가 높은 순이에요.')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '권역 예시권역' }));
    await waitFor(() =>
      expect(card()).toHaveTextContent(
        '민심 급지모으는 중표가 더 모이면 급지가 나와요',
      ),
    );
    expect(card()).not.toHaveAttribute('data-grade');
    expect(
      screen.getByText('넓이당 가격이 높은 순이에요.', { exact: true }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: '초기 급지' }));
    expect(card()).toHaveTextContent('초기 급지2.110곳 중 2위');
    expect(probe).toHaveTextContent('initial ready');
    // The status query key has no basis; switching never refetches it.
    expect(request).toHaveBeenCalledTimes(statusRequests);
  });

  it('opens the worldcup from the vote entry beside the status card', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.classList.contains('map-basis-switch')
          ? new DOMRect(0, 0, 160, 44)
          : new DOMRect(0, 0, 1000, 800);
      },
    );
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    // jsdom has no modal dialog support.
    const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
    dialog.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    dialog.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    onTestFinished(() => {
      delete dialog.showModal;
      delete dialog.close;
    });
    function VoteProbe({ onVote }: MapStatusCardProps) {
      return (
        <button onClick={(event) => onVote?.(event.currentTarget)}>
          투표 탐침
        </button>
      );
    }
    mount(
      { ...createMapApi(), cities: async () => parseCities([cityRecord]) },
      undefined,
      VoteProbe,
    );
    fireEvent.click(await screen.findByRole('button', { name: '투표 탐침' }));
    expect(await screen.findByRole('dialog')).toBeVisible();
  });

  it('opens the worldcup once for a start link and stays closed after it', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    // jsdom has no modal dialog support.
    const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
    dialog.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    dialog.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    onTestFinished(() => {
      delete dialog.showModal;
      delete dialog.close;
    });
    const queryClient = new QueryClient();
    const map = new FixtureMapAdapter();
    const onWorldcupStarted = vi.fn();
    const api = {
      ...createMapApi(),
      cities: async () => parseCities([cityRecord]),
    };
    // Effects run twice, as in the development build.
    const page = (startWorldcup: boolean) => (
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <LiveExplorationPage
            api={api}
            createAdapter={() => map}
            startWorldcup={startWorldcup}
            onWorldcupStarted={onWorldcupStarted}
          />
        </QueryClientProvider>
      </StrictMode>
    );
    const { rerender } = render(page(true));
    // The address keeps its value until there is a worldcup to show.
    expect(onWorldcupStarted).not.toHaveBeenCalled();
    expect(await screen.findAllByRole('dialog')).toHaveLength(1);
    expect(onWorldcupStarted).toHaveBeenCalled();
    rerender(page(false));
    fireEvent.click(screen.getByRole('button', { name: '월드컵 닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(page(false));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
