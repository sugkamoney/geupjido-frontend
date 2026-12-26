import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, useDelayedFlag } from '../../../components/ui';
import type { Zone } from '../../map-exploration/types';
import { SixtyEnd } from '../results/sixty-result';
import { ThirtyEnd } from '../results/thirty-result';
import { SelectionMap } from '../selection-map/selection-map';
import type { WorldcupSource } from '../source';
import { railCells } from '../flow';
import { objectParticle } from '../model';
import {
  DAILY_LIMIT,
  type WorldcupPlay,
  type WorldcupState,
} from '../use-live-worldcup';
import { useHeadingFocus } from '../use-heading-focus';
import { useReducedMotion } from '../use-media';
import { TenEnd, ZoneEnd } from './end-screens';
import { MatchCards } from './match-cards';
import { MapButton, ProgressRail } from './progress-rail';
import { useScene } from './use-scene';
import { WindowButton } from './window-button';
import { WindowFrame } from './window-frame';

/** The play window from 1101px. It only draws `play`; the dialog owns it. */
export function WorldcupWindow({
  play,
  source,
  zone,
  onClose,
}: {
  play: WorldcupPlay;
  source: WorldcupSource;
  /** Set for a zone comparison. */
  zone?: Zone;
  onClose: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const reduced = useReducedMotion();
  const { view, motion } = useScene(play.state, reduced, !!zone);
  const { match, game, phase, end } = view;
  const recorded = game ? railCells(game) : [];
  // The next round is not current while the last pick is still on screen.
  const cells =
    phase === 'feedback'
      ? recorded.map((cell) => (cell === 'current' ? 'empty' : cell))
      : recorded;
  useHeadingFocus(root, `${phase}:${match?.id}`);
  const wasMapOpen = useRef(false);
  useEffect(() => {
    // After the effects of the screen that is back, which look for its title.
    if (wasMapOpen.current && !mapOpen)
      root.current?.querySelector<HTMLElement>('.wcw-map-open')?.focus();
    wasMapOpen.current = mapOpen;
  }, [mapOpen]);
  const slowLoading = useDelayedFlag(phase === 'loading');
  const slowSending = useDelayedFlag(phase === 'pending');
  // A visitor can move from an empty zone to one the server offers.
  const zoneName =
    zone &&
    (match?.cards[0].zone.name ??
      game?.matchups[0]?.left.zoneName ??
      zone.name);
  const canProceed = !mapOpen && !motion && phase === 'feedback';
  const openMap = () => setMapOpen(true);
  return (
    <WindowFrame
      ref={root}
      data-phase={phase}
      data-motion={motion}
      onClose={onClose}
      onClick={() => {
        if (canProceed) play.proceed();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        // A held key must not answer the rounds that follow.
        if (event.repeat) event.preventDefault();
        else if (
          canProceed &&
          !(event.target as HTMLElement).closest('button')
        ) {
          event.preventDefault();
          play.proceed();
        }
      }}
    >
      {mapOpen ? (
        <SelectionMap
          source={source}
          // A pick that was still on its way is read once it is saved.
          revision={play.state.phase === 'pending' ? 'sending' : 'saved'}
          onContinue={() => setMapOpen(false)}
          canContinue={phase !== 'limit' && (view.done ?? 0) < DAILY_LIMIT}
        />
      ) : (
        <ProgressRail
          cells={cells}
          done={view.done}
          zoneName={zoneName}
          picked={phase === 'feedback' ? match?.cursor : undefined}
          wave={motion === 'wave'}
        />
      )}
      {mapOpen ? null : phase === 'end' && end === 'zone' ? (
        <ZoneEnd onClose={onClose} />
      ) : phase === 'end' && end === 'ten' ? (
        <TenEnd cells={cells} onNext={play.proceed} />
      ) : phase === 'end' && end === 'thirty' ? (
        <ThirtyEnd
          key={view.date}
          source={source}
          remaining={DAILY_LIMIT - view.done!}
          play={play}
        />
      ) : phase === 'end' && end === 'sixty' ? (
        <SixtyEnd
          key={view.date}
          source={source}
          date={view.date!}
          play={play}
          onMap={openMap}
        />
      ) : (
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
      )}
      {!mapOpen && <MapButton onOpen={openMap} />}
      <p className="sr-only" role="status">
        {phase === 'feedback' && picked(view)}
      </p>
      <p className="worldcup-say" role="status">
        {play.notice && <span key={play.notice.id}>{play.notice.text}</span>}
      </p>
    </WindowFrame>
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
        <p>{message ?? '대진을 불러오지 못했어요.'}</p>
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
