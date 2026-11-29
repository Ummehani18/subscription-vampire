import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import { CANCEL_GUIDES, VERIFY_NOTE } from '../../src/data/cancelGuides';
import BloodMeter from '../../src/ui/components/BloodMeter';
import CancelGuideModal from '../../src/ui/components/CancelGuideModal';
import Dashboard from '../../src/ui/components/Dashboard';
import SidebarDrawer from '../../src/ui/components/SidebarDrawer';
import SiteHeader from '../../src/ui/components/SiteHeader';
import { buildDashboard } from '../../src/ui/dashboardModel';
import { BRAND_GLYPHS } from '../../src/ui/brandGlyphs';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');
const SAMPLE = detectRecurring(parseStatement(read('../../data/sample-statement.csv')).transactions);
const noop = () => undefined;
const decode = (html: string) => html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

const dashboard = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(Dashboard, {
      vampires: SAMPLE, decisions: {}, counted: new Set<string>(), skippedRows: 0,
      onDecide: noop, onCount: noop, onUndo: noop, onExport: noop, onClear: noop, ...props,
    }),
  );

describe('Mobile sidebar drawer', () => {
  it('the dashboard header has a menu button below 1024px that controls the drawer', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader, { showNav: false, hideOnDesktop: true, onToggleDrawer: noop, drawerOpen: false }));
    const toggle = /<button[^>]*id="dashboard-menu-toggle"[^>]*>/.exec(html)?.[0] ?? '';
    expect(toggle).toContain('aria-expanded="false"');
    expect(toggle).toContain('aria-controls="dashboard-drawer"');
    expect(toggle).toContain('aria-label="Open menu"');
    expect(toggle).toMatch(/class="[^"]*\blg:hidden\b/);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it('has no menu button on screens other than the dashboard', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader, { showNav: true }));
    expect(html).not.toContain('dashboard-menu-toggle');
  });

  it('is closed until opened, and the desktop sidebar is separate and unchanged', () => {
    const closed = dashboard();
    expect(closed).not.toContain('id="dashboard-drawer"');
    expect(closed).toMatch(/<aside class="dashboard-sidebar panel hidden flex-col gap-6 p-4 lg:flex"/);
    const open = dashboard({ drawerOpen: true, onDrawerClose: noop });
    expect(open).toContain('id="dashboard-drawer"');
    // The desktop sidebar is still there, with the same classes.
    expect(open).toMatch(/<aside class="dashboard-sidebar panel hidden flex-col gap-6 p-4 lg:flex"/);
  });

  it('is a modal dialog with a backdrop, a close button and the four navigation items', () => {
    const html = dashboard({ drawerOpen: true, onDrawerClose: noop });
    const drawer = html.slice(html.indexOf('class="drawer-backdrop'), html.indexOf('</aside>', html.indexOf('id="dashboard-drawer"')));
    expect(drawer).toMatch(/class="drawer-backdrop lg:hidden"/);
    expect(drawer).toMatch(/<aside id="dashboard-drawer" role="dialog" aria-modal="true" aria-label="Menu"/);
    expect(drawer).toContain('aria-label="Close menu"');
    for (const label of ['Dashboard', 'How to Cancel', 'Export List', 'Clear All Data']) expect(drawer).toContain(label);
    expect(drawer).toContain('Subscription'); // the branding
    expect(drawer).toContain('Your statement never leaves this browser.');
    expect(drawer).toContain('class="web '); // the spider web
  });

  it('is hidden at the desktop breakpoint and cannot cause sideways scrolling', () => {
    const backdrop = /\.drawer-backdrop\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(backdrop).toContain('position: fixed');
    expect(backdrop).toContain('inset: 0');
    expect(backdrop).toMatch(/background:\s*rgb\(8 3 14 \/ 0\.62\)/);
    const panel = /\.drawer-panel\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(panel).toContain('max-width: 85vw');
    expect(panel).toContain('overflow-x: hidden');
    expect(panel).toContain('overflow-y: auto');
  });

  it('closes on Escape, backdrop, item choice and growing to desktop; locks scroll; returns focus (source check)', () => {
    const src = read('../../src/ui/components/SidebarDrawer.tsx');
    expect(src).toContain('attachEscape(document, onClose)');
    expect(src).toContain('lockScroll(document.body)');
    expect(src).toContain('event.target === event.currentTarget');
    expect(src).toContain("'(min-width: 1024px)'");
    expect(src).toContain("getElementById('dashboard-menu-toggle')");
    expect(src).toContain('tabWrapTarget');
    const dash = read('../../src/ui/components/Dashboard.tsx');
    expect(dash).toContain('onNavigate={closeDrawer}');
    expect(dash).toMatch(/const run = \(action: \(\) => void\) => \(\) => {\s*onNavigate\?\.\(\);\s*action\(\);/);
  });

  it('App wires the header button to the drawer state', () => {
    const app = read('../../src/ui/App.tsx');
    expect(app).toContain('onToggleDrawer={onDashboard ?');
    expect(app).toContain('drawerOpen={drawerOpen}');
    expect(app).toContain('onDrawerClose={closeDrawer}');
  });

  it('renders on its own, with children', () => {
    const html = renderToStaticMarkup(createElement(SidebarDrawer, { onClose: noop, children: createElement('p', null, 'Body') }));
    expect(html).toContain('>Body<');
  });
});

describe('How to Cancel dialog', () => {
  const model = buildDashboard(SAMPLE, {}, new Set());
  const cards = [...model.subscriptions, ...model.other];
  const render = (selectedKey: string | null, list = cards) =>
    decode(renderToStaticMarkup(createElement(CancelGuideModal, { cards: list, selectedKey, onSelect: noop, onClose: noop })));

  it('without a selection it asks the user to choose, and lists every subscription with its logo', () => {
    const html = render(null);
    expect(html).toMatch(/role="dialog"[^>]*aria-modal="true"/);
    expect(html).toMatch(/<h2[^>]*>How to Cancel<\/h2>/);
    expect(html).toContain('Choose a subscription to see how to cancel it.');
    for (const { vampire } of cards) expect(html).toContain(`>${vampire.merchant}</span>`);
    expect(html).toContain(BRAND_GLYPHS.netflix.path);
    expect(html).not.toContain('Last verified');
    expect(html).not.toContain(VERIFY_NOTE);
  });

  it('shows the checked steps, brand icon, name, verification date and caution for a verified merchant', () => {
    const html = render('SPOTIFY');
    expect(html).toMatch(/<h3[^>]*>Spotify<\/h3>/);
    expect(html).toContain(BRAND_GLYPHS.spotify.path);
    for (const step of CANCEL_GUIDES.Spotify?.steps ?? []) expect(html).toContain(step);
    expect(html).toContain('Last verified: 22 Nov 2026');
    expect(html).toContain(CANCEL_GUIDES.Spotify?.url);
    expect(html).toContain(`${VERIFY_NOTE}.`);
    expect(html).toContain('class="guide-steps');
    expect(html).toContain('Choose another subscription');
    expect(html).not.toContain('Choose a subscription to see');
  });

  it('shows each merchant its own steps, not another one\'s', () => {
    const netflix = render('NETFLIX');
    expect(netflix).toContain(CANCEL_GUIDES.Netflix?.steps[0]);
    expect(netflix).not.toContain(CANCEL_GUIDES.Spotify?.steps[0]);
    const chatgpt = render('CHATGPT');
    expect(chatgpt).toContain(CANCEL_GUIDES.ChatGPT?.steps[0]);
    expect(chatgpt).not.toContain(CANCEL_GUIDES.Netflix?.steps[0]);
  });

  it('for a merchant without a checked guide, says the steps are general and invents no date or link', () => {
    const html = render('CULT.FIT');
    expect(html).toMatch(/<h3[^>]*>Cult\.fit<\/h3>/);
    expect(html).toContain("General steps: we don't have a checked guide for this merchant.");
    expect(html).not.toContain('Last verified');
    expect(html).not.toContain('help page');
    expect(html).not.toMatch(/href=/);
    expect(html).toContain(`${VERIFY_NOTE}.`);
  });

  it('falls back to the list when the chosen key is unknown, and to a plain message with no subscriptions', () => {
    expect(render('NOPE')).toContain('Choose a subscription to see how to cancel it.');
    expect(render(null, [])).toContain('There are no subscriptions to show a guide for.');
  });

  it('has a decorative web and ghost, hidden from assistive tech, and the shared dialog behaviour', () => {
    const html = render('SPOTIFY');
    expect(html).toContain('src="/images/ghost-mobile.png"');
    expect(html).toMatch(/<img[^>]*ghost-mobile\.png[^>]*aria-hidden="true"/);
    expect(html).toContain('class="web ');
    expect(html).toContain('aria-label="Close"');
    expect(read('../../src/ui/components/ModalShell.tsx')).toContain('attachEscape(document, onClose)');
  });

  it('is reachable from the sidebar, the drawer and the mobile tab bar, and every one opens the list first', () => {
    const dash = read('../../src/ui/components/Dashboard.tsx');
    expect(dash).toContain('onClick={run(onGuide)}');
    expect(dash).toContain('onClick={onGuide} className={tab}');
    expect(dash).toContain('const openGuide = useCallback(() => setGuide({ key: null }), [])');
    expect(dash).toContain('onSelect={(key) => setGuide({ key })}');
    const html = dashboard();
    expect(html).not.toContain('role="dialog"'); // closed until opened
    expect(html).toMatch(/<button type="button" class="flex w-full[^"]*">(?:<svg[\s\S]*?<\/svg>)How to Cancel<\/button>/);
  });

  it('does not offer dismissed subscriptions', () => {
    const dismissed = buildDashboard(SAMPLE, { NETFLIX: 'dismiss' }, new Set());
    const list = [...dismissed.subscriptions, ...dismissed.other];
    expect(list.some((c) => c.vampire.key === 'NETFLIX')).toBe(false);
  });
});

describe('Blood Meter look', () => {
  const render = (fill: number) =>
    renderToStaticMarkup(createElement(BloodMeter, { yearlyDrain: 5425100, monthlyDrain: 452092, fill }));

  it('uses a dark-to-bright blood gradient on the arc, with a highlight and a dark pool behind the amount', () => {
    const html = render(0.6);
    const gradient = /<linearGradient id="([^"]+-blood)"[\s\S]*?<\/linearGradient>/.exec(html);
    expect(gradient).not.toBeNull();
    expect(gradient?.[0]).toContain('stop-color="#4a0610"');
    expect(gradient?.[0]).toContain('stop-color="#d1243a"');
    expect(html).toContain(`stroke="url(#${gradient?.[1]})"`);
    expect(html).toContain('<radialGradient');
    expect(html).toMatch(/stroke="rgb\(255 190 190 \/ 0\.35\)"/); // the highlight
    expect(css).toMatch(/\.blood-gauge\s*{[^}]*drop-shadow/);
  });

  it('has small, faint bubbles that stay away from the amount in the middle', () => {
    const html = render(0.6);
    const bubbles = [...html.matchAll(/<circle class="blood-bubble" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"[^>]*fill-opacity="([\d.]+)"/g)];
    expect(bubbles.length).toBeGreaterThanOrEqual(6);
    for (const [, x, y, r, opacity] of bubbles) {
      expect(Number(r)).toBeLessThanOrEqual(2.5);
      expect(Number(opacity)).toBeLessThanOrEqual(0.6);
      const insideAmount = Number(x) > 45 && Number(x) < 115 && Number(y) > 60 && Number(y) < 100;
      expect(insideAmount).toBe(false);
    }
  });

  it('shows no bubbles when nothing is left to drain, and keeps the numbers and label unchanged', () => {
    expect(render(0)).not.toContain('blood-bubble');
    const html = render(1);
    expect(html).toContain('aria-label="Blood Meter 100% full: ₹54,251.00 a year is still being drained."');
    expect(html).toContain('₹54,251.00');
    expect(html).toContain('₹4,520.92');
    expect(html).toContain('stroke-dashoffset="0"');
  });

  it('keeps all decoration out of the accessibility tree', () => {
    const html = render(0.5);
    const svg = /<svg viewBox="0 0 160 160"[\s\S]*?<\/svg>/.exec(html)?.[0] ?? '';
    expect(svg).toMatch(/<\/defs><g aria-hidden="true">/);
    expect(svg.match(/role="img"/g)).toHaveLength(1);
  });

  it('animates gently and turns the bubble motion off under reduced motion', () => {
    const bubble = /\.blood-bubble\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(bubble).toMatch(/animation:\s*bubble-drift 7s ease-in-out/);
    expect(bubble).toContain('infinite');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.blood-bubble\s*{\s*animation:\s*none/);
    const drift = /@keyframes bubble-drift\s*{([\s\S]*?)\n}/.exec(css)?.[1] ?? '';
    expect(drift).not.toMatch(/scale|rotate|blur/);
  });
});
