import { useEffect, useId, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { attachEscape, lockScroll, tabWrapTarget } from '../overlay';

interface Props {
  title: string;
  /** Must be stable (useCallback), or the dialog's listeners are re-attached on every render. */
  onClose: () => void;
  children: ReactNode;
  /** Extra classes for the card, e.g. a wider max width. */
  className?: string;
  /** Decorative content drawn inside the card, behind the text (aria-hidden by the caller). */
  decoration?: ReactNode;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Where focus goes when the opener no longer exists (a menu item that closed its own menu). */
const FALLBACK_OPENERS = ['dashboard-menu-toggle', 'site-menu-toggle'];

/**
 * A dark gothic dialog over a dimmed, blurred page. Escape, the close button and a click on
 * the backdrop close it; the page behind cannot scroll; focus starts on the close button,
 * stays inside the dialog and returns to what opened it.
 */
export default function ModalShell({ title, onClose, children, className = 'max-w-lg', decoration }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const unlock = lockScroll(document.body);
    const detach = attachEscape(document, onClose);
    return () => {
      detach();
      unlock();
      if (opener && opener !== document.body && opener.isConnected) {
        opener.focus();
        return;
      }
      for (const id of FALLBACK_OPENERS) {
        const fallback = document.getElementById(id);
        if (fallback && fallback.offsetParent !== null) {
          fallback.focus();
          return;
        }
      }
    };
  }, [onClose]);

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const target = tabWrapTarget(items, document.activeElement as HTMLElement | null, event.shiftKey);
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={handleBackdrop}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
        className={`modal-card panel relative w-full p-6 sm:p-8 ${className}`}
      >
        {decoration}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-rose/30 text-bone hover:bg-white/10"
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <h2 id={titleId} className="relative mb-4 pr-10 font-display text-3xl text-bone">
          {title}
        </h2>
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}
