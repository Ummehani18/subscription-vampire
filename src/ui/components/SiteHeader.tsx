import { useEffect, useRef, useState } from 'react';
import { attachEscape } from '../overlay';
import { Logo } from './art';
import { INFO_LINKS, type InfoKey } from './infoContent';

interface Props {
  /** Show the page links (only the landing page has content for them). */
  showNav: boolean;
  /** Keep the heading for screen readers but hide it visually (the dashboard sidebar carries the logo from 1024 px). */
  hideOnDesktop?: boolean;
  /** Opens the modal for a link. */
  onOpen?: (key: InfoKey) => void;
  /** Start with the mobile menu open (for tests). */
  defaultMenuOpen?: boolean;
  /** Dashboard only: shows a menu button below 1024 px that opens the sidebar drawer. */
  onToggleDrawer?: () => void;
  drawerOpen?: boolean;
}

const LINK = 'rounded-md px-1 py-1 text-sm text-bone underline-offset-4 hover:text-rose hover:underline';

/** Desktop: the links sit in the header. Below 768 px: a hamburger toggles a dropdown menu. */
export default function SiteHeader({ showNav, hideOnDesktop = false, onOpen, defaultMenuOpen = false, onToggleDrawer, drawerOpen = false }: Props) {
  const [menuOpen, setMenuOpen] = useState(defaultMenuOpen);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const detachEscape = attachEscape(document, () => {
      setMenuOpen(false);
      toggleRef.current?.focus();
    });
    const onPointerDown = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      detachEscape();
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  const choose = (key: InfoKey) => {
    setMenuOpen(false);
    onOpen?.(key);
  };

  return (
    <header ref={headerRef} className={`relative z-30 flex items-center justify-between gap-4 ${hideOnDesktop ? 'lg:sr-only' : ''}`}>
      <Logo heading />
      {onToggleDrawer && (
        <button
          id="dashboard-menu-toggle"
          type="button"
          aria-expanded={drawerOpen}
          aria-controls="dashboard-drawer"
          aria-haspopup="dialog"
          aria-label="Open menu"
          onClick={onToggleDrawer}
          className="grid h-10 w-10 place-items-center rounded-lg border border-rose/30 text-bone hover:bg-white/10 lg:hidden"
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}
      {showNav && (
        <>
          <nav aria-label="Page sections" className="hidden md:block">
            <ul className="flex items-center gap-6">
              {INFO_LINKS.map(({ key, label }) => (
                <li key={key}>
                  <button type="button" onClick={() => choose(key)} className={LINK}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:hidden">
            <button
              ref={toggleRef}
              id="site-menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-rose/30 text-bone hover:bg-white/10"
            >
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
            {menuOpen && (
              <nav id="site-menu" aria-label="Page sections" className="panel absolute right-0 top-full z-40 mt-2 w-56 max-w-[calc(100vw-1.5rem)] p-2">
                <ul className="flex flex-col">
                  {INFO_LINKS.map(({ key, label }) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => choose(key)}
                        className="w-full rounded-lg px-3 py-2.5 text-left text-bone hover:bg-white/10"
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </>
      )}
    </header>
  );
}
