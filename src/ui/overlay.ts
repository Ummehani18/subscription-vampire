/** Small DOM helpers for the menu and modals. Kept separate and dependency-free so they can be tested without a browser. */

type KeyTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** Calls `onEscape` when Escape is pressed. Returns the cleanup that removes the listener. */
export function attachEscape(target: KeyTarget, onEscape: () => void): () => void {
  const handler = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Escape') onEscape();
  };
  target.addEventListener('keydown', handler);
  return () => target.removeEventListener('keydown', handler);
}

/** Stops the page behind a modal from scrolling. Returns the function that restores the previous value. */
export function lockScroll(body: { style: { overflow: string } }): () => void {
  const previous = body.style.overflow;
  body.style.overflow = 'hidden';
  return () => {
    body.style.overflow = previous;
  };
}

/** Where Tab should go inside a dialog: wrap from the last item to the first, and from the first back to the last on Shift+Tab. */
export function tabWrapTarget<T>(items: readonly T[], active: T | null, shift: boolean): T | null {
  if (items.length === 0) return null;
  const first = items[0] as T;
  const last = items[items.length - 1] as T;
  if (shift && (active === first || active === null || !items.includes(active))) return last;
  if (!shift && (active === last || active === null || !items.includes(active))) return first;
  return null;
}
