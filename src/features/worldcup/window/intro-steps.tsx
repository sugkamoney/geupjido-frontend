import { useState, type ReactNode } from 'react';
import { useFromTop } from '../use-heading-focus';
import { House } from './house';
import { MapArt } from './art';
import { WindowButton } from './window-button';

function ExampleCard({
  zone,
  city,
  name,
  picked = false,
}: {
  zone: string;
  city: string;
  name: string;
  picked?: boolean;
}) {
  return (
    <div className="wcw-example" data-picked={picked}>
      <span>
        <b>{zone}</b> {city}
      </span>
      <strong>{name}</strong>
      {picked && (
        <i>
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path d="M5 12.6 L10 17.4 L19 7.4" />
          </svg>
        </i>
      )}
      <House tone="unknown">
        <span>?</span>
      </House>
    </div>
  );
}
const STEPS: { title: ReactNode; body: string; art: ReactNode }[] = [
  {
    title: (
      <>
        내가 살고 싶은 곳,
        <br />
        급지 순서와 같을까요?
      </>
    ),
    body: '두 단지씩 비교하고, 여러분의 선택으로 민심급지도를 함께 만들어요.',
    art: <MapArt />,
  },
  {
    title: (
      <>
        두 단지 중<br />더 살고 싶은 곳을 골라 주세요
      </>
    ),
    body: '고를 때마다 새로운 두 단지가 나와요.',
    art: (
      <div className="wcw-examples" aria-hidden="true">
        <ExampleCard zone="역삼" city="강남구" name="역삼 래미안" picked />
        <span>VS</span>
        <ExampleCard zone="갈현문원" city="과천시" name="과천 푸르지오써밋" />
      </div>
    ),
  },
  {
    title: (
      <>
        60판을 채우면,
        <br />
        오늘의 급지 성향을 알려 드릴게요
      </>
    ),
    body: '고른 표는 민심 급지에 반영돼요.',
    art: (
      <div className="wcw-type" aria-hidden="true">
        <span>오늘의 급지 성향</span>
        <strong>입지 근본파</strong>
        <p>
          초기 급지가 높은 쪽을
          <br />
          자주 골랐어요.
        </p>
        <img src="/assets/worldcup/type-location.svg" alt="" />
        <div className="wcw-facts">
          <span>
            입지<b>82</b>
          </span>
          <span>
            신축<b>38</b>
          </span>
          <span>
            대단지<b>47</b>
          </span>
          <span>
            가치<b>64</b>
          </span>
        </div>
      </div>
    ),
  },
];
/** The explanation of the window, shown once before the first match. */
export function IntroSteps({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const { title, body, art } = STEPS[step]!;
  const last = step === STEPS.length - 1;
  useFromTop(step);
  return (
    <div className="wcw-intro">
      <div aria-live="polite">
        <h2 id="worldcup-title">{title}</h2>
        <p className="wcw-intro-body">{body}</p>
      </div>
      <div key={step}>{art}</div>
      <div
        className="wcw-dots"
        role="img"
        aria-label={`${step + 1} / ${STEPS.length} 단계`}
      >
        {STEPS.map((_, index) => (
          <i key={index} data-on={index === step} />
        ))}
      </div>
      <WindowButton
        tone="primary"
        arrow={false}
        autoFocus
        // The button stays through the steps, so a held key would skip them.
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.repeat) event.preventDefault();
        }}
        onClick={() => (last ? onDone() : setStep(step + 1))}
      >
        {last ? '10판 시작하기' : '다음'}
      </WindowButton>
    </div>
  );
}
