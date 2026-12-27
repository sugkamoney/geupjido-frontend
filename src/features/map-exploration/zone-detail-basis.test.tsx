import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  DataNote,
  RankingNote,
  ZoneGradeCard,
  ZoneGradeTile,
} from './zone-detail-basis';
import { toZone } from './api/live-source';
import { parseZones } from './api/validation';
import { zoneRecord } from './api/test-data';

it('keeps the 정보 없음 text on the detail card while the chip uses —', () => {
  const zone = toZone(parseZones([{ ...zoneRecord, initialTier: null }])[0]!);
  render(<ZoneGradeCard zone={zone} basis="initial" />);
  expect(screen.getByText('정보 없음', { exact: true })).toBeInTheDocument();
  expect(screen.queryByText('—')).not.toBeInTheDocument();
});

it('shows the initial basis icon before the card label', () => {
  const zone = toZone(parseZones([zoneRecord])[0]!);
  render(<ZoneGradeCard zone={zone} basis="initial" />);
  const title = screen.getByText('초기 급지', { exact: true });
  expect(title.firstElementChild).toHaveAttribute('data-icon', 'initial');
  expect(title.firstElementChild).toHaveAttribute('aria-hidden', 'true');
});

it('explains only the initial basis under the grade card', () => {
  const { rerender, container } = render(<DataNote basis="initial" />);
  expect(
    screen.getByText('초기 급지는 표가 모이기 전 서비스가 처음 매긴 급지예요.'),
  ).toBeInTheDocument();
  rerender(<DataNote basis="vote" />);
  expect(container).toBeEmptyDOMElement();
});

it('still reports a missing complex location on the vote basis', () => {
  const selected = {
    id: 'a',
    zoneId: 'zone-a',
    name: '예시단지',
    households: 100,
  };
  render(<DataNote basis="vote" selected={selected} />);
  expect(screen.getByRole('status')).toHaveTextContent(
    '이 단지의 위치 정보가 없어 지도를 이동할 수 없어요.',
  );
});

it('names the ranking the server used', () => {
  const zone = (rankingBasis: string) =>
    toZone(parseZones([{ ...zoneRecord, rankingBasis }])[0]!);
  const { rerender } = render(<RankingNote zone={zone('INITIAL')} />);
  expect(screen.getByText('넓이당 가격이 높은 순이에요.')).toBeInTheDocument();
  rerender(<RankingNote zone={zone('VOTE')} />);
  expect(screen.getByText('투표 점수가 높은 순이에요.')).toBeInTheDocument();
});

it.each([
  ['initial', 2.1, '2.1', '초기 급지 · 2급지10곳 중 2위'],
  ['initial', null, '—', '초기 급지초기 급지 순위 정보 없음'],
  ['vote', 2.1, '—', '민심 급지표가 더 모이면 급지가 나와요'],
] as const)('draws the %s tile of a tier %s', (basis, tier, value, text) => {
  const zone = toZone(
    parseZones([
      {
        ...zoneRecord,
        initialTier: tier,
        ...(tier === null ? { initialRank: null } : {}),
      },
    ])[0]!,
  );
  const { container } = render(<ZoneGradeTile zone={zone} basis={basis} />);
  expect(container).toHaveTextContent(value + text);
  expect(container.firstElementChild!.hasAttribute('data-grade')).toBe(
    value !== '—',
  );
  expect(container.querySelector('[data-icon]')).toHaveAttribute(
    'data-icon',
    basis,
  );
});
