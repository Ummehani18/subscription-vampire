import type { Vampire } from '../core/types';

export type SortKey = 'cost-desc' | 'cost-asc' | 'name' | 'next';

export const SORT_OPTIONS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: 'cost-desc', label: 'Highest cost' },
  { key: 'cost-asc', label: 'Lowest cost' },
  { key: 'name', label: 'Name (A to Z)' },
  { key: 'next', label: 'Next charge' },
];

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Annual cost, then name and key, the same tie-break the detector uses. */
const byCostDesc = (a: Vampire, b: Vampire) =>
  b.annualDrain - a.annualDrain || text(a.merchant, b.merchant) || text(a.key, b.key);

const COMPARE: Record<SortKey, (a: Vampire, b: Vampire) => number> = {
  'cost-desc': byCostDesc,
  'cost-asc': (a, b) => -byCostDesc(a, b),
  name: (a, b) => text(a.merchant.toLowerCase(), b.merchant.toLowerCase()) || text(a.key, b.key),
  next: (a, b) => text(a.nextExpectedDate, b.nextExpectedDate) || byCostDesc(a, b),
};

/** A sorted copy for display only. The detected vampires, decisions and totals are not touched. */
export function sortCards<T extends { vampire: Vampire }>(cards: readonly T[], key: SortKey): T[] {
  const compare = COMPARE[key];
  return [...cards].sort((a, b) => compare(a.vampire, b.vampire));
}
