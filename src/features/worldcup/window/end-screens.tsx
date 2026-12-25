import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Cell } from '../flow';
import { SIXTY_CONFETTI, TEN_CONFETTI } from './art-data';
import { DoneHouse, PartyArt, SetArt } from './art';
import { WindowButton } from './window-button';

const COUNTDOWN = 3;
const TOAST_MS = 2600;

function EndTitle({ children }: { children: ReactNode }) {
  return (
    <h2 id="worldcup-title" className="wcw-end-title" tabIndex={-1}>
      {children}
    </h2>
  );
}
/** What the ten rounds were, and how to get a sharper result. */
function summary(cells: Cell[]) {
  const picked = cells.filter((cell) => cell === 'picked').length;
  const skipped = cells.filter((cell) => cell === 'skipped').length;
  if (!picked && !skipped) return undefined;
  return {
    sum: !skipped
      ? `${picked}곳을 모두 골랐어요.`
      : !picked
        ? `${skipped}판을 모두 넘겼어요.`
        : `${picked}곳을 고르고 ${skipped}판을 넘겼어요.`,
    advice: `${skipped ? '넘기지 않고' : '이대로'} 고르면 급지 성향이 더 정확하게 나와요!`,
  };
}
/** Goes on to the next ten rounds by itself. */
export function TenEnd({
  title = '10판 완료!',
  cells,
  onNext,
}: {
  title?: string;
  cells: Cell[];
  onNext: () => void;
}) {
  const [left, setLeft] = useState(COUNTDOWN);
  const latest = useRef(onNext);
  useEffect(() => {
    latest.current = onNext;
  }, [onNext]);
  useEffect(() => {
    let rest = COUNTDOWN;
    const timer = setInterval(() => {
      rest -= 1;
      if (rest > 0) return setLeft(rest);
      clearInterval(timer);
      latest.current();
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const text = summary(cells);
  return (
    <div className="wcw-main">
      <SetArt pieces={TEN_CONFETTI} />
      <EndTitle>{title}</EndTitle>
      {text && (
        <p className="wcw-end-text">
          {text.sum}
          <br />
          {text.advice}
        </p>
      )}
      <p className="wcw-countdown">{`${left}초 뒤 다음 10판으로 넘어가요`}</p>
      <i className="wcw-countdown-bar" aria-hidden="true">
        <b />
      </i>
    </div>
  );
}
export function ZoneEnd({ onClose }: { onClose: () => void }) {
  return (
    <div className="wcw-main">
      <SetArt pieces={TEN_CONFETTI} />
      <EndTitle>단지 10판 끝!</EndTitle>
      <WindowButton tone="primary" onClick={onClose}>
        지도 보기
      </WindowButton>
    </div>
  );
}
/** Leads to the result of the day. */
export function SixtyBurst({ onNext }: { onNext: () => void }) {
  return (
    <div className="wcw-main wcw-party">
      <PartyArt pieces={SIXTY_CONFETTI} />
      <EndTitle>60판 완료!</EndTitle>
      <p className="wcw-end-text">
        오늘 60판을 다 했어요.
        <br />
        이제 내 급지 감각을 확인해 보세요!
      </p>
      <WindowButton tone="primary" onClick={onNext}>
        내 급지 감각 보기
      </WindowButton>
    </div>
  );
}
/**
 * Passes over the window after 20, 40 and 50 rounds. The play keeps the number
 * for the whole game that follows, so the time to hide belongs here.
 */
export function RoundToast({ done }: { done?: 20 | 40 | 50 }) {
  const [over, setOver] = useState<number>();
  if (done === undefined && over !== undefined) setOver(undefined);
  useEffect(() => {
    if (done === undefined) return;
    const timer = setTimeout(() => setOver(done), TOAST_MS);
    return () => clearTimeout(timer);
  }, [done]);
  const goal = done !== undefined && done < 30 ? 30 : 60;
  return (
    <div className="wcw-toast" role="status">
      {done !== undefined && done !== over && (
        <div key={done}>
          <DoneHouse className="wcw-toast-house" />
          <b>{`${done}판 완료!`}</b>
          <span>{`${goal - done}판만 더 하면 ${goal}판 결과가 나와요`}</span>
        </div>
      )}
    </div>
  );
}
