import { useId } from 'react';
import voteBox from './assets/vote-box.png';

/** Figma: one turn per 3s, per 1.5s on hover. A playback rate keeps progress. */
function setRingRate(button: HTMLElement, rate: number) {
  for (const turn of button.getAnimations?.({ subtree: true }) ?? [])
    turn.updatePlaybackRate(rate);
}

export const voteBubbleText = '민심 급지는 표로 정해져요. 한 표 보태 볼까요?';

/** Figma Map/Vote Button (862:1748) with its Map/Vote Bubble (926:2330). */
export function MapVoteEntry({
  onVote,
}: {
  onVote: (origin: HTMLElement) => void;
}) {
  const bubbleId = useId();
  return (
    <div className="map-vote">
      <p className="map-vote-bubble" id={bubbleId}>
        <span>{voteBubbleText}</span>
      </p>
      <button
        type="button"
        className="map-vote-button"
        aria-label="투표하러 가기(월드컵 열기)"
        aria-describedby={bubbleId}
        onClick={(event) => onVote(event.currentTarget)}
        onPointerEnter={(event) => setRingRate(event.currentTarget, 2)}
        onPointerLeave={(event) => setRingRate(event.currentTarget, 1)}
      >
        <img src={voteBox} alt="" width={66} height={66} />
      </button>
    </div>
  );
}
