import { useId, type CSSProperties, type ReactNode } from 'react';
import { formatINR } from '../../core/amounts';
import type { Paise } from '../../core/types';

interface Props {
  yearlyDrain: Paise;
  monthlyDrain: Paise;
  /** 0-1: the share of the drain still being paid; it drops as vampires are staked. */
  fill: number;
  /** Shown beside the ring (the savings card). */
  children?: ReactNode;
  /** After a stake, how long the arc waits before it drains, so the card's effect plays first. 0 = no wait. */
  drainDelayMs?: number;
}

const RADIUS = 64;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** The ring covers 270 degrees and is open at the bottom. */
const ARC = CIRCUMFERENCE * 0.75;

/**
 * Small highlights inside the gauge, as if the blood had bubbles. Positions are in the 160-unit viewBox,
 * kept at the edge of the inner disc and away from the centre, where the amount is. Purely decorative.
 */
const BUBBLES: ReadonlyArray<{ x: number; y: number; r: number; delay: number }> = [
  { x: 40, y: 92, r: 2.2, delay: 0 },
  { x: 52, y: 112, r: 1.4, delay: 1.2 },
  { x: 36, y: 74, r: 1.1, delay: 2.4 },
  { x: 118, y: 96, r: 2, delay: 0.6 },
  { x: 108, y: 116, r: 1.2, delay: 1.8 },
  { x: 124, y: 78, r: 1.3, delay: 3 },
  { x: 74, y: 118, r: 1.6, delay: 2 },
  { x: 90, y: 112, r: 1, delay: 0.3 },
  { x: 62, y: 44, r: 1.1, delay: 2.8 },
  { x: 100, y: 46, r: 1.5, delay: 1.5 },
];

/**
 * Ring gauge of the yearly drain with the monthly equivalent (Req 5.1). The numbers
 * are visible text and the ring has its own label, so screen readers get both. The
 * arc fills on load and glides on change; prefers-reduced-motion turns that off (index.css).
 * The blood look (gradient, highlight, bubbles) is decoration only: it does not change the numbers.
 */
export default function BloodMeter({ yearlyDrain, monthlyDrain, fill, children, drainDelayMs = 0 }: Props) {
  const clamped = Math.min(1, Math.max(0, fill));
  const percent = Math.round(clamped * 100);
  const offset = ARC * (1 - clamped);
  const id = useId().replace(/:/g, '');
  const bloodId = `${id}-blood`;
  const poolId = `${id}-pool`;
  const shineId = `${id}-shine`;

  return (
    <section aria-labelledby="blood-meter-heading" className="panel relative flex flex-col gap-3 p-5 sm:p-6 lg:p-4">
      <div className="flex items-center gap-2">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 text-blood-bright" fill="currentColor">
          <path d="M12 2C9 7 5 10.500 5 15a7 7 0 0 0 14 0c0-4.500-4-8-7-13Z" />
        </svg>
        <h2 id="blood-meter-heading" className="font-display text-2xl text-bone">
          Blood Meter
        </h2>
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="relative h-40 w-40 lg:h-36 lg:w-36">
            <svg
              viewBox="0 0 160 160"
              className="blood-gauge h-full w-full"
              role="img"
              aria-label={`Blood Meter ${percent}% full: ${formatINR(yearlyDrain)} a year is still being drained.`}
              focusable="false"
            >
              <defs>
                {/* Deep shadow red at one end, brighter blood red at the other. */}
                <linearGradient id={bloodId} x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0" stopColor="#4a0610" />
                  <stop offset="0.45" stopColor="#8f0d1c" />
                  <stop offset="1" stopColor="#d1243a" />
                </linearGradient>
                {/* The inner disc: a dark pool of blood, lit from the top. */}
                <radialGradient id={poolId} cx="50%" cy="38%" r="70%">
                  <stop offset="0" stopColor="#7a0f1d" stopOpacity="0.5" />
                  <stop offset="0.7" stopColor="#3a0710" stopOpacity="0.55" />
                  <stop offset="1" stopColor="#1a0309" stopOpacity="0.7" />
                </radialGradient>
                <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g aria-hidden="true">
                <circle cx="80" cy="80" r="54" fill={`url(#${poolId})`} opacity={clamped === 0 ? 0.35 : 1} />
                {/* Top-left reflection on the pool. */}
                <ellipse cx="62" cy="52" rx="22" ry="9" fill={`url(#${shineId})`} opacity="0.35" transform="rotate(-24 62 52)" />
                {clamped > 0 &&
                  BUBBLES.map((bubble) => (
                    <circle
                      key={`${bubble.x}-${bubble.y}`}
                      className="blood-bubble"
                      cx={bubble.x}
                      cy={bubble.y}
                      r={bubble.r}
                      fill="#fff"
                      fillOpacity="0.55"
                      style={{ '--bubble-delay': `${bubble.delay}s` } as CSSProperties}
                    />
                  ))}
                <g transform="rotate(135 80 80)">
                  <circle
                    cx="80"
                    cy="80"
                    r={RADIUS}
                    fill="none"
                    stroke="rgb(255 255 255 / 0.08)"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={`${ARC} ${CIRCUMFERENCE}`}
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r={RADIUS}
                    fill="none"
                    stroke={`url(#${bloodId})`}
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={`${ARC} ${CIRCUMFERENCE}`}
                    strokeDashoffset={offset}
                    opacity={clamped === 0 ? 0 : 1}
                    className="blood-ring-fill"
                    style={{ '--ring-empty': `${ARC}`, transitionDelay: `${drainDelayMs}ms` } as CSSProperties}
                  />
                  {/* A thin highlight along the outer edge of the blood, for depth. */}
                  <circle
                    cx="80"
                    cy="80"
                    r={RADIUS + 3}
                    fill="none"
                    stroke="rgb(255 190 190 / 0.35)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeDasharray={`${ARC} ${CIRCUMFERENCE}`}
                    strokeDashoffset={offset}
                    opacity={clamped === 0 ? 0 : 1}
                    className="blood-ring-fill"
                    style={{ '--ring-empty': `${ARC}`, transitionDelay: `${drainDelayMs}ms` } as CSSProperties}
                  />
                </g>
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <p className="whitespace-nowrap text-lg font-bold leading-tight text-bone">{formatINR(yearlyDrain)}</p>
              <p className="text-sm text-muted">a year</p>
            </div>
          </div>
          <p className="text-bone">
            <span aria-hidden="true">≈ </span>
            {formatINR(monthlyDrain)} <span className="text-muted">a month</span>
          </p>
        </div>
        {children && <div className="w-full min-w-0 flex-1">{children}</div>}
      </div>
    </section>
  );
}
