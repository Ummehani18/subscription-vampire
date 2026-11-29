import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import BloodMeter from '../../src/ui/components/BloodMeter';
import Dashboard from '../../src/ui/components/Dashboard';
import { containerClassFor } from '../../src/ui/layout';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const SAMPLE = detectRecurring(parseStatement(read('../../data/sample-statement.csv')).transactions);
const noop = () => undefined;
const css = read('../../src/index.css');

describe('containerClassFor', () => {
  it('is widest for the landing page, wide for a dashboard with vampires, narrow otherwise', () => {
    expect(containerClassFor('dashboard', true)).toBe('max-w-6xl');
    expect(containerClassFor('dashboard', false)).toBe('max-w-3xl');
    expect(containerClassFor('upload', false)).toBe('max-w-[112rem]');
    expect(containerClassFor('mapping', true)).toBe('max-w-3xl');
  });
});

describe('Dashboard two-column markup', () => {
  const html = renderToStaticMarkup(
    createElement(Dashboard, {
      vampires: SAMPLE, decisions: {}, counted: new Set<string>(), skippedRows: 0,
      onDecide: noop, onCount: noop, onUndo: noop, onExport: noop,
    }),
  );

  it('puts the summary column before the first card', () => {
    const summaryAt = html.indexOf('aria-label="Summary"');
    expect(summaryAt).toBeGreaterThan(-1);
    expect(summaryAt).toBeLessThan(html.indexOf('<article'));
    expect(html).toContain('dashboard-grid');
    expect(html).toContain('vampire-column');
  });

  it('keeps meter, count, savings and export inside the summary column', () => {
    const start = html.indexOf('aria-label="Summary"');
    const end = html.indexOf('vampire-column');
    const summary = html.slice(start, end);
    expect(summary).toContain('Blood Meter');
    expect(html.indexOf('feeding on you')).toBeGreaterThan(end); // the list header sits above the list, below the summary
    expect(summary).toContain('Saved per year');
    expect(summary).toContain('Export Stake List');
  });
});

describe('Layout CSS', () => {
  it('switches to sidebar plus main column at 1024px', () => {
    expect(css).toMatch(/@media \(min-width:\s*1024px\)\s*{[^@]*\.dashboard-grid\s*{[^}]*grid-template-columns/);
  });

  it('fixes the page height and scrolls only the list, when the window is at least 1024 wide and 640 tall', () => {
    const block = /@media \(min-width:\s*1024px\) and \(min-height:\s*640px\)\s*{([\s\S]*?)\n}\n/.exec(css)?.[1] ?? '';
    expect(block).toMatch(/\.has-sidebar\s*{[^}]*height:\s*100dvh[^}]*overflow:\s*hidden/);
    expect(block).toMatch(/\.vampire-scroll\s*{[^}]*overflow-y:\s*auto/);
    expect(block).toMatch(/\.dashboard-summary\s*{[^}]*flex:\s*none/);
    expect(block).toMatch(/\.dashboard-sidebar\s*{[^}]*overflow-y:\s*auto/);
  });

  it('shows the sidebar only from lg and the tab bar only below lg', () => {
    const withSidebar = renderToStaticMarkup(
      createElement(Dashboard, {
        vampires: SAMPLE, decisions: {}, counted: new Set<string>(), skippedRows: 0,
        onDecide: noop, onCount: noop, onUndo: noop, onExport: noop, onClear: noop,
      }),
    );
    expect(withSidebar).toMatch(/<aside[^>]*class="[^"]*\bhidden\b[^"]*\blg:flex\b/);
    expect(withSidebar).toMatch(/<nav aria-label="Quick navigation"[^>]*class="[^"]*\blg:hidden\b/);
    for (const label of ['Dashboard', 'How to Cancel', 'Export List', 'Clear All Data', 'Home', 'Guide']) expect(withSidebar).toContain(label);
  });

  it('draws the Blood Meter as a ring with an accessible label', () => {
    const html = renderToStaticMarkup(createElement(BloodMeter, { yearlyDrain: 1, monthlyDrain: 0, fill: 0.5 }));
    expect(html).toContain('role="img"');
    expect(html).toContain('blood-ring-fill');
  });
});
