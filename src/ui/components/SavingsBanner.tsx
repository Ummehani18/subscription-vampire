import type { ReactNode } from 'react';
import { formatINR } from '../../core/amounts';
import type { Paise } from '../../core/types';

interface Props {
  stakedCount: number;
  savedPerYear: Paise;
  /** Extra controls under the figures (the Export button). */
  children?: ReactNode;
}

/** "You staked N vampires and saved ₹X a year" (design: SavingsBanner). Always shows "Saved per year" (Req 6.1). */
export default function SavingsBanner({ stakedCount, savedPerYear, children }: Props) {
  return (
    <section
      aria-label="Savings"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-2xl border border-garlic/30 bg-bg/50 px-5 py-4"
    >
      <p className="text-bone [&_strong]:block [&_strong]:text-3xl [&_strong]:font-bold">
        Saved per year: <strong className="text-garlic">{formatINR(savedPerYear)}</strong>
      </p>
      {stakedCount > 0 ? (
        <p className="text-sm text-garlic">
          You staked {stakedCount} {stakedCount === 1 ? 'vampire' : 'vampires'} and saved {formatINR(savedPerYear)} a year.
        </p>
      ) : (
        <p className="text-sm text-muted">Stake a vampire to see what you could save.</p>
      )}
      {children}
    </section>
  );
}
