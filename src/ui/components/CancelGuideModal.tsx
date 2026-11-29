import { formatINR } from '../../core/amounts';
import { CADENCE_LABELS, type CardModel } from '../dashboardModel';
import { MerchantAvatar } from './BrandIcon';
import CancelGuide from './CancelGuide';
import ModalShell from './ModalShell';
import { Web } from './PageWebs';

interface Props {
  /** Subscriptions the user can choose from (not dismissed ones). */
  cards: readonly CardModel[];
  /** The chosen subscription's key, or null to show the list. */
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  /** Must be stable (useCallback). */
  onClose: () => void;
}

/**
 * "How to Cancel": the steps for one subscription, or a list to choose from. The steps, their
 * "Last verified" date and help-page link come from src/data/cancelGuides.ts, which only has
 * checked guides for a few merchants; every other merchant shows clearly labelled general steps.
 */
export default function CancelGuideModal({ cards, selectedKey, onSelect, onClose }: Props) {
  const selected = selectedKey === null ? undefined : cards.find((c) => c.vampire.key === selectedKey);

  return (
    <ModalShell
      title="How to Cancel"
      onClose={onClose}
      className="max-w-xl"
      decoration={<Web className="pointer-events-none left-0 top-0 h-28! w-28! opacity-40!" />}
    >
      {selected ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <MerchantAvatar merchant={selected.vampire.merchant} className="h-14 w-14" />
            <div className="min-w-0">
              <h3 className="font-display text-2xl leading-tight text-bone">{selected.vampire.merchant}</h3>
              <p className="text-sm text-muted">
                {formatINR(selected.vampire.currentAmount)} · {CADENCE_LABELS[selected.vampire.cadence]}
              </p>
            </div>
          </div>
          <CancelGuide merchant={selected.vampire.merchant} />
          {cards.length > 1 && (
            <button type="button" onClick={() => onSelect(null)} className="btn-ghost self-start rounded-lg px-4 py-2 text-sm">
              Choose another subscription
            </button>
          )}
        </div>
      ) : cards.length === 0 ? (
        <p className="text-muted">There are no subscriptions to show a guide for.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-muted">Choose a subscription to see how to cancel it.</p>
          <ul className="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto p-1">
            {cards.map(({ vampire }) => (
              <li key={vampire.key}>
                <button
                  type="button"
                  onClick={() => onSelect(vampire.key)}
                  className="flex w-full items-center gap-3 rounded-xl border border-rose/20 bg-white/5 px-3 py-2.5 text-left hover:bg-white/10"
                >
                  <MerchantAvatar merchant={vampire.merchant} className="h-10 w-10" />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold text-bone">{vampire.merchant}</span>
                    <span className="text-xs text-muted">
                      {formatINR(vampire.currentAmount)} · {CADENCE_LABELS[vampire.cadence]}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <img
        src="/images/ghost-mobile.png"
        alt=""
        aria-hidden="true"
        width={266}
        height={235}
        decoding="async"
        className="pointer-events-none ml-auto mt-4 h-auto w-16 select-none sm:w-20"
      />
    </ModalShell>
  );
}
