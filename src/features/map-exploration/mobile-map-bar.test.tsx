import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubViewport } from '../../test/viewport';
import type { MapBasis } from '../map-basis/model';
import { MapStatusCard } from '../map-status/map-status-card';
import { mapStatusFixture } from '../map-status/map-status-card.fixture';
import { MobileMapBar } from './mobile-map-bar';

function Page({ onBasisChange }: { onBasisChange: (basis: MapBasis) => void }) {
  const [basis, setBasis] = useState<MapBasis>('initial');
  return (
    <MobileMapBar
      basis={basis}
      onBasisChange={(next) => {
        onBasisChange(next);
        setBasis(next);
      }}
      statusRenderer={MapStatusCard}
    />
  );
}
function start(response: () => Response) {
  const request = vi.fn(async () => response());
  vi.stubGlobal('fetch', request);
  const onBasisChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page onBasisChange={onBasisChange} />
    </QueryClientProvider>,
  );
  return { request, onBasisChange, user: userEvent.setup() };
}
const chip = () => screen.getByRole('button', { name: /지도 상태$/ });
const native = HTMLDialogElement.prototype;
beforeEach(() => {
  stubViewport(390, 844);
  // jsdom has no modal dialogs.
  native.showModal = function () {
    this.open = true;
  };
  native.close = function () {
    this.open = false;
  };
});
afterEach(async () => {
  cleanup();
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
  vi.unstubAllGlobals();
  Reflect.deleteProperty(native, 'showModal');
  Reflect.deleteProperty(native, 'close');
});

it('changes the basis and announces it', async () => {
  const { user, onBasisChange } = start(() => Response.json(mapStatusFixture));
  expect(screen.getByRole('radio', { name: '초기 급지' })).toBeChecked();
  expect(screen.queryByText('초기 급지를 보고 있어요')).toBeNull();
  await user.click(screen.getByRole('radio', { name: '민심 급지' }));
  expect(onBasisChange).toHaveBeenCalledExactlyOnceWith('vote');
  expect(screen.getByText('민심 급지를 보고 있어요')).toBeVisible();
  expect(chip()).toHaveTextContent(/^민심 급지$/);
});

it('opens what the desktop card opens in a sheet, without another request', async () => {
  const { user, request } = start(() => Response.json(mapStatusFixture));
  await user.click(screen.getByRole('radio', { name: '민심 급지' }));
  await user.click(chip());
  const sheet = screen.getByRole('dialog', { name: '민심 급지 상태' });
  await waitFor(() => expect(sheet).toHaveTextContent('참여한 사람21명'));
  expect(sheet).toHaveTextContent('모인 표95표');
  expect(sheet).toHaveTextContent('다음 업데이트');
  expect(within(sheet).queryByRole('listitem')).toBeNull();
  expect(request).toHaveBeenCalledOnce();
  // The sheet closes itself; the desktop card closes for a press outside.
  await user.click(within(sheet).getByRole('heading'));
  expect(sheet).toBeVisible();
  await user.click(sheet);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('says that the status failed and loads it again from the sheet', async () => {
  let ok = false;
  const { user } = start(() =>
    ok ? Response.json(mapStatusFixture) : Response.json({}, { status: 404 }),
  );
  await waitFor(() => expect(chip()).toHaveTextContent('불러오지 못했어요'));
  await user.click(chip());
  ok = true;
  const sheet = screen.getByRole('dialog', { name: '초기 급지 상태' });
  expect(sheet).toHaveTextContent('지도 상태를 불러오지 못했어요');
  await user.click(
    within(sheet).getByRole('button', { name: '다시 불러오기' }),
  );
  await waitFor(() =>
    expect(within(sheet).getAllByRole('listitem')).toHaveLength(5),
  );
  expect(sheet).toBeVisible();
});
