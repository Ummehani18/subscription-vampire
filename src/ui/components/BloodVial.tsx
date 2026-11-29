import { useId } from 'react';
import type { CSSProperties } from 'react';
import { formatINR } from '../../core/amounts';
import type { Paise } from '../../core/types';

interface Props {
  yearlyDrain: Paise;
  monthlyDrain: Paise;
  /** 0-1: the share of the drain still being paid; it drops as vampires are staked. */
  fill: number;
}

/** Height of the tube interior in viewBox units (y 30 to 200). */
export const VIAL_INNER_HEIGHT = 170;

/** How far the liquid is pushed down from full: innerHeight x (1 - clamp(fill)). */
export function vialOffset(fill: number): number {
  return VIAL_INNER_HEIGHT * (1 - Math.min(1, Math.max(0, fill)));
}

// One surface wave: eight 15-unit half-periods (120 wide, twice the tube), crest at y 30.
const WAVE = `M30 32 q7.5 -4 15 0${' t15 0'.repeat(7)} L150 44 L30 44 Z`;
const TUBE = 'M30 30 H90 V186 Q90 200 76 200 H44 Q30 200 30 186 Z';

/**
 * Glass vial of the yearly drain with the monthly equivalent (Req 5.1). The
 * numbers are visible text and the vial has its own label, so screen readers get
 * both. The liquid fills on load and glides on change, and the surface waves;
 * prefers-reduced-motion turns all of that off (index.css).
 */
export default function BloodVial({ yearlyDrain, monthlyDrain, fill }: Props) {
  const clamped = Math.min(1, Math.max(0, fill));
  const percent = Math.round(clamped * 100);
  const offset = vialOffset(fill);
  const id = useId().replace(/:/g, '');
  const clipId = `${id}-tube`;
  const gradId = `${id}-blood`;

  return (
    <section
      aria-labelledby="blood-meter-heading"
      className="flex flex-col items-center gap-4 rounded-xl bg-surface p-6 sm:flex-row sm:gap-8 lg:flex-col lg:gap-4"
    >
      <svg
        viewBox="0 0 120 220"
        className="h-48 w-28 shrink-0"
        role="img"
        aria-label={`Blood Meter ${percent}% full: ${formatINR(yearlyDrain)} a year is still being drained.`}
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={TUBE} />
          </clipPath>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--blood)' }} />
            <stop offset="1" style={{ stopColor: 'var(--blood-deep)' }} />
          </linearGradient>
        </defs>
        <g aria-hidden="true">
          <path d={TUBE} fill="rgb(255 255 255 / 0.04)" />
          <g clipPath={`url(#${clipId})`}>
            <g
              className="vial-liquid"
              style={{ '--vial-offset': `${offset}px`, '--vial-empty': `${VIAL_INNER_HEIGHT}px` } as CSSProperties}
            >
              <rect x="30" y="34" width="60" height="180" fill={`url(#${gradId})`} />
              <path className="vial-wave vial-wave--back" d={WAVE} fill="var(--blood-bright)" opacity="0.45" />
              <path className="vial-wave" d={WAVE} fill="var(--blood)" />
            </g>
          </g>
          <path d={TUBE} fill="none" stroke="var(--glass)" strokeWidth="3" />
          <rect x="25" y="24" width="70" height="7" rx="3" fill="none" stroke="var(--glass)" strokeWidth="2.5" />
          <rect x="40" y="8" width="40" height="16" rx="3" fill="var(--blood-deep)" />
          <path d="M38 50 V150" stroke="var(--glass)" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
      <div className="flex flex-col items-center gap-1 text-center sm:items-start sm:text-left lg:items-center lg:text-center">
        <h2 id="blood-meter-heading" className="font-heading text-xl text-bone">
          Blood Meter
        </h2>
        <p className="text-3xl font-bold text-bone">
          {formatINR(yearlyDrain)} <span className="text-base font-normal text-muted">a year</span>
        </p>
        <p className="text-bone">
          {formatINR(monthlyDrain)} <span className="text-muted">a month</span>
        </p>
      </div>
    </section>
  );
}
