import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import { appReducer, initialState, type AppState } from '../../src/ui/appState';
import BloodMeter from '../../src/ui/components/BloodMeter';
import Dashboard from '../../src/ui/components/Dashboard';
import { buildDashboard } from '../../src/ui/dashboardModel';
import { ASH_PARTICLES, STAKE_FX, planStake, prefersReducedMotion } from '../../src/ui/stakeFx';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');
const SAMPLE = detectRecurring(parseStatement(read('../../data/sample-statement.csv')).transactions);
const noop = () => undefined;

describe('planStake: what a click on "Stake it" does', () => {
  it('plays the effect and drains the meter after it, for a normal first click', () => {
    expect(planStake(false, false, false)).toEqual({ dispatch: true, play: true, drainDelayMs: STAKE_FX.drainDelayMs });
  });

  it('with reduced motion, stakes at once with no effect and no waiting', () => {
    expect(planStake(false, false, true)).toEqual({ dispatch: true, play: false, drainDelayMs: 0 });
  });

  it('ignores a second click on a card that is already staked or still playing (rapid clicking)', () => {
    expect(planStake(true, false, false)).toEqual({ dispatch: false, play: false, drainDelayMs: 0 });
    expect(planStake(true, true, false)).toEqual({ dispatch: false, play: false, drainDelayMs: 0 });
    expect(planStake(false, true, false)).toEqual({ dispatch: false, play: false, drainDelayMs: 0 });
  });

  it('is short: about a second and a bit, with the meter starting before the effect ends', () => {
    expect(STAKE_FX.totalMs).toBeGreaterThanOrEqual(1000);
    expect(STAKE_FX.totalMs).toBeLessThanOrEqual(1500);
    expect(STAKE_FX.drainDelayMs).toBeLessThan(STAKE_FX.totalMs);
  });
});

describe('prefersReducedMotion', () => {
  it('reads the media query, and is false where there is none or it fails', () => {
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: true }) as MediaQueryList })).toBe(true);
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: false }) as MediaQueryList })).toBe(false);
    expect(prefersReducedMotion({ matchMedia: () => { throw new Error('no'); } } as unknown as Window)).toBe(false);
    expect(prefersReducedMotion(undefined)).toBe(false);
  });
});

describe('ash particles', () => {
  it('are few, small and inside the card, so they are cheap on a phone', () => {
    expect(ASH_PARTICLES.length).toBeLessThanOrEqual(16);
    for (const p of ASH_PARTICLES) {
      expect(p.size).toBeLessThanOrEqual(6);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.y).toBeLessThanOrEqual(80);
      expect(Math.abs(p.dx)).toBeLessThanOrEqual(30);
      expect(p.delay + 0.75).toBeLessThanOrEqual(STAKE_FX.totalMs / 1000 + 0.1);
    }
  });
});

describe('Card markup', () => {
  const html = renderToStaticMarkup(
    createElement(Dashboard, { vampires: SAMPLE, decisions: {}, counted: new Set<string>(), skippedRows: 0, onDecide: noop, onCount: noop, onUndo: noop, onExport: noop }),
  );
  const staked = renderToStaticMarkup(
    createElement(Dashboard, { vampires: SAMPLE, decisions: { NETFLIX: 'stake' }, counted: new Set<string>(), skippedRows: 0, onDecide: noop, onCount: noop, onUndo: noop, onExport: noop }),
  );
  const card = (h: string, name: string) => (h.match(/<article[\s\S]*?<\/article>/g) ?? []).find((a) => a.includes(`>${name}</h3>`)) ?? '';

  it('carries the decision, and shows no effect at rest, including for a card that is already staked', () => {
    expect(card(html, 'Netflix')).toContain('data-decision="undecided"');
    expect(card(staked, 'Netflix')).toContain('data-decision="stake"');
    expect(html).not.toContain('stake-fx');
    expect(staked).not.toContain('stake-fx'); // a reload or re-render never replays the effect
    expect(staked).not.toContain('data-fx');
  });

  it('keeps the existing buttons, in the same order', () => {
    const buttons = [...card(html, 'Netflix').matchAll(/<button[^>]*>(Keep|Stake it|Dismiss)<\/button>/g)].map((m) => m[1]);
    expect(buttons).toEqual(['Keep', 'Stake it', 'Dismiss']);
  });

  it('a staked card keeps its Undo, strike-through name and open cancel guide', () => {
    const netflix = card(staked, 'Netflix');
    expect(netflix).toContain('>Undo</button>');
    expect(netflix).toMatch(/line-through/);
    expect(netflix).toMatch(/<h4[^>]*>How to cancel<\/h4>/);
  });
});

describe('Stake effect CSS', () => {
  const effectCss = css.slice(css.indexOf('/* ---- Stake effect'));
  const keyframes = (name: string) => new RegExp(`@keyframes ${name}\\s*{([\\s\\S]*?)\\n}`).exec(effectCss)?.[1] ?? '';

  it('only animates transform and opacity', () => {
    for (const name of ['stake-strike', 'stake-impact', 'stake-shake', 'ash-content', 'ash-fall']) {
      const body = keyframes(name);
      expect(body, name).not.toBe('');
      expect(body, name).not.toMatch(/filter|width|height|top:|left:|margin|box-shadow|background/);
      expect(body, name).toMatch(/opacity|transform/);
    }
  });

  it('plays only while the card is marked as playing, and stays inside the card', () => {
    expect(effectCss).toMatch(/\.vampire-card\[data-fx='playing'\]\s*{[^}]*animation:\s*stake-shake/);
    expect(effectCss).toMatch(/\.vampire-card\[data-fx='playing'\] > :not\(\.stake-fx\)\s*{[^}]*animation:\s*ash-content 1\.3s/);
    const layer = /\.stake-fx\s*{([^}]*)}/.exec(effectCss)?.[1] ?? '';
    expect(layer).toContain('position: absolute');
    expect(layer).toContain('inset: 0');
    expect(layer).toContain('overflow: hidden');
    expect(layer).toContain('pointer-events: none');
  });

  it('every animation ends within the effect time', () => {
    const durations = [...effectCss.matchAll(/animation:\s*[\w-]+\s+([\d.]+)s[^;]*?(?:\s+([\d.]+)s)?[^;]*;/g)].map((m) => Number(m[1]) + Number(m[2] ?? 0));
    expect(durations.length).toBeGreaterThan(3);
    for (const d of durations) expect(d).toBeLessThanOrEqual(STAKE_FX.totalMs / 1000 + 0.05);
  });

  it('is switched off under prefers-reduced-motion', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*{\s*\.stake-fx,[\s\S]*?\n}/.exec(effectCss)?.[0] ?? '';
    expect(reduced).toContain("animation: none");
    expect(reduced).toContain('display: none');
  });

  it('is hidden from assistive tech and the card code never blocks the decision on the animation', () => {
    const src = read('../../src/ui/components/VampireCard.tsx');
    expect(src).toContain('<span className="stake-fx" aria-hidden="true">');
    expect(src).toContain('if (plan.dispatch) onDecide(vampire.key, \'stake\')');
    // Undo, Keep or Dismiss during the effect ends it at once.
    expect(src).toMatch(/if \(decision !== 'stake' && fx\) {\s*window\.clearTimeout\(fxTimer\.current\);\s*setFx\(false\)/);
    // The timer is cleared when the card unmounts.
    expect(src).toMatch(/useEffect\(\(\) => \(\) => window\.clearTimeout\(fxTimer\.current\), \[\]\)/);
  });
});

describe('Blood Meter drain', () => {
  const render = (fill: number, drainDelayMs?: number) =>
    renderToStaticMarkup(createElement(BloodMeter, { yearlyDrain: 5425100, monthlyDrain: 452092, fill, drainDelayMs }));

  it('waits the given time before the arc moves, and not at all by default', () => {
    expect(render(0.5, 750)).toContain('transition-delay:750ms');
    expect(render(0.5)).toContain('transition-delay:0ms');
    expect(render(0.5, 750)).not.toContain('transition-delay:0ms');
  });

  it('shows the same figures and arc position whatever the delay, and keeps its look', () => {
    const strip = (h: string) => h.replace(/transition-delay:\d+ms/g, '');
    expect(strip(render(0.5, 750))).toBe(strip(render(0.5, 0)));
    const html = render(0.5, 750);
    expect(html).toContain('₹54,251.00');
    expect(html).toContain('₹4,520.92');
    expect(html).toContain('blood-bubble');
    expect(html).toContain('-blood"'); // the gradient id
    expect(css).toMatch(/\.blood-ring-fill\s*{[^}]*transition:\s*stroke-dashoffset 0\.8s/);
  });

  it('the dashboard passes the delay only after a stake, and clears it for Undo, Keep and Count', () => {
    const src = read('../../src/ui/components/Dashboard.tsx');
    expect(src).toContain("setDrainDelay(decision === 'stake' && !prefersReducedMotion() ? STAKE_FX.drainDelayMs : 0)");
    expect(src.match(/setDrainDelay\(0\)/g)?.length).toBe(2); // undo and count
    expect(src).toContain('drainDelayMs={drainDelay}');
  });
});

describe('Staking keeps the app state exact (the effect never changes it)', () => {
  const start = (): AppState => ({ ...initialState, stage: 'dashboard', vampires: SAMPLE, counted: new Set() });
  const model = (s: AppState) => buildDashboard(s.vampires, s.decisions, s.counted);
  const stake = (s: AppState, key: string) => appReducer(s, { type: 'decide', key, decision: 'stake' });

  it('staking updates the totals, the meter fill and the savings at once', () => {
    const before = model(start());
    const after = model(stake(start(), 'NETFLIX'));
    expect(after.totals.savedPerYear).toBe(778800);
    expect(after.totals.yearlyDrain).toBe(before.totals.yearlyDrain - 778800);
    expect(after.meterFill).toBeLessThan(before.meterFill);
    expect(after.stakedCount).toBe(1);
  });

  it('staking the same card twice, as rapid clicks would, changes nothing further', () => {
    const once = stake(start(), 'NETFLIX');
    expect(model(stake(once, 'NETFLIX'))).toEqual(model(once));
  });

  it('staking several in a row adds up, and Undo of each restores exactly the previous totals', () => {
    const base = start();
    const s1 = stake(base, 'NETFLIX');
    const s2 = stake(s1, 'SPOTIFY');
    const s3 = stake(s2, 'CHATGPT');
    expect(model(s3).stakedCount).toBe(3);
    expect(model(s3).totals.savedPerYear).toBe(778800 + 166800 + 2340000);
    const u3 = appReducer(s3, { type: 'undo', key: 'CHATGPT' });
    expect(model(u3).totals).toEqual(model(s2).totals);
    const u2 = appReducer(u3, { type: 'undo', key: 'SPOTIFY' });
    expect(model(u2).totals).toEqual(model(s1).totals);
    const u1 = appReducer(u2, { type: 'undo', key: 'NETFLIX' });
    expect(model(u1)).toEqual(model(base));
    expect(model(u1).meterFill).toBe(model(base).meterFill);
  });

  it('Keep and Dismiss behave as before', () => {
    const base = model(start());
    const kept = model(appReducer(start(), { type: 'decide', key: 'NETFLIX', decision: 'keep' }));
    expect(kept.totals.savedPerYear).toBe(0);
    expect(kept.totals.yearlyDrain).toBe(base.totals.yearlyDrain);
    const dismissed = model(appReducer(start(), { type: 'decide', key: 'NETFLIX', decision: 'dismiss' }));
    expect(dismissed.dismissed.map((c) => c.vampire.key)).toEqual(['NETFLIX']);
    expect(dismissed.totals.yearlyDrain).toBe(base.totals.yearlyDrain - 778800);
  });
});
