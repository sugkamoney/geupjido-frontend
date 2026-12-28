import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Button, useDelayedFlag } from '../../../components/ui';
import type { HistoryPage } from '../api/contracts';
import { companionParticle } from '../model';
import { useResult } from '../results/use-result';
import type { WorldcupSource } from '../source';
import { useHeadingFocus } from '../use-heading-focus';
import { RecordList } from './record-list';
import { ZoneMap, type MapZone } from './zone-map';

type Request = { zone?: MapZone; page: number };
/** What the list shows. Without a `page` its request failed. */
type Shown = { request: Request; page?: HistoryPage };

/**
 * Reads one page at a time and keeps the last one until the next is here. A new
 * `revision` reads the same page again; if that fails, the old one stays.
 */
function useHistory(api: WorldcupSource['api'], revision?: string) {
  const [request, ask] = useState<Request>({ page: 1 });
  const [shown, setShown] = useState<Shown>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.history(request.page, request.zone?.id, signal).then(
      (page) => {
        if (!signal.aborted) setShown({ request, page });
      },
      () => {
        if (!signal.aborted)
          setShown((now) => (now?.request === request ? now : { request }));
      },
    );
    return () => controller.abort();
  }, [api, request, revision]);
  return { request, ask, shown, loading: shown?.request !== request };
}
const never = () => Promise.resolve(false);
function useMap(source: WorldcupSource, revision?: string) {
  const [counts, retryCounts] = useResult(
    useCallback((signal) => source.api.selectionMap(signal), [source]),
    never,
    revision,
  );
  const [outlines, retryOutlines] = useResult(
    useCallback(() => source.outlines(), [source]),
    never,
  );
  const failed = counts.status === 'failed' || outlines.status === 'failed';
  return {
    selections: counts.value,
    outlines: outlines.value,
    failed,
    loading: !failed && !(counts.value && outlines.value),
    retry: () => {
      if (counts.status === 'failed') retryCounts();
      if (outlines.status === 'failed') retryOutlines();
    },
  };
}
function Turn({
  label,
  path,
  stopped,
  onClick,
}: {
  label: string;
  path: string;
  stopped: boolean;
  onClick: () => void;
}) {
  return (
    // Not `disabled`: the button that reached the last page keeps the focus.
    <button
      type="button"
      aria-label={label}
      aria-disabled={stopped}
      onClick={() => {
        if (!stopped) onClick();
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
}
function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <>
      <p role="alert">{text}</p>
      <Button variant="Subtle" onClick={onRetry}>
        다시 시도
      </Button>
    </>
  );
}
/**
 * Keeps what the visitor looks at in its place while the list under it changes.
 * `zone` and `page` are the ones on screen.
 */
function useSteadyScroll(
  active: boolean,
  zone: string | undefined,
  page: HistoryPage | undefined,
) {
  const root = useRef<HTMLDivElement>(null);
  /** Where the visitor scrolled to, which a shorter list would change. */
  const at = useRef(0);
  const kept = useRef<{ zone?: string; width: number; height: number }>({
    width: 0,
    height: 0,
  });
  useLayoutEffect(() => {
    const scroller = root.current;
    const rounds = scroller?.querySelector<HTMLElement>('.wcs-history');
    if (!active || !scroller || !rounds) return;
    // The page turns stay under the tallest page of this list so far.
    const list = rounds.querySelector<HTMLElement>('.wcs-page');
    const same = kept.current.zone === zone;
    if (list) {
      list.style.minHeight = '';
      const width = list.offsetWidth;
      const tallest =
        same && kept.current.width === width ? kept.current.height : 0;
      const height = Math.max(tallest, list.offsetHeight);
      list.style.minHeight = `${height}px`;
      kept.current = { zone, width, height };
    } else if (!same) kept.current = { zone, width: 0, height: 0 };
    const margin = parseFloat(getComputedStyle(scroller).paddingTop) || 0;
    const title =
      rounds.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop -
      margin;
    // The records of another zone start at their title.
    const target = same ? at.current : Math.min(at.current, title);
    rounds.style.minHeight = '';
    const missing = target + scroller.clientHeight - scroller.scrollHeight;
    if (missing > 0)
      rounds.style.minHeight = `${rounds.offsetHeight + missing}px`;
    scroller.scrollTop = target;
    at.current = target;
  }, [active, zone, page]);
  const onScroll = () => {
    at.current = root.current!.scrollTop;
  };
  return { root, onScroll };
}
/**
 * Every pick so far, as rounds and as zones. It fills what it is in and reads
 * both halves itself. `split` has the rounds on the left and the map on the
 * right; `tall` has the map above the rounds, two beside each other; `stack`
 * is a page of a phone that scrolls from the map down to the rounds.
 */
export function SelectionMap({
  source,
  layout = 'split',
  onBack,
  onContinue,
  canContinue,
  revision,
}: {
  source: WorldcupSource;
  layout?: 'split' | 'tall' | 'stack';
  /** Returns to my record. Without it there is no button. */
  onBack?: () => void;
  /** Goes back to the play. Without it there is no button. */
  onContinue?: () => void;
  /** False when today has no rounds left. */
  canContinue: boolean;
  /** A new value reads the picks again behind the zone and page on screen. */
  revision?: string;
}) {
  const map = useMap(source, revision);
  const { request, ask, shown, loading } = useHistory(source.api, revision);
  const slowRecords = useDelayedFlag(loading);
  const slowMap = useDelayedFlag(map.loading);
  const zone = shown?.request.zone;
  const page = shown?.page;
  const stack = layout === 'stack';
  const { root, onScroll } = useSteadyScroll(stack, zone?.id, page);
  useHeadingFocus(
    root,
    [
      zone?.id,
      page?.page,
      // A new pick pushes the last record, maybe the focused one, off the page.
      page?.items[0]?.selectedAt,
      loading,
      map.failed,
      map.loading,
    ].join(),
  );
  const open = (next: MapZone) => ask({ zone: next, page: 1 });
  // Quick presses add up, but only on the list that is on screen.
  const turning = request.zone?.id === zone?.id;
  const turn = (step: number) => {
    const next = request.page + step;
    if (turning && next >= 1 && next <= page!.totalPages)
      ask({ zone, page: next });
  };
  const total =
    zone &&
    map.selections?.find((item) => item.zoneId === zone.id)?.comparisonCount;
  const pages = !!page?.totalCount && (
    <div className="wcs-pages">
      <Turn
        label="이전"
        path="M12.5 4.5L7 10L12.5 15.5"
        stopped={page.page <= 1}
        onClick={() => turn(-1)}
      />
      <span>{`${page.page} / ${page.totalPages}`}</span>
      <Turn
        label="다음"
        path="M7.5 4.5L13 10L7.5 15.5"
        stopped={page.page >= page.totalPages}
        onClick={() => turn(1)}
      />
    </div>
  );
  const rounds = (
    <section key="rounds" className="wcs-history" aria-label="비교 기록">
      <div className="wcs-head" aria-live="polite">
        <h3>
          {zone ? `${zone.name} 기록` : '비교 기록'}
          {page && ' '}
          {page && <span>{total ?? page.totalCount}</span>}
        </h3>
        <p>
          {zone
            ? `${zone.name}${companionParticle(zone.name)} 다른 권역을 비교한 판만 보여요`
            : '최근 100판까지 보여요'}
        </p>
      </div>
      {zone && (
        <button
          type="button"
          className="wcs-all"
          onClick={() => ask({ page: 1 })}
        >
          전체 기록 보기
        </button>
      )}
      {!stack && pages}
      {page?.totalCount ? (
        <div className="wcs-page" data-slow={slowRecords} aria-busy={loading}>
          <RecordList items={page.items} zoneId={zone?.id} onOpen={open} />
        </div>
      ) : page ? (
        <p className="wcs-empty">
          {zone
            ? '다른 권역 단지와 비교하면 여기에 쌓여요'
            : '월드컵에서 단지를 고르면 여기에 쌓여요'}
        </p>
      ) : (
        <div className="wcs-message">
          {loading ? (
            <p role="status">{slowRecords && '기록을 불러오고 있어요.'}</p>
          ) : (
            <Failed
              text="기록을 불러오지 못했어요."
              onRetry={() => ask({ ...request })}
            />
          )}
        </div>
      )}
      {stack && pages}
      {onContinue && (
        <button
          type="button"
          className="wcs-continue"
          disabled={!canContinue}
          onClick={onContinue}
        >
          {canContinue ? '비교 계속하기' : '내일 다시 할 수 있어요'}
        </button>
      )}
    </section>
  );
  const zones = (
    <Fragment key="zones">
      <h2 id="worldcup-title" tabIndex={-1}>
        내 선택 지도
      </h2>
      {map.selections && map.outlines ? (
        <ZoneMap
          outlines={map.outlines}
          selections={map.selections}
          selected={request.zone}
          onSelect={open}
        />
      ) : (
        <div className="wcs-message wcs-message-map">
          {map.failed ? (
            <Failed text="지도를 불러오지 못했어요." onRetry={map.retry} />
          ) : (
            <p role="status">{slowMap && '지도를 불러오고 있어요.'}</p>
          )}
        </div>
      )}
    </Fragment>
  );
  return (
    <div
      ref={root}
      className="wcs"
      data-layout={layout}
      onScroll={stack ? onScroll : undefined}
      onKeyDown={(event) => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' '))
          event.preventDefault();
      }}
    >
      {onBack && (
        <button
          type="button"
          className="wcs-back"
          aria-label="내 기록으로 돌아가기"
          onClick={onBack}
        >
          <img src="/assets/icons/back.svg" width={24} height={24} alt="" />
        </button>
      )}
      {/* Moved and not drawn again when a tablet turns, so the focus stays. */}
      {layout === 'split' ? [rounds, zones] : [zones, rounds]}
    </div>
  );
}
