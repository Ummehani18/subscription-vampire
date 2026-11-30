import { useCallback, useState, type ReactNode } from 'react';
import type { Decision, Vampire } from '../../core/types';
import type { CardDecision } from '../appState';
import { buildDashboard } from '../dashboardModel';
import { Logo } from './art';
import CancelGuideModal from './CancelGuideModal';
import SidebarDrawer from './SidebarDrawer';
import BloodMeter from './BloodMeter';
import { hasStaked } from '../stakeList';
import { SORT_OPTIONS, sortCards, type SortKey } from '../sortCards';
import { STAKE_FX, prefersReducedMotion } from '../stakeFx';
import EmptyState from './EmptyState';
import PrivacyBadge from './PrivacyBadge';
import ExportButton from './ExportButton';
import SavingsBanner from './SavingsBanner';
import SkippedRowsNotice from './SkippedRowsNotice';
import VampireList from './VampireList';

interface Props {
  vampires: Vampire[];
  decisions: Readonly<Record<string, Decision>>;
  counted: ReadonlySet<string>;
  skippedRows: number;
  onDecide: (key: string, decision: CardDecision) => void;
  onCount: (key: string) => void;
  onUndo: (key: string) => void;
  onExport: () => void;
  /** "Clear all data" in the sidebar. The page also has its own button, so this is optional. */
  onClear?: () => void;
  /** The mobile drawer (under 1024 px). The header's menu button owns this state. */
  drawerOpen?: boolean;
  onDrawerClose?: () => void;
}

const ITEM =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-bone hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const ICONS = {
  home: <path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" />,
  guide: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  export: <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />,
  trash: <path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" />,
};

interface SidebarActions {
  canExport: boolean;
  onExport: () => void;
  onClear?: () => void;
  onGuide: () => void;
  /** Called after any item is chosen (the drawer closes itself). */
  onNavigate?: () => void;
}

/** The logo, the four links and the privacy caption. Shown in the desktop sidebar and in the mobile drawer. */
function SidebarBody({ canExport, onExport, onClear, onGuide, onNavigate }: SidebarActions) {
  const run = (action: () => void) => () => {
    onNavigate?.();
    action();
  };
  return (
    <>
      <div aria-hidden="true" className="px-1 pt-1">
        <Logo />
      </div>
      <nav aria-label="Dashboard">
        <ul className="flex flex-col gap-1">
          <li>
            <a href="#summary" aria-current="page" onClick={onNavigate} className={`${ITEM} border border-rose/25 bg-[rgb(201_42_94/0.22)]`}>
              <Icon>{ICONS.home}</Icon>
              Dashboard
            </a>
          </li>
          <li>
            <button type="button" onClick={run(onGuide)} className={ITEM}>
              <Icon>{ICONS.guide}</Icon>
              How to Cancel
            </button>
          </li>
          <li>
            <button type="button" onClick={run(onExport)} disabled={!canExport} className={ITEM}>
              <Icon>{ICONS.export}</Icon>
              Export List
            </button>
          </li>
          {onClear && (
            <li>
              <button type="button" onClick={run(onClear)} className={ITEM}>
                <Icon>{ICONS.trash}</Icon>
                Clear All Data
              </button>
            </li>
          )}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col items-center gap-2 pt-4 text-center text-xs text-muted">
        <PrivacyBadge />
      </div>
    </>
  );
}

/** Left sidebar from 1024 px. Below that the same body opens as a drawer (SidebarDrawer). */
function Sidebar(props: SidebarActions) {
  return (
    <aside className="dashboard-sidebar panel hidden flex-col gap-6 p-4 lg:flex">
      <SidebarBody {...props} />
    </aside>
  );
}
/** Fixed bottom tab bar below 1024 px: Home, Guide, Export (prototype mobile). */
function TabBar({ canExport, onExport, onGuide }: { canExport: boolean; onExport: () => void; onGuide: () => void }) {
  const tab = 'flex flex-1 flex-col items-center gap-1 py-2 text-xs text-bone hover:text-rose disabled:opacity-50';
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-20 border-t border-rose/20 bg-bg pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="mx-auto flex max-w-md items-stretch">
        <li className="flex flex-1">
          <a href="#top" className={tab}>
            <Icon>{ICONS.home}</Icon>
            Home
          </a>
        </li>
        <li className="flex flex-1">
          <button type="button" onClick={onGuide} className={tab}>
            <Icon>{ICONS.guide}</Icon>
            Guide
          </button>
        </li>
        <li className="flex flex-1">
          <button type="button" onClick={onExport} disabled={!canExport} className={tab}>
            <Icon>{ICONS.export}</Icon>
            Export
          </button>
        </li>
      </ul>
    </nav>
  );
}

export default function Dashboard({ vampires, decisions, counted, skippedRows, onExport, onClear, drawerOpen = false, onDrawerClose, ...handlers }: Props) {
  // Display order only; the detected vampires, decisions and totals are not changed by it.
  const [sort, setSort] = useState<SortKey>('cost-desc');
  // After a stake the Blood Meter waits for the card's effect before it drains (0 for every other change).
  const [drainDelay, setDrainDelay] = useState(0);
  // The How to Cancel dialog: null = closed, otherwise the chosen subscription's key (or null for the list).
  const [guide, setGuide] = useState<{ key: string | null } | null>(null);
  const openGuide = useCallback(() => setGuide({ key: null }), []);
  const closeGuide = useCallback(() => setGuide(null), []);
  const closeDrawer = useCallback(() => onDrawerClose?.(), [onDrawerClose]);
  if (vampires.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <SkippedRowsNotice count={skippedRows} />
        <EmptyState />
      </div>
    );
  }

  const model = buildDashboard(vampires, decisions, counted);
  const { toReview } = model.totals;
  const canExport = hasStaked(vampires, decisions);
  const sorted = (cards: typeof model.subscriptions) => sortCards(cards, sort);
  const listHandlers = {
    ...handlers,
    onDecide: (key: string, decision: CardDecision) => {
      setDrainDelay(decision === 'stake' && !prefersReducedMotion() ? STAKE_FX.drainDelayMs : 0);
      handlers.onDecide(key, decision);
    },
    onUndo: (key: string) => {
      setDrainDelay(0);
      handlers.onUndo(key);
    },
    onCount: (key: string) => {
      setDrainDelay(0);
      handlers.onCount(key);
    },
  };
  // The sidebar comes first in the DOM, so reading and Tab order match the visual order.
  // From 1024 px the page itself does not scroll: the sidebar and the summary stay in place and only
  // the list below the summary scrolls (.vampire-scroll in index.css). Below that, it is one normal page.
  return (
    <div className="dashboard-root flex flex-col gap-6">
      <SkippedRowsNotice count={skippedRows} />
      <div className="dashboard-grid">
        <Sidebar canExport={canExport} onExport={onExport} onClear={onClear} onGuide={openGuide} />
        <div className="dashboard-main flex min-w-0 flex-col gap-5">
          <section id="summary" aria-label="Summary" className="dashboard-summary scroll-mt-6">
            <BloodMeter yearlyDrain={model.totals.yearlyDrain} monthlyDrain={model.totals.monthlyDrain} fill={model.meterFill} drainDelayMs={drainDelay}>
              <SavingsBanner stakedCount={model.stakedCount} savedPerYear={model.totals.savedPerYear}>
                <ExportButton disabled={!canExport} onExport={onExport} />
              </SavingsBanner>
            </BloodMeter>
          </section>
          <div id="vampire-list" className="vampire-column flex min-h-0 min-w-0 scroll-mt-6 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="flex items-center gap-2 font-display text-xl text-bone">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-blood-bright" fill="currentColor">
                  <path d="M12 2C9 7 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-4-8-7-13Z" />
                </svg>
                {toReview === 0
                  ? 'Every vampire has been reviewed.'
                  : `${toReview} ${toReview === 1 ? 'vampire is' : 'vampires are'} feeding on you and waiting for review.`}
              </p>
              <label className="flex items-center gap-2 text-sm text-muted">
                Sort by:
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  className="rounded-lg border border-rose/30 bg-bg/60 px-2.5 py-1.5 text-bone"
                >
                  {SORT_OPTIONS.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="vampire-scroll min-h-0 min-w-0">
              <VampireList subscriptions={sorted(model.subscriptions)} other={sorted(model.other)} dismissed={sorted(model.dismissed)} {...listHandlers} />
            </div>
          </div>
        </div>
      </div>
      <TabBar canExport={canExport} onExport={onExport} onGuide={openGuide} />
      {drawerOpen && (
        <SidebarDrawer onClose={closeDrawer}>
          <SidebarBody canExport={canExport} onExport={onExport} onClear={onClear} onGuide={openGuide} onNavigate={closeDrawer} />
        </SidebarDrawer>
      )}
      {guide && (
        <CancelGuideModal
          cards={[...sorted(model.subscriptions), ...sorted(model.other)]}
          selectedKey={guide.key}
          onSelect={(key) => setGuide({ key })}
          onClose={closeGuide}
        />
      )}
    </div>
  );
}