import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { formatINR } from '../../core/amounts';
import type { CardDecision } from '../appState';
import { CADENCE_LABELS, formatShortDate, type CardAction, type CardModel } from '../dashboardModel';
import { brandFor, toneFor } from '../brands';
import { BrandMark } from './BrandIcon';
import { ASH_PARTICLES, STAKE_FX, planStake, prefersReducedMotion } from '../stakeFx';
import CancelGuide from './CancelGuide';

interface Props {
  card: CardModel;
  onDecide: (key: string, decision: CardDecision) => void;
  onCount: (key: string) => void;
  onUndo: (key: string) => void;
}

const ACTION_LABELS: Readonly<Record<CardAction, string>> = {
  keep: 'Keep',
  stake: 'Stake it',
  dismiss: 'Dismiss',
  count: 'Count it',
};

const DECISION_LABELS = { keep: 'Kept', stake: 'Staked', dismiss: 'Dismissed' } as const;

function Badge({ text, tone }: { text: string; tone: 'gold' | 'garlic' | 'muted' | 'blood' }) {
  const tones = {
    gold: 'border-gold/60 text-gold',
    garlic: 'border-garlic/60 text-garlic',
    muted: 'border-muted/60 text-muted',
    blood: 'border-blood-bright/60 text-blood-bright',
  } as const;
  return <span className={`rounded-md border bg-bg/70 px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{text}</span>;
}

const ICON_PROPS = { 'aria-hidden': true, focusable: 'false', viewBox: '0 0 24 24', fill: 'currentColor' } as const;

function GhostIcon({ className }: { className: string }) {
  return (
    <svg {...ICON_PROPS} className={className}>
      <path
        fillRule="evenodd"
        d="M12 2C8 2 5 5 5 9v11l2.3-2 2.3 2 2.4-2 2.4 2 2.3-2 2.3 2V9c0-4-3-7-7-7ZM9.5 8.5a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm5 0a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z"
      />
    </svg>
  );
}

/** Round avatar: the merchant's initial, or a ghost for a possibly cancelled vampire. The ash copy is stacked over it, hidden until the stake effect. */
function VampireIcon({ merchant, lapsed }: { merchant: string; lapsed: boolean }) {
  const brand = lapsed ? null : brandFor(merchant);
  const face = (extra: string, cls: string) => (
    <span className={`${cls} grid h-10 w-10 place-items-center rounded-full border border-white/15 text-base font-semibold ${extra}`}>
      {lapsed ? <GhostIcon className="h-6 w-6" /> : brand ? <BrandMark brand={brand} className="h-6 w-6" /> : merchant.trim().charAt(0).toUpperCase()}
    </span>
  );
  const tone = lapsed ? 'bg-surface-2 text-ghost' : brand ? 'bg-white/[0.07] text-bone' : `${toneFor(merchant)} text-bone`;
  return (
    <span className="vampire-icon relative inline-flex shrink-0" aria-hidden="true">
      {face(tone, 'vampire-icon__live')}
      {face('absolute inset-0 bg-surface-2', 'vampire-icon__ash')}
    </span>
  );
}
/** Strike, impact ring and ash for the staking effect. Decorative, inside the card, and never catches clicks. */
function StakeFx() {
  return (
    <span className="stake-fx" aria-hidden="true">
      <span className="stake-fx__impact" />
      <svg focusable="false" viewBox="0 0 64 64" className="stake-fx__stake">
        <path d="M6 58 14 40 46 8l10 10L24 50Z" fill="#8a5a3a" />
        <path d="M6 58 14 40l10 10Z" fill="#d8c2a0" />
        <path d="M46 8l10 10-4 4-10-10Z" fill="#5c3a22" />
        <path d="M20 44 44 20" stroke="#5c3a22" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {ASH_PARTICLES.map((p, i) => (
        <span
          key={i}
          className="stake-fx__ash"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--delay': `${p.delay}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}
/** One vampire: amount, cadence, dates, text badges and the decision buttons (design: VampireCard). */
export default function VampireCard({ card, onDecide, onCount, onUndo }: Props) {
  const { vampire, decision } = card;
  const staked = decision === 'stake';
  const headingId = `vampire-${vampire.key.replace(/[^A-Z0-9]+/gi, '-')}`;
  const guideId = `${headingId}-guide`;
  const [guideOpen, setGuideOpen] = useState(false);
  // True while the strike and ash effect plays. It never holds up the decision itself (see stakeFx.ts).
  const [fx, setFx] = useState(false);
  const fxTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(fxTimer.current), []);
  useEffect(() => {
    // Undo, Keep or Dismiss while the effect is playing ends it at once, so the card is never left half-animated.
    if (decision !== 'stake' && fx) {
      window.clearTimeout(fxTimer.current);
      setFx(false);
    }
  }, [decision, fx]);

  const stake = () => {
    const plan = planStake(staked, fx, prefersReducedMotion());
    if (plan.play) {
      setFx(true);
      fxTimer.current = window.setTimeout(() => setFx(false), STAKE_FX.totalMs);
    }
    if (plan.dispatch) onDecide(vampire.key, 'stake');
  };

  return (
    <article
      aria-labelledby={headingId}
      data-lapsed={vampire.possiblyCancelled}
      data-decision={decision}
      data-fx={fx ? 'playing' : undefined}
      className={`vampire-card panel relative flex flex-col gap-3 p-4 ${staked ? 'border-garlic/70!' : ''}`}
    >
      {fx && <StakeFx />}
      <div className="vampire-row grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1.5fr)_auto_auto_auto] lg:items-center lg:gap-5">
        <div className="flex min-w-0 items-center gap-3">
          <VampireIcon merchant={vampire.merchant} lapsed={vampire.possiblyCancelled} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 id={headingId} className={`text-lg font-semibold leading-tight text-bone ${staked ? 'line-through decoration-garlic decoration-2' : ''}`}>
              {vampire.merchant}
            </h3>
            <ul className="flex flex-wrap gap-1.5" aria-label="Details">
              <li>
                <Badge text={CADENCE_LABELS[vampire.cadence]} tone="muted" />
              </li>
              {vampire.priceChange && (
                <li>
                  <Badge
                    text={`${vampire.priceChange.direction === 'hike' ? 'Price hike' : 'Price drop'}: ${formatINR(vampire.priceChange.from)} → ${formatINR(vampire.priceChange.to)}`}
                    tone={vampire.priceChange.direction === 'hike' ? 'gold' : 'garlic'}
                  />
                </li>
              )}
              {card.duplicate && (
                <li>
                  <Badge text="Possible duplicate" tone="gold" />
                </li>
              )}
              {vampire.possiblyCancelled && (
                <li>
                  <Badge text="Possibly cancelled" tone="muted" />
                </li>
              )}
              {decision !== 'undecided' && (
                <li>
                  <Badge text={DECISION_LABELS[decision]} tone={staked ? 'garlic' : 'muted'} />
                </li>
              )}
            </ul>
          </div>
        </div>

        <p className={`text-xl font-bold sm:text-right lg:text-left ${staked ? 'text-garlic line-through decoration-2' : 'text-bone'}`}>
          {formatINR(vampire.currentAmount)}
        </p>

        <p className="text-sm text-muted lg:text-right">
          A year <span className="block text-base font-semibold text-bone lg:inline">{formatINR(vampire.annualDrain)}</span>
        </p>

        <div role="group" aria-label={`Decision for ${vampire.merchant}`} className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
          {card.actions.map((action) => {
            const pressed = action !== 'count' && decision === action;
            const primary = action === 'stake' || action === 'count';
            return (
              <button
                key={action}
                type="button"
                aria-pressed={action === 'count' ? undefined : pressed}
                onClick={() => (action === 'count' ? onCount(vampire.key) : action === 'stake' ? stake() : onDecide(vampire.key, action))}
                className={`rounded-lg px-4 py-2 text-sm ${primary ? 'btn-primary' : 'btn-ghost'} ${pressed ? 'ring-2 ring-garlic' : ''}`}
              >
                {ACTION_LABELS[action]}
              </button>
            );
          })}
          {card.canUndo && (
            <button
              type="button"
              onClick={() => onUndo(vampire.key)}
              className="rounded-md px-4 py-2 text-sm font-semibold text-muted underline underline-offset-4 hover:text-bone"
            >
              Undo
            </button>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <div>
          <dt className="text-muted">Last charge</dt>
          <dd className="text-bone">{formatShortDate(vampire.lastChargeDate)}</dd>
        </div>
        <div>
          <dt className="text-muted">Next expected</dt>
          <dd className="text-bone">{formatShortDate(vampire.nextExpectedDate)}</dd>
        </div>
      </dl>
      {staked ? (
        // Staked: the guide is expanded automatically (design: VampireCard).
        <section aria-labelledby={`${guideId}-heading`} className="flex flex-col gap-2">
          <h4 id={`${guideId}-heading`} className="font-semibold text-garlic">
            How to cancel
          </h4>
          <CancelGuide merchant={vampire.merchant} id={guideId} />
        </section>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={guideOpen}
            aria-controls={guideId}
            onClick={() => setGuideOpen((open) => !open)}
            className="self-start text-sm font-semibold text-bone underline underline-offset-4 hover:text-blood-bright"
          >
            How to cancel
          </button>
          {guideOpen && <CancelGuide merchant={vampire.merchant} id={guideId} />}
        </div>
      )}
    </article>
  );
}
