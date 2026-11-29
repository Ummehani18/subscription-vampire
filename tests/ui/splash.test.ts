import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/ui/App';
import SplashScreen, { SPLASH_MS, scheduleSplash } from '../../src/ui/components/SplashScreen';
import UploadZone from '../../src/ui/components/UploadZone';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');

afterEach(() => vi.useRealTimers());

describe('SplashScreen markup', () => {
  const html = renderToStaticMarkup(createElement(SplashScreen, { onDone: () => undefined }));

  it('is the ghost image and nothing else: no text, headings, buttons, links or loading bar', () => {
    expect(html).toContain('class="splash"');
    expect((html.match(/<img/g) ?? []).length).toBe(1);
    expect(html).toContain('src="/images/ghost-happy-hero.png"');
    expect(html).toContain('alt=""');
    expect(html).not.toMatch(/<(h\d|button|a|nav|progress|p)\b/);
    expect(html.replace(/<[^>]*>/g, '').trim()).toBe('');
  });

  it('uses the full viewport on a solid dark background and centres the ghost', () => {
    const rule = /\.splash\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('position: fixed');
    expect(rule).toContain('inset: 0');
    expect(rule).toContain('width: 100vw');
    expect(rule).toContain('height: 100vh');
    expect(rule).toContain('place-items: center');
    expect(rule).toMatch(/background:\s*#0a0510/);
    expect(css).toMatch(/\.splash__ghost\s*{[^}]*width:\s*min\(/);
  });

  it('turns its animations off under prefers-reduced-motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.splash,\s*\.splash__ghost\s*{\s*animation:\s*none/);
  });
});

describe('splash timing and cleanup', () => {
  it('lasts exactly 3 seconds', () => {
    expect(SPLASH_MS).toBe(3000);
    vi.useFakeTimers();
    const done = vi.fn();
    scheduleSplash(done, SPLASH_MS);
    vi.advanceTimersByTime(2999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('the cleanup cancels the timer, so nothing fires after unmount', () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const cleanup = scheduleSplash(done, SPLASH_MS);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(done).not.toHaveBeenCalled();
  });

  it('the component starts its timer from the same helper and clears it in the effect cleanup', () => {
    const src = read('../../src/ui/components/SplashScreen.tsx');
    expect(src).toContain('useEffect(() => scheduleSplash(');
  });
});

describe('shown on every page load', () => {
  it('stores nothing, so a reload shows the splash again', () => {
    const src = read('../../src/ui/components/SplashScreen.tsx') + read('../../src/ui/App.tsx');
    expect(src).not.toMatch(/sessionStorage|localStorage/);
    expect(read('../../src/ui/App.tsx')).toContain('useState(true)');
  });
});
describe('App integration', () => {
  it('mounts the app underneath the splash, hidden from assistive tech, so initialisation is not delayed', () => {
    const html = renderToStaticMarkup(createElement(App));
    expect(html.indexOf('class="splash"')).toBeGreaterThan(-1);
    expect(html.indexOf('class="splash"')).toBeLessThan(html.indexOf('id="top"'));
    expect(html).toMatch(/<div id="top" aria-hidden="true"/);
    expect(html).toContain('Upload Your Bank Statement');
  });

  it('only ends the splash through state, and the reducer-driven upload flow is not touched', () => {
    const app = read('../../src/ui/App.tsx');
    expect(app).toContain('setSplash(false)');
    expect(app).not.toMatch(/dispatch\([^)]*splash/i);
  });
});

describe('Landing hero artwork', () => {
  const html = renderToStaticMarkup(
    createElement(UploadZone, { onFile: () => undefined, onSample: () => undefined, busy: false, error: null }),
  );
  const hero = html.slice(html.indexOf('class="hero"'), html.indexOf('Upload Your Statement'));

  it('uses the supplied image files, decoratively, with their proportions kept', () => {
    expect(hero).toContain('src="/images/vampire-girl-hero.png"');
    expect(hero).toContain('src="/images/ghost-happy-hero.png"');
    expect(hero).not.toContain('ghost-mobile');
    expect(hero).not.toContain('<picture');
    expect((hero.match(/ghost-happy-hero\.png/g) ?? []).length).toBe(1);
    for (const img of hero.match(/<img[^>]*>/g) ?? []) {
      expect(img).toContain('alt=""');
      expect(img).toMatch(/width="\d+"/);
      expect(img).toMatch(/height="\d+"/);
    }
    expect(hero).toMatch(/hero-art__girl[^"]*object-contain/);
    expect(hero.indexOf('Upload Your Bank Statement')).toBeLessThan(hero.indexOf('hero-art'));
  });

  it('no longer draws a ghost in the hero SVG, and the art block is hidden from assistive tech', () => {
    expect(hero).toMatch(/<div class="hero-art[^"]*" aria-hidden="true">/);
    expect(hero).not.toContain('#fdeef3');
  });

  it('the shipped image files exist', () => {
    for (const f of ['vampire-girl-hero.png', 'ghost-happy-hero.png', 'ghost-happy-icon.png', 'vampire-girl.png', 'ghost-happy.png']) {
      expect(() => readFileSync(new URL(`../../public/images/${f}`, import.meta.url))).not.toThrow();
    }
  });
});
