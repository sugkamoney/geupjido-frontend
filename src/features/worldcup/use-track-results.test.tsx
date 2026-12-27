import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { WorldcupApi } from './api/client';
import { SIXTY_RESULTS, THIRTY_RESULTS } from './fixture-results';
import { fixtureWorldcupSource } from './source';
import { useTrackResults } from './use-track-results';

afterEach(cleanup);

const setup = (api: Partial<WorldcupApi> = {}) => {
  const value: WorldcupApi = {
    ...fixtureWorldcupSource.api,
    result30: vi.fn(() => Promise.resolve(THIRTY_RESULTS.r30)),
    result60: vi.fn(() => Promise.resolve(SIXTY_RESULTS.r60)),
    ...api,
  };
  const hook = renderHook(
    ({ done, date }: { done?: number; date?: string }) =>
      useTrackResults(value, done, date),
    { initialProps: {} },
  );
  return {
    api: value,
    result: hook.result,
    to: (done?: number, date?: string) =>
      act(async () => hook.rerender({ done, date })),
  };
};

it('reads each result once, when its rounds are done', async () => {
  const { api, result, to } = setup();
  await to(29);
  expect(api.result30).not.toHaveBeenCalled();
  expect(result.current).toEqual({});
  await to(30);
  await to(30, '2026-11-20');
  await to(31);
  await to(59);
  expect(api.result30).toHaveBeenCalledOnce();
  expect(api.result60).not.toHaveBeenCalled();
  expect(result.current).toEqual({ thirty: THIRTY_RESULTS.r30 });
  await to(60, '2026-11-20');
  expect(api.result30).toHaveBeenCalledOnce();
  expect(api.result60).toHaveBeenCalledOnce();
  expect(result.current).toEqual({
    thirty: THIRTY_RESULTS.r30,
    sixty: SIXTY_RESULTS.r60,
  });
});
it('goes without a result that could not be read', async () => {
  const { api, result, to } = setup({
    result30: vi.fn(() => Promise.reject(new Error('offline'))),
  });
  await to(30);
  await to(31);
  expect(result.current).toEqual({});
  expect(api.result30).toHaveBeenCalledOnce();
});
it('drops the results of a day that is over', async () => {
  const { api, result, to } = setup();
  await to(60, '2026-11-20');
  await to(0);
  expect(result.current).toEqual({});
  await to(30, '2026-11-21');
  expect(api.result30).toHaveBeenCalledTimes(2);
  // The next day may already have its rounds, from another device.
  await to(30, '2026-11-22');
  expect(api.result30).toHaveBeenCalledTimes(3);
});
