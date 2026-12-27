import { useLayoutEffect, useRef } from 'react';
import { tierGrade } from '../../../components/ui';
import { cardFacts, type CardProps } from '../window/card-facts';
import { House } from '../window/house';

/** One line at 20px is 28 high, so anything taller has wrapped. */
const ONE_LINE = 30;

function Name({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    let mounted = true;
    const fit = () => {
      if (!mounted) return;
      node.dataset.long = 'false';
      node.dataset.long = String(node.offsetHeight > ONE_LINE);
    };
    fit();
    // The first card can be measured before the web font arrives.
    void document.fonts?.ready.then(fit);
    // Turning the phone changes the room for the name.
    window.addEventListener('resize', fit);
    return () => {
      mounted = false;
      window.removeEventListener('resize', fit);
    };
  }, [children]);
  return (
    <span ref={ref} className="wcm-name">
      {children}
    </span>
  );
}
/** A complex as a wide card. It says the same as the card of the window. */
export function MobileCard(props: CardProps) {
  const { zone, apartment, initialTier } = props.card;
  const { price, year, households, area, tier, button } = cardFacts(props);
  return (
    <button {...button} className="wcm-card">
      <span className="wcm-zone">
        <b>{zone.name}</b> {zone.district}
      </span>
      <Name>{apartment.name}</Name>
      <span className="wcm-price">
        최근 거래<b>{price}</b>
      </span>
      <span className="wcm-facts">
        {[year, `${households}세대`, area].filter(Boolean).join(' · ')}
      </span>
      <House tone={(tier !== undefined && tierGrade(initialTier)) || 'unknown'}>
        {tier === undefined ? (
          <span className="wcm-unknown">?</span>
        ) : (
          <span className="wcm-tier">
            초기 급지<b>{tier}</b>
          </span>
        )}
      </House>
      {props.ratio !== undefined && (
        <span className="wcm-ratio">{props.ratio}%</span>
      )}
    </button>
  );
}
