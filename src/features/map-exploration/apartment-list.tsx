import { useLayoutEffect, useRef } from 'react';
import { useLayout } from '../../components/app-shell/layout';
import { formatArea, formatPrice } from './model';
import type { Apartment } from './types';

export function ApartmentList({
  apartments,
  selected,
  onSelect,
}: {
  apartments: Apartment[];
  selected?: string;
  onSelect: (item: Apartment) => void;
}) {
  const selectedRef = useRef<HTMLButtonElement | null>(null);
  // The row pressed in this list. Its selection keeps the reader's place;
  // a map pin or a search result still brings the row to the middle.
  const pressed = useRef<string | undefined>(undefined);
  const mobile = useLayout() === 'mobile';
  const selectedRowPresent = apartments.some((item) => item.id === selected);
  useLayoutEffect(() => {
    const fromList = !!selected && pressed.current === selected;
    pressed.current = undefined;
    const row = selectedRef.current;
    // The list scrolls on a desktop, everything in the sheet on a phone.
    const list = row?.closest<HTMLElement>(
      mobile ? '.shell-detail-body' : '.shell-panel-list',
    );
    if (fromList || !row || !list?.clientHeight) return;
    list.scrollTo?.({
      top:
        list.scrollTop +
        row.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        (list.clientHeight - row.offsetHeight) / 2,
      behavior: 'instant',
    });
  }, [selected, selectedRowPresent, mobile]);
  if (!apartments.length)
    return <p className="shell-empty">이 권역에 표시할 단지가 없어요.</p>;
  return (
    <ol className="exploration-rank-list">
      {apartments.map((item, index) => (
        <li key={item.id}>
          <button
            ref={item.id === selected ? selectedRef : undefined}
            className="exploration-rank-row"
            aria-label={`목록 단지 ${item.name}`}
            aria-pressed={item.id === selected}
            data-selected={item.id === selected}
            onClick={() => {
              pressed.current = item.id;
              onSelect(item);
            }}
          >
            <span
              className="exploration-rank-number"
              data-top={
                item.live ? item.rank != null && item.rank <= 3 : index < 3
              }
            >
              {item.live ? (item.rank ?? '—') : index + 1}
            </span>
            <span className="exploration-rank-name">
              <span>{item.name}</span>
              <small>
                {item.year ? `${item.year}년 · ` : ''}
                {item.households.toLocaleString('ko-KR')}세대
                {item.live ? '' : ' · 예시'}
                {item.live && !item.point ? ' · 위치 정보 없음' : ''}
              </small>
              {item.rightsPrice && <small>분양권·입주권 거래 기준</small>}
            </span>
            <span className="exploration-rank-value">
              <span>{formatPrice(item.priceManwon)}</span>
              <small>{formatArea(item.areaM2)}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
