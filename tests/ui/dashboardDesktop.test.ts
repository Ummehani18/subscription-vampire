import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import type { Vampire } from '../../src/core/types';
import { BRAND_GLYPHS } from '../../src/ui/brandGlyphs';
import { brandFor, glyphColour } from '../../src/ui/brands';
import Dashboard from '../../src/ui/components/Dashboard';
import { SORT_OPTIONS, sortCards, type SortKey } from '../../src/ui/sortCards';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');
const SAMPLE = detectRecurring(parseStatement(read('../../data/sample-statement.csv')).transactions);
const noop = () => undefined;
const render = (vampires: Vampire[]) =>
  renderToStaticMarkup(
    createElement(Dashboard, { vampires, decisions: {}, counted: new Set<string>(), skippedRows: 0, onDecide: noop, onCount: noop, onUndo: noop, onExport: noop, onClear: noop }),
  );
const cards = (html: string) => html.match(/<article[\s\S]*?<\/article>/g) ?? [];
const names = (html: string) => cards(html).map((a) => /<h3[^>]*>([^<]*)<\/h3>/.exec(a)?.[1]);

describe('Scroll structure', () => {
  const html = render(SAMPLE);

  it('has the sidebar, then the summary, then the sorted list inside its own scroll container', () => {
    const order = ['<aside', 'id="summary"', 'id="vampire-list"', 'class="vampire-scroll'].map((s) => html.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The summary is not inside the scroll container, and the first card is.
    expect(html.indexOf('<article')).toBeGreaterThan(html.indexOf('class="vampire-scroll'));
    expect(html.indexOf('id="summary"')).toBeLessThan(html.indexOf('class="vampire-scroll'));
  });

  it('locks the page and scrolls only the list on desktop windows, and is a normal page otherwise', () => {
    const fixed = /@media \(min-width:\s*1024px\) and \(min-height:\s*640px\)\s*{([\s\S]*?)\n}\n/.exec(css)?.[1] ?? '';
    expect(fixed).toMatch(/\.has-sidebar\s*{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden/);
    expect(fixed).toMatch(/\.vampire-scroll\s*{[^}]*flex:\s*1;[^}]*overflow-y:\s*auto/);
    expect(fixed).toMatch(/\.dashboard-summary\s*{[^}]*flex:\s*none/);
    expect(fixed).toMatch(/\.dashboard-grid\s*{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\)/);
    // Nothing outside that media query fixes the height or hides overflow on the page.
    expect(css.replace(fixed, '')).not.toMatch(/\.has-sidebar\s*{[^}]*overflow:\s*hidden/);
    expect(css.replace(fixed, '')).not.toMatch(/\.vampire-scroll\s*{[^}]*overflow/);
  });

  it('the app root gets the fixed-layout class only on a dashboard with vampires', () => {
    const app = read('../../src/ui/App.tsx');
    expect(app).toContain("onDashboard ? 'has-tabbar has-sidebar' : ''");
    expect(app).toContain("const onDashboard = state.stage === 'dashboard' && state.vampires.length > 0");
  });

  it('shows the sidebar from lg, the tab bar below it, and the duplicates only where they are not already shown', () => {
    expect(html).toMatch(/<aside[^>]*class="[^"]*\bhidden\b[^"]*\blg:flex\b/);
    expect(html).toMatch(/<nav aria-label="Quick navigation"[^>]*class="[^"]*\blg:hidden\b/);
    expect(css).toMatch(/\.has-sidebar \.clear-data,\s*\.has-sidebar \.privacy-footer\s*{\s*display:\s*none/);
  });

  it('keeps the summary compact so the list gets the height', () => {
    expect(html).toMatch(/class="panel relative flex flex-col gap-3 p-5 sm:p-6 lg:p-4"/);
    expect(html).toContain('lg:h-36 lg:w-36');
  });
});

describe('Sidebar', () => {
  const html = render(SAMPLE);
  const sidebar = html.slice(html.indexOf('<aside'), html.indexOf('</aside>'));

  it('has the four items with icons, and highlights Dashboard as current', () => {
    for (const label of ['Dashboard', 'How to Cancel', 'Export List', 'Clear All Data']) expect(sidebar).toContain(label);
    expect(sidebar).toMatch(/aria-current="page"[^>]*>(?:<svg[\s\S]*?<\/svg>)Dashboard/);
    expect((sidebar.match(/<li><(?:a|button)[^>]*><svg/g) ?? []).length).toBe(4);
  });

  it('ends with the privacy statement (the ghost mascot is limited elsewhere)', () => {
    expect(sidebar).toContain('Your statement never leaves this browser.');
    expect(sidebar).not.toContain('ghost-mobile.png');
  });
});

describe('Sorting', () => {
  const html = render(SAMPLE);

  it('offers a labelled Sort by control with every option, defaulting to highest cost', () => {
    expect(html).toMatch(/<label[^>]*>Sort by:<select/);
    for (const { label } of SORT_OPTIONS) expect(html).toContain(`>${label}</option>`);
    expect(html).toMatch(/<option value="cost-desc" selected="">Highest cost<\/option>/);
  });

  it('the default order is the detector order (annual cost, highest first)', () => {
    const sub = names(html.slice(0, html.indexOf('<details')));
    const annual = SAMPLE.filter((v) => v.tier === 'subscription').sort((a, b) => b.annualDrain - a.annualDrain).map((v) => v.merchant);
    expect(sub).toEqual(annual);
  });

  const list = (key: SortKey) => sortCards(SAMPLE.map((vampire) => ({ vampire })), key).map((c) => c.vampire);

  it('sorts a copy by each option without changing the input', () => {
    const before = SAMPLE.map((v) => v.key);
    expect(list('cost-desc').map((v) => v.annualDrain)).toEqual([...SAMPLE].map((v) => v.annualDrain).sort((a, b) => b - a));
    expect(list('cost-asc').map((v) => v.annualDrain)).toEqual([...SAMPLE].map((v) => v.annualDrain).sort((a, b) => a - b));
    expect(list('name').map((v) => v.merchant.toLowerCase())).toEqual([...SAMPLE].map((v) => v.merchant.toLowerCase()).sort());
    const next = list('next').map((v) => v.nextExpectedDate);
    expect(next).toEqual([...next].sort());
    expect(SAMPLE.map((v) => v.key)).toEqual(before);
  });

  it('cost order is the exact reverse for the two directions', () => {
    expect(list('cost-asc').map((v) => v.key)).toEqual(list('cost-desc').map((v) => v.key).reverse());
  });
});

describe('Brand icons', () => {
  it.each([
    ['Netflix', 'netflix'],
    ['NETFLIX', 'netflix'],
    ['Spotify', 'spotify'],
    ['YouTube Premium', 'youtube'],
    ['Adobe', 'adobe'],
    ['ADOBE CREATIVE CLOUD', 'adobe'],
    ['Amazon Prime', 'amazon'],
    ['AMAZON PRIME', 'amazon'],
    ['JioHotstar', 'jiohotstar'],
    ['JIOHOTSTAR', 'jiohotstar'],
    ['Disney+ Hotstar', 'jiohotstar'],
    ['Google One', 'google'],
    ['Google Drive', 'googledrive'],
    ['Apple iCloud', 'apple'],
    ['APPLE MUSIC', 'apple'],
    ['Microsoft 365', 'microsoft'],
    ['ChatGPT', 'openai'],
    ['Notion', 'notion'],
    ['LinkedIn', 'linkedin'],
  ] as const)('%s uses the %s logo', (merchant, brand) => {
    expect(brandFor(merchant)).toBe(brand);
  });

  it.each(['Cult.fit', 'Sony LIV', 'Zee5', 'Landlord Ramesh', 'Jio', 'Airtel', 'Pineapple Co', 'Applebees', 'Grocery Store', ''])(
    'unknown merchant %j falls back to the monogram',
    (merchant) => {
      expect(brandFor(merchant)).toBeNull();
    },
  );

  it('every mapped brand has a bundled glyph, or a locally drawn mark', () => {
    for (const brand of ['netflix', 'spotify', 'youtube', 'adobe', 'amazon', 'google', 'googledrive', 'apple', 'microsoft', 'openai', 'notion', 'linkedin', 'canva', 'dropbox'] as const) {
      expect(BRAND_GLYPHS[brand].path.length).toBeGreaterThan(20);
      expect(BRAND_GLYPHS[brand].hex).toMatch(/^[0-9A-F]{6}$/);
    }
  });

  it('draws dark marks in the bone colour so they stay visible, and keeps bright brand colours', () => {
    expect(glyphColour('000000')).toBe('#F1E9DA');
    expect(glyphColour('412991')).toBe('#F1E9DA');
    expect(glyphColour('1DB954')).toBe('#1DB954');
    expect(glyphColour('FF9900')).toBe('#FF9900');
  });

  it('renders the real logo for known merchants on the dashboard and a monogram for the rest, with no network images', () => {
    const html = render(SAMPLE);
    const byName = (name: string) => cards(html).find((a) => a.includes(`>${name}</h3>`)) ?? '';
    expect(byName('Netflix')).toContain(`fill="#E50914"`);
    expect(byName('Netflix')).toContain(BRAND_GLYPHS.netflix.path);
    expect(byName('Spotify')).toContain(BRAND_GLYPHS.spotify.path);
    expect(byName('YouTube Premium')).toContain(BRAND_GLYPHS.youtube.path);
    expect(byName('Cult.fit')).toMatch(/vampire-icon__live[^>]*>C</);
    expect(byName('Cult.fit')).not.toContain('<svg');
    for (const a of cards(html)) {
      expect(a).not.toMatch(/<img[^>]*src="https?:/);
      expect(a).not.toContain('url(http');
    }
  });

  it('the brand code makes no network requests', () => {
    for (const f of ['brands.ts', 'brandGlyphs.ts', 'components/BrandIcon.tsx']) {
      expect(read(`../../src/ui/${f}`)).not.toMatch(/\bfetch\s*\(|https?:\/\/(?!www\.w3\.org)/);
    }
  });

  it('a possibly cancelled merchant keeps the ghost instead of its logo', () => {
    const lapsed = SAMPLE.map((v) => (v.key === 'NETFLIX' ? { ...v, possiblyCancelled: true } : v));
    const card = cards(render(lapsed)).find((a) => a.includes('>Netflix</h3>')) ?? '';
    expect(card).toContain('fill-rule="evenodd"');
    expect(card).not.toContain(BRAND_GLYPHS.netflix.path);
  });
});
