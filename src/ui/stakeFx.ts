/**
 * The staking effect: a stake strikes the card, the card crumbles to ash, then the Blood Meter drains.
 * The effect is purely visual. "Stake it" still dispatches the same `decide` action at once, so the
 * decision, totals and Undo are correct from the first frame, whatever happens to the animation.
 */
export const STAKE_FX = {
  /** The card's effect (strike, impact, ash) is over after this long. */
  totalMs: 1400,
  /** The Blood Meter waits for the strike and the ash before it starts to drain. */
  drainDelayMs: 750,
} as const;

export interface StakePlan {
  /** Send `decide: stake` to the app (never twice for a card that is already staked). */
  dispatch: boolean;
  /** Play the strike and ash effect on the card. */
  play: boolean;
  /** How long the Blood Meter waits before it starts to drain. */
  drainDelayMs: number;
}

/**
 * What a click on "Stake it" does. A card that is already staked ignores the click (no second
 * dispatch, no replay), and a reduced-motion user gets the change at once with no effect.
 */
export function planStake(alreadyStaked: boolean, playing: boolean, reducedMotion: boolean): StakePlan {
  if (alreadyStaked || playing) return { dispatch: false, play: false, drainDelayMs: 0 };
  if (reducedMotion) return { dispatch: true, play: false, drainDelayMs: 0 };
  return { dispatch: true, play: true, drainDelayMs: STAKE_FX.drainDelayMs };
}

export function prefersReducedMotion(win: Pick<Window, 'matchMedia'> | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  try {
    return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

export interface AshParticle {
  /** Start position across the card, in percent. */
  x: number;
  y: number;
  /** Where it drifts to, in px. */
  dx: number;
  dy: number;
  size: number;
  /** Seconds after the strike. */
  delay: number;
}

/** A fixed, small set of particles (no randomness, so renders are stable and the cost is bounded). */
export const ASH_PARTICLES: readonly AshParticle[] = Array.from({ length: 14 }, (_, i) => ({
  x: 6 + ((i * 37) % 88),
  y: 18 + ((i * 23) % 50),
  dx: ((i % 5) - 2) * 9 + (i % 2 === 0 ? 6 : -6),
  dy: 34 + ((i * 13) % 30),
  size: 3 + (i % 3),
  delay: 0.36 + (i % 7) * 0.04,
}));
