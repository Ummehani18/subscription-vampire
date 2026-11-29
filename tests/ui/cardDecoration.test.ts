import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import Dashboard from '../../src/ui/components/Dashboard';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const vampiresOf = (relative: string) => detectRecurring(parseStatement(read(relative)).transactions);
const noop = () => undefined;
const render = (vampires: ReturnType<typeof vampiresOf>) =>
  renderToStaticMarkup(
    createElement(Dashboard, {
      vampires, decisions: {}, counted: new Set<string>(), skippedRows: 0,
      onDecide: noop, onCount: noop, onUndo: noop, onExport: noop,
    }),
  );
const cards = (html: string) => html.match(/<article[\s\S]*?<\/article>/g) ?? [];
const cardOf = (html: string, merchant: string) => cards(html).find((a) => a.includes(`>${merchant}</h3>`)) ?? '';
// The ghost path is the only one with the evenodd eye holes.
const hasGhost = (card: string) => card.includes('fill-rule="evenodd"');

const ICICI = render(vampiresOf('../fixtures/icici-style.csv'));
const SAMPLE = render(vampiresOf('../../data/sample-statement.csv'));

describe('Card decoration (horror-theme 3.3)', () => {
  it('shows a ghost icon only on possibly cancelled cards, with the badge kept', () => {
    for (const merchant of ['Sony LIV', 'Fresh Milk']) {
      const c = cardOf(ICICI, merchant);
      expect(c, merchant).not.toBe('');
      expect(hasGhost(c), merchant).toBe(true);
      expect(c).toContain('Possibly cancelled');
      expect(c).toContain('data-lapsed="true"');
    }
    const spotify = cardOf(ICICI, 'Spotify');
    expect(hasGhost(spotify)).toBe(false);
    expect(spotify).toContain('data-lapsed="false"');
    for (const c of cards(SAMPLE)) expect(hasGhost(c)).toBe(false);
  });

  it('gives every card a round avatar (live face plus a hidden ash copy) showing the merchant initial', () => {
    for (const c of [...cards(ICICI), ...cards(SAMPLE)]) {
      expect(c).toContain('vampire-icon__live');
      expect(c).toContain('vampire-icon__ash');
    }
    expect(cardOf(SAMPLE, 'Landlord Ramesh')).toMatch(/vampire-icon__live[^>]*>L</);
  });

  it('hides every SVG on every card from assistive tech', () => {
    for (const c of [...cards(ICICI), ...cards(SAMPLE)]) {
      const svgs = c.match(/<svg[^>]*>/g) ?? [];
      expect(svgs.length === 0 || svgs.length === 2).toBe(true); // none, or the ghost twice (live and ash)
      for (const svg of svgs) expect(svg).toContain('aria-hidden="true"');
    }
  });

  it('still renders the existing badge texts', () => {
    expect(ICICI).toContain('Possibly cancelled');
    expect(SAMPLE).toContain('Price hike');
    expect(SAMPLE).toContain('Monthly');
    expect(SAMPLE).toContain('Possible duplicate');
  });

  it('the ash copy starts hidden', () => {
    const css = read('../../src/index.css');
    expect(css).toMatch(/\.vampire-icon__ash\s*{[^}]*opacity:\s*0/);
  });
});
