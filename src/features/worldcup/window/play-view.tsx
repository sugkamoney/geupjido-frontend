import type { ComponentType, ReactNode } from 'react';
import { Button, useDelayedFlag } from '../../../components/ui';
import { objectParticle } from '../model';
import { SixtyEnd, type ShareSlot } from '../results/sixty-result';
import { ThirtyEnd } from '../results/thirty-result';
import type { WorldcupSource } from '../source';
import {
  DAILY_LIMIT,
  type WorldcupPlay,
  type WorldcupState,
} from '../use-live-worldcup';
import type { CardProps } from './card-facts';
import { TenEnd, ZoneEnd } from './end-screens';
import { MatchCards } from './match-cards';
import type { usePlayView } from './use-play-view';
import { WindowButton } from './window-button';

type PlayView = Pick<
  ReturnType<typeof usePlayView>,
  'view' | 'motion' | 'cells' | 'zoneName'
>;
/** The match, what stands in for it, or the screen of a finished set. */
export function PlayMain({
  view,
  motion,
  cells,
  zoneName,
  play,
  source,
  Card,
  Share,
  onClose,
  resultOpen,
  onMap,
}: PlayView & {
  play: WorldcupPlay;
  source: WorldcupSource;
  Card?: ComponentType<CardProps>;
  Share?: ShareSlot;
  onClose: () => void;
  /** Back from the map, which only an opened result of sixty rounds leads to. */
  resultOpen?: boolean;
  /** Opens the selection map. Without it the result has no way there. */
  onMap?: () => void;
}) {
  const { match, phase, end } = view;
  const slowLoading = useDelayedFlag(phase === 'loading');
  const slowSending = useDelayedFlag(phase === 'pending');
  if (phase === 'end' && end === 'zone') return <ZoneEnd onClose={onClose} />;
  if (phase === 'end' && end === 'ten')
    return <TenEnd cells={cells} onNext={play.proceed} />;
  if (phase === 'end' && end === 'thirty')
    return (
      <ThirtyEnd
        key={view.date}
        source={source}
        remaining={DAILY_LIMIT - view.done!}
        play={play}
      />
    );
  if (phase === 'end' && end === 'sixty')
    return (
      <SixtyEnd
        key={view.date}
        source={source}
        date={view.date!}
        play={play}
        Share={Share}
        open={resultOpen}
        onMap={onMap}
      />
    );
  return (
    <div className="wcw-main">
      <h2 id="worldcup-title" tabIndex={-1}>
        둘 중 어디에 살고 싶으세요?
      </h2>
      {match && (
        <p className="wcw-sub">
          {zoneName
            ? `${zoneName} 안 단지끼리 붙었어요.`
            : match.kind === 'apartment'
              ? '같은 권역 단지끼리 붙었어요. 둘 중 더 끌리는 단지를 골라 보세요.'
              : '고른 표는 민심 급지에 반영돼요.'}
        </p>
      )}
      {match ? (
        <MatchCards
          key={match.id}
          match={match}
          state={view}
          leaving={!!motion}
          Card={Card}
          onChoose={play.choose}
        />
      ) : (
        <Message view={view} slow={slowLoading} play={play} />
      )}
      {match && phase === 'failed' ? (
        <Note role="alert">
          {view.message ?? '선택을 보내지 못했어요. 다시 시도해 주세요.'}
        </Note>
      ) : slowSending ? (
        <Note role="status">선택을 보내고 있어요.</Note>
      ) : phase === 'feedback' && view.ratio?.kind === 'hidden' ? (
        <Note role="status">아직 고른 사람이 적어서 비율은 안 보여요.</Note>
      ) : null}
      {phase === 'failed' ? (
        <WindowButton tone="gray" arrow={false} onClick={play.retry}>
          다시 시도
        </WindowButton>
      ) : phase === 'limit' || phase === 'empty' ? (
        <WindowButton tone="gray" arrow={false} onClick={play.retry}>
          대진 다시 불러오기
        </WindowButton>
      ) : (
        <WindowButton
          tone="gray"
          aria-disabled={!!motion || phase !== 'ready'}
          onClick={() => {
            if (!motion && phase === 'ready') play.choose('skip');
          }}
        >
          둘 다 잘 모르겠어요
        </WindowButton>
      )}
    </div>
  );
}
/** What only a screen reader hears, and the short notice of the play. */
export function PlayStatus({
  view,
  play,
}: {
  view: WorldcupState;
  play: WorldcupPlay;
}) {
  return (
    <>
      <p className="sr-only" role="status">
        {view.phase === 'feedback' && picked(view)}
      </p>
      <p className="worldcup-say" role="status">
        {play.notice && <span key={play.notice.id}>{play.notice.text}</span>}
      </p>
    </>
  );
}
function picked({ match, choice }: WorldcupState) {
  if (choice === undefined || choice === 'skip') return '이 판을 넘겼어요';
  const name = match!.cards[choice].apartment.name;
  return `‘${name}’${objectParticle(name)} 골랐어요`;
}
function Note({ role, children }: { role: string; children: ReactNode }) {
  return (
    <p className="wcw-note" role={role}>
      {children}
    </p>
  );
}
/** What stands in for the cards when there is no match to show. */
function Message({
  view,
  slow,
  play,
}: {
  view: WorldcupState;
  slow: boolean;
  play: WorldcupPlay;
}) {
  const { phase, message, alternatives } = view;
  if (phase === 'failed')
    return (
      <div className="wcw-message" role="alert">
        <p>{message ?? '단지를 불러오지 못했어요.'}</p>
      </div>
    );
  return (
    <div className="wcw-message">
      <p role="status">
        {phase === 'loading'
          ? slow && '대진을 불러오고 있어요.'
          : (message ?? '비교할 단지가 아직 부족해요.')}
      </p>
      {alternatives?.map((item) => (
        <Button
          key={item.zoneId}
          variant="Subtle"
          onClick={() => play.alternative(item.zoneId)}
        >
          {item.cityName} {item.zoneName} 비교하기
        </Button>
      ))}
      {phase === 'empty' && alternatives?.length === 0 && (
        <p>지금 시작할 수 있는 인접 권역이 없어요.</p>
      )}
    </div>
  );
}
