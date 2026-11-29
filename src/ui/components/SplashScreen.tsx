import { useEffect, useRef } from 'react';
import PageWebs from './PageWebs';

/** The splash shows on every page load or fresh open. Nothing is stored, so a reload shows it again. */
export const SPLASH_MS = 3000;

/** Calls `onDone` after `ms`. Returns a function that cancels the timer (used as the effect cleanup). */
export function scheduleSplash(
  onDone: () => void,
  ms: number,
  timers: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout } = globalThis,
): () => void {
  const id = timers.setTimeout(onDone, ms);
  return () => timers.clearTimeout(id);
}

interface Props {
  onDone: () => void;
  durationMs?: number;
}

/**
 * Full-viewport splash: the crowned ghost on a solid dark background, nothing else.
 * It covers the app, which is already mounted underneath, so initialisation is not
 * delayed. After `durationMs` it calls `onDone`; the timer is cleared on unmount.
 */
export default function SplashScreen({ onDone, durationMs = SPLASH_MS }: Props) {
  // Keep the latest callback without restarting the timer when the parent re-renders.
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => scheduleSplash(() => done.current(), durationMs), [durationMs]);

  return (
    <div className="splash" role="status" aria-label="Loading Subscription Vampire" style={{ ['--splash-ms' as string]: `${durationMs}ms` }}>
      <PageWebs />
      <img
        src="/images/ghost-happy-hero.png"
        alt=""
        width={640}
        height={591}
        decoding="async"
        className="splash__ghost"
      />
    </div>
  );
}
