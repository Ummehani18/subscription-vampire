import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { attachEscape, lockScroll, tabWrapTarget } from '../overlay';
import { Web } from './PageWebs';

interface Props {
  /** Must be stable (useCallback), or the listeners are re-attached on every render. */
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
const DESKTOP = '(min-width: 1024px)';

/**
 * The dashboard sidebar as a slide-in drawer for screens under 1024 px. A dimmed backdrop covers the
 * page; Escape, the close button, a click on the backdrop and choosing an item (the caller's job)
 * close it. The page behind cannot scroll, Tab stays inside the drawer, and focus returns to the menu
 * button. It closes by itself if the window grows to the desktop layout, where the sidebar is built in.
 */
export default function SidebarDrawer({ onClose, children }: Props) {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const items = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    // First control after the close button, so the first thing read is the navigation.
    (items()[1] ?? items()[0])?.focus();
    const unlock = lockScroll(document.body);
    const detach = attachEscape(document, onClose);
    const media = window.matchMedia?.(DESKTOP);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) onClose();
    };
    media?.addEventListener('change', onChange);
    return () => {
      detach();
      unlock();
      media?.removeEventListener('change', onChange);
      const toggle = document.getElementById('dashboard-menu-toggle');
      if (toggle && toggle.offsetParent !== null) toggle.focus();
    };
  }, [onClose]);

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const target = tabWrapTarget(items, document.activeElement as HTMLElement | null, event.shiftKey);
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  return (
    <div className="drawer-backdrop lg:hidden" onMouseDown={handleBackdrop}>
      <aside
        ref={panelRef}
        id="dashboard-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        onKeyDown={handleKeyDown}
        className="drawer-panel panel flex flex-col gap-6 p-4"
      >
        <Web className="pointer-events-none bottom-0 left-0 h-24! w-24! -scale-y-100 opacity-40!" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-rose/30 text-bone hover:bg-white/10"
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {children}
      </aside>
    </div>
  );
}
