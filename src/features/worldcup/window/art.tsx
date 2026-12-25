import type { CSSProperties } from 'react';
import { MAP_BASE, MAP_ZONES, type Confetti } from './art-data';
import { HOUSE_PATH } from './house';

/** The blue house of a finished set. */
export function DoneHouse({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 128 150" aria-hidden="true">
      <path d={HOUSE_PATH} fill="var(--action-primary)" />
      <path className="wcw-draw" d="M36 86 L57 107 L94 66" />
    </svg>
  );
}
function Burst({ pieces }: { pieces: readonly Confetti[] }) {
  return (
    <g className="wcw-burst">
      {pieces.map(([x, y, width, fill, fromX, fromY, turn, delay]) => {
        const style = {
          '--x': `${fromX}px`,
          '--y': `${fromY}px`,
          '--r': `${turn}deg`,
          '--d': `${delay}s`,
        } as CSSProperties;
        const key = `${x}:${y}`;
        return width ? (
          <rect
            key={key}
            x={x}
            y={y}
            width={width}
            height="8"
            rx="2"
            fill={fill}
            style={style}
          />
        ) : (
          <circle key={key} cx={x} cy={y} r="5" fill={fill} style={style} />
        );
      })}
    </g>
  );
}
function Trumpet({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <g className="wcw-toot">
        <path d="M24 2 H74 V48 L49 38 L24 48 Z" fill="#1578fb" />
        <path
          transform="translate(39.5 11) scale(.15)"
          d={HOUSE_PATH}
          fill="#fff"
        />
        <path
          d="M6 -5 H76 C100 -6 112 -16 122 -30 V30 C112 16 100 6 76 5 H6 Z"
          fill="#ffc83d"
        />
        <rect x="0" y="-8" width="9" height="16" rx="4" fill="#ffa95e" />
        <rect x="118" y="-33" width="10" height="66" rx="5" fill="#ffa95e" />
      </g>
    </g>
  );
}
export function SetArt({ pieces }: { pieces: readonly Confetti[] }) {
  return (
    <>
      <svg
        className="wcw-set-art"
        width="689"
        height="286"
        viewBox="0 0 689 286"
        aria-hidden="true"
      >
        <Burst pieces={pieces} />
      </svg>
      <DoneHouse className="wcw-set-house" />
    </>
  );
}
export function PartyArt({ pieces }: { pieces: readonly Confetti[] }) {
  return (
    <>
      <svg
        className="wcw-party-art"
        width="689"
        height="439"
        viewBox="0 0 689 439"
        aria-hidden="true"
      >
        <Burst pieces={pieces} />
        <Trumpet transform="translate(92 236) rotate(-32)" />
        <Trumpet transform="translate(597 236) scale(-1 1) rotate(-32)" />
      </svg>
      <DoneHouse className="wcw-party-house" />
    </>
  );
}
function PlainCard({ x, picked = false }: { x: number; picked?: boolean }) {
  const house = `translate(${x + 30} 75) scale(.625)`;
  return (
    <>
      <rect
        x={x}
        y="32"
        width="140"
        height="180"
        rx="12"
        fill={picked ? 'var(--bg-selected-subtle)' : 'var(--bg-subtle)'}
        stroke={picked ? 'var(--border-selected-subtle)' : undefined}
        strokeWidth={picked ? 2 : undefined}
      />
      <path
        transform={house}
        d={HOUSE_PATH}
        fill={picked ? 'var(--action-primary)' : '#d3dce7'}
      />
      {picked ? (
        <path
          d={`M${x + 55} 130 L${x + 66} 141 L${x + 87} 118`}
          fill="none"
          stroke="#fff"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text
          x={x + 70}
          y="143"
          textAnchor="middle"
          fontSize="40"
          fontWeight="800"
          fill="var(--text-tertiary)"
        >
          ?
        </text>
      )}
    </>
  );
}
/** Picks between two complexes colour the map, over and over. */
export function MapArt() {
  return (
    <svg
      className="wcw-map-art"
      width="720"
      height="244"
      viewBox="0 0 720 244"
      role="img"
      aria-label="두 단지 중 하나를 고를 때마다 지도에 급지 색이 칠해지는 그림"
    >
      <PlainCard x={0} />
      <PlainCard x={180} />
      <g className="wcw-map-left">
        <PlainCard x={0} picked />
      </g>
      <g className="wcw-map-right">
        <PlainCard x={180} picked />
      </g>
      <text
        x="160"
        y="127"
        textAnchor="middle"
        fontSize="15"
        fontWeight="700"
        fill="var(--text-secondary)"
      >
        VS
      </text>
      <g transform="translate(388 2)">
        <path
          d={MAP_BASE}
          fill="#e9edf2"
          stroke="#e9edf2"
          strokeWidth="12"
          strokeLinejoin="round"
        />
        {MAP_ZONES.map((zones, pick) => (
          <g key={pick} className="wcw-map-zones" data-pick={pick + 1}>
            {zones.map(([x, y, color, delay]) => (
              <path
                key={`${x}:${y}`}
                d={`M${x} ${y}h32v32h-32z`}
                style={{ color, '--d': `${delay}s` } as CSSProperties}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}
