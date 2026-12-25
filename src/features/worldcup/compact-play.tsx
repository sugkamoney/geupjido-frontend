import { DailyProgress } from './live-data';
import { useLayoutEffect, useRef } from 'react';
import { Button, CloseButton, useDelayedFlag } from '../../components/ui';
import type { MatchCard, WorldcupSource } from './source';
import type { WorldcupPlay } from './use-live-worldcup';
import { useHeadingFocus } from './use-heading-focus';

/** The explanation up to 1100px. The desktop window has its own steps. */
export function CompactIntro({
  label,
  onStart,
  onClose,
}: {
  label: string;
  onStart: () => void;
  onClose: () => void;
}) {
  return (
    <section className="worldcup-window worldcup-introduction">
      <div className="worldcup-header">
        <CloseButton label="월드컵 닫기" onClick={onClose} />
      </div>
      <h2 id="worldcup-title">
        두 곳 중에
        <br />더 살고 싶은 곳을 고르세요
      </h2>
      <p>고른 결과는 모여 민심급지에 반영됩니다</p>
      <div className="worldcup-explanation">
        <img src="/assets/images/worldcup-explanation.png" alt="" />
      </div>
      <Button variant="Primary" autoFocus onClick={onStart}>
        시작하기
      </Button>
      <small className="worldcup-fixture-note">{label}</small>
    </section>
  );
}
/** The play screen up to 1100px. */
export function CompactPlay({
  play,
  source,
  revision,
  count,
  onClose,
}: {
  play: WorldcupPlay;
  source: WorldcupSource;
  revision: number;
  count: number;
  onClose: () => void;
}) {
  const { state, feedback, choose, retry, alternative } = play;
  const center = useRef<HTMLDivElement>(null);
  useHeadingFocus(center, state.phase);
  useLayoutEffect(() => {
    const node = center.current;
    const picks = node?.querySelector<HTMLElement>('.worldcup-picks');
    if (!node || !picks) return;
    const measure = () => {
      if (picks.offsetHeight > 0)
        node.style.setProperty(
          '--worldcup-picks-height',
          `${picks.offsetHeight}px`,
        );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(picks);
    return () => observer.disconnect();
  }, []);
  const revealed = state.phase === 'feedback';
  const blocked = state.phase !== 'ready';
  // A normal answer comes back within the delay: the picked card is feedback
  // enough, so these lines appear only when the server is slow.
  const slowLoading = useDelayedFlag(state.phase === 'loading');
  const slowSending = useDelayedFlag(state.phase === 'pending');
  return (
    <div ref={center} className="worldcup-center">
      <section
        className="worldcup-window worldcup-play"
        data-phase={state.phase}
      >
        <div className="worldcup-header">
          <CloseButton label="월드컵 닫기" onClick={onClose} />
        </div>
        <MyPicks count={count} feedback={feedback} />
        <DailyProgress api={source.api} revision={revision} />
        <p className="worldcup-session-note">
          내 선택 지도는 이 페이지에서 확인한 선택만 담아요.
        </p>
        <h2 tabIndex={-1} id="worldcup-title">
          어디 살고 싶으세요?
        </h2>
        <p className="worldcup-record">
          고른 기록은 민심급지를 산정할 때 함께 쓰여요.
        </p>
        {state.match ? (
          <>
            <div
              className="worldcup-pair"
              data-skipped={revealed && state.choice === 'skip'}
              aria-busy={state.phase === 'pending'}
            >
              {state.match.cards.map((card, index) => (
                <MatchCardView
                  key={index}
                  card={card}
                  index={index}
                  revealed={revealed}
                  picked={revealed && state.choice === index}
                  dimmed={
                    revealed &&
                    state.choice !== 'skip' &&
                    state.choice !== index
                  }
                  blocked={blocked}
                  ratio={
                    revealed && state.ratio?.kind === 'visible'
                      ? state.ratio.values[index]
                      : undefined
                  }
                  onChoose={() => choose(index as 0 | 1)}
                />
              ))}
              <span className="worldcup-vs" aria-hidden="true">
                vs
              </span>
            </div>
            <button
              className="worldcup-skip"
              disabled={blocked}
              onClick={() => choose('skip')}
            >
              잘 모르겠어요
            </button>
          </>
        ) : state.phase === 'loading' ? (
          <p className="worldcup-state" role="status">
            {slowLoading ? '대진을 불러오고 있어요.' : ''}
          </p>
        ) : state.phase === 'empty' ? (
          <p className="worldcup-state" role="status">
            {state.message ?? '비교할 단지가 아직 부족해요.'}
          </p>
        ) : null}
        {state.alternatives?.map((item) => (
          <Button
            key={item.zoneId}
            variant="Subtle"
            onClick={() => alternative(item.zoneId)}
          >
            {item.cityName} {item.zoneName} 비교하기
          </Button>
        ))}
        {state.phase === 'empty' && state.alternatives?.length === 0 && (
          <p role="status">지금 시작할 수 있는 인접 권역이 없어요.</p>
        )}
        {state.phase === 'limit' && (
          <p className="worldcup-state" role="status">
            {state.message}
          </p>
        )}
        {(state.phase === 'limit' || state.phase === 'empty') && (
          <Button variant="Subtle" onClick={retry}>
            대진 다시 불러오기
          </Button>
        )}
        {state.phase === 'pending' && slowSending && (
          <p className="worldcup-operation" role="status">
            선택을 보내고 있어요.
          </p>
        )}
        {state.phase === 'failed' && (
          <div className="worldcup-error" role="alert">
            <p>
              {state.message ??
                (state.match
                  ? '선택을 보내지 못했어요. 다시 시도해 주세요.'
                  : '대진을 불러오지 못했어요.')}
            </p>
            <Button variant="Subtle" onClick={retry}>
              다시 시도
            </Button>
          </div>
        )}
        <small className="worldcup-fixture-note">{source.label}</small>
      </section>
    </div>
  );
}
function MatchCardView({
  card,
  index,
  revealed,
  picked,
  dimmed,
  blocked,
  ratio,
  onChoose,
}: {
  card: MatchCard;
  index: number;
  revealed: boolean;
  picked: boolean;
  dimmed: boolean;
  blocked: boolean;
  ratio?: number;
  onChoose: () => void;
}) {
  const { zone, apartment: a } = card;
  return (
    <article
      className="worldcup-card"
      data-picked={picked}
      data-dimmed={dimmed}
      onClick={() => {
        if (!blocked) onChoose();
      }}
      aria-label={`${index === 0 ? '왼쪽' : '오른쪽'} ${zone.name} ${a.name}`}
    >
      <div
        className={`worldcup-band ${revealed ? 'ui-grade' : ''}`}
        data-grade={revealed ? zone.grade : undefined}
      >
        <img
          className="ui-grade-house"
          src="/assets/images/house-screen.png"
          alt=""
        />
        <span className="worldcup-district">{zone.district}</span>
        <div>
          <strong>{zone.name}</strong>
          {revealed && (
            <span aria-label={`권역 급지 ${zone.value}`}>{zone.value}</span>
          )}
        </div>
      </div>
      <div className="worldcup-card-body">
        <div className="worldcup-apartment">
          <h3>{a.name}</h3>
          <p>
            {a.year === undefined ? '준공연도 —' : `${a.year}년`} ·{' '}
            {a.households.toLocaleString('ko-KR')}세대 ·{' '}
            {a.areaM2 == null ? '—' : a.areaM2}m²
          </p>
          <p>
            대표 거래{' '}
            {a.priceManwon == null
              ? '—'
              : `${(a.priceManwon / 10000).toFixed(2)}억`}
          </p>
          {card.contractDate && <p>계약일 {card.contractDate}</p>}
        </div>
        <Button
          variant={picked ? 'Primary' : 'Subtle'}
          crown={picked}
          className="w-full"
          aria-label={picked ? `${a.name} 선택했어요` : `${a.name} 선택`}
          disabled={blocked}
          onClick={(event) => {
            event.stopPropagation();
            onChoose();
          }}
        >
          {picked ? '선택했어요' : '선택'}
        </Button>
      </div>
      {ratio !== undefined && (
        <span className="worldcup-ratio" data-picked={picked}>
          {ratio}%
        </span>
      )}
    </article>
  );
}
export function MyPicks({
  count,
  feedback,
}: {
  count: number;
  feedback: string;
}) {
  return (
    <aside className="worldcup-picks" aria-label="내 선택 지도">
      <div>
        <h3>내 선택 지도</h3>
        <p className="worldcup-picks-count" aria-live="polite">
          {count ? `${count}개의 선택이 담겼어요` : '아직 담긴 선택이 없어요'}
        </p>
        <p className="worldcup-picks-feedback" role="status">
          {feedback ||
            (count >= 20
              ? '고른 곳은 계속 담겨요'
              : '고를 때마다 한 칸씩 채워져요')}
        </p>
      </div>
      <div className="worldcup-board" aria-hidden="true">
        <div>
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} data-filled={i < count} />
          ))}
        </div>
        <b>{count <= 20 ? `${count} / 20` : `${count}개`}</b>
      </div>
    </aside>
  );
}
