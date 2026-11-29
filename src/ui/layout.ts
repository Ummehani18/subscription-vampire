import type { Stage } from './appState';
/**
 * Page width for each screen. The dashboard with vampires needs room for the
 * sidebar plus the main column, and the landing page needs room for the hero
 * scene; every other screen keeps the narrow reading width. Full class names are
 * written out so Tailwind can find them.
 */
export function containerClassFor(stage: Stage, hasVampires: boolean): 'max-w-6xl' | 'max-w-[112rem]' | 'max-w-3xl' {
  if (stage === 'dashboard' && hasVampires) return 'max-w-6xl';
  if (stage === 'upload') return 'max-w-[112rem]';
  return 'max-w-3xl';
}
