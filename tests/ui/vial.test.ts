import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import BloodVial, { VIAL_INNER_HEIGHT, vialOffset } from '../../src/ui/components/BloodVial';

const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8');
const render = (fill: number) => renderToStaticMarkup(createElement(BloodVial, { yearlyDrain: 5425100, monthlyDrain: 452092, fill }));

describe('Blood vial level (horror-theme 2.2, 2.5)', () => {
  it.each([
    [0, VIAL_INNER_HEIGHT],
    [0.5, VIAL_INNER_HEIGHT / 2],
    [1, 0],
    [-1, VIAL_INNER_HEIGHT],
    [2, 0],
  ])('fill %s gives --vial-offset %s', (fill, expected) => {
    expect(vialOffset(fill)).toBe(expected);
    expect(render(fill)).toContain(`--vial-offset:${expected}px`);
  });

  it('keeps the text alternative and visible figures', () => {
    const html = render(1);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Blood Meter 100% full: ₹54,251.00 a year is still being drained."');
    expect(html).toContain('₹4,520.92');
  });

  it('has a clipPath whose id has no colons and is referenced by the liquid', () => {
    const html = render(0.5);
    const id = /<clipPath id="([^"]+)"/.exec(html)?.[1] ?? '';
    expect(id).not.toBe('');
    expect(id).not.toContain(':');
    expect(html).toContain(`clip-path="url(#${id})"`);
  });

  it('has two surface waves and hides every decorative layer from assistive tech', () => {
    const html = render(0.5);
    expect(html.match(/class="vial-wave/g)).toHaveLength(2);
    expect(html).toContain('vial-wave--back');
    expect(html).toMatch(/<svg[^>]*role="img"[^>]*>[\s\S]*<g aria-hidden="true">/);
  });
});

describe('Blood vial layout (horror-theme 2.3)', () => {
  const html = render(0.5);
  it('stacks under the vial on small screens, goes beside it from sm, and stacks again from lg', () => {
    expect(html).toMatch(/<section[^>]*class="[^"]*\bflex-col\b[^"]*\bsm:flex-row\b[^"]*\blg:flex-col\b/);
  });
});

describe('Blood vial CSS (horror-theme 2.4)', () => {
  it('fills on mount, transitions the level and loops the wave, all with fill mode both', () => {
    expect(css).toMatch(/@keyframes vial-fill\s*{\s*from\s*{\s*transform:\s*translateY\(var\(--vial-empty\)\)/);
    expect(css).toMatch(/@keyframes vial-wave\s*{\s*to\s*{\s*transform:\s*translateX/);
    expect(css).toMatch(/\.vial-liquid\s*{[^}]*translateY\(var\(--vial-offset\)\)[^}]*transition:\s*transform[^}]*animation:\s*vial-fill[^;]*\bboth\b/);
    expect(css).toMatch(/\.vial-wave\s*{[^}]*animation:\s*vial-wave[^;]*\binfinite\b[^;]*\bboth\b/);
  });

  it('defines the new tokens', () => {
    for (const t of ['--blood-deep: #6e0a14', '--glass:', '--ash:', '--ghost:', '--glow:']) expect(css).toContain(t);
  });

  it('is covered by the reduced-motion rule', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*{([\s\S]*?)\n}/.exec(css)?.[1] ?? '';
    expect(reduced).toContain('animation-duration: 0.01ms !important');
    expect(reduced).toContain('animation-iteration-count: 1 !important');
    expect(reduced).toContain('transition-duration: 0.01ms !important');
  });
});
