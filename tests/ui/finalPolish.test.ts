import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { parseStatement } from '../../src/core/parseStatement';
import { HeroScene } from '../../src/ui/components/art';
import Dashboard from '../../src/ui/components/Dashboard';
import PrivacyBadge from '../../src/ui/components/PrivacyBadge';
import UploadZone from '../../src/ui/components/UploadZone';
import { BRAND_GLYPHS } from '../../src/ui/brandGlyphs';
import { brandFor } from '../../src/ui/brands';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');
const SAMPLE = detectRecurring(parseStatement(read('../../data/sample-statement.csv')).transactions);
const noop = () => undefined;
const upload = renderToStaticMarkup(createElement(UploadZone, { onFile: noop, onSample: noop, busy: false, error: null }));
const dashboard = renderToStaticMarkup(
  createElement(Dashboard, { vampires: SAMPLE, decisions: {}, counted: new Set<string>(), skippedRows: 0, onDecide: noop, onCount: noop, onUndo: noop, onExport: noop, onClear: noop }),
);

describe('Mobile bottom navigation', () => {
  it('has an opaque background and a blur, and respects the phone safe area', () => {
    const nav = /<nav aria-label="Quick navigation" class="([^"]*)"/.exec(dashboard)?.[1] ?? '';
    expect(nav).toMatch(/\bbg-bg\b(?!\/)/);
    expect(nav).not.toMatch(/bg-bg\/\d+/);
    expect(nav).toContain('backdrop-blur-md');
    expect(nav).toContain('pb-[env(safe-area-inset-bottom)]');
    expect(nav).toContain('lg:hidden');
  });

  it('the page leaves room under the content for the bar', () => {
    expect(css).toMatch(/\.has-tabbar\s*{[^}]*padding-bottom:\s*calc\(6rem \+ env\(safe-area-inset-bottom/);
    expect(css).toMatch(/@media \(min-width: 1024px\)\s*{\s*\.has-tabbar\s*{\s*padding-bottom:\s*1\.5rem/);
    expect(read('../../src/ui/App.tsx')).toContain("onDashboard ? 'has-tabbar has-sidebar' : ''");
  });

  it('the list heading line is still on the page, above the list', () => {
    expect(dashboard).toContain('feeding on you');
  });
});

describe('Stray rectangle', () => {
  it('the castle windows (small brown blocks) are not shown below 1024px', () => {
    const scene = renderToStaticMarkup(createElement(HeroScene));
    expect(scene).toMatch(/<g class="hero-scene__lights" fill="#f3c27a"/);
    expect(css).toMatch(/@media \(max-width: 1023px\)\s*{\s*\.hero-scene__lights\s*{\s*display:\s*none/);
  });

  it('the hero art block is decorative and cannot catch taps', () => {
    expect(upload).toMatch(/<div class="hero-art pointer-events-none /);
  });
});

describe('Mobile upload', () => {
  it('the hero button and the sample link are real buttons with touch handling', () => {
    expect(upload).toMatch(/<button type="button" class="btn-primary[^"]*touch-manipulation[^"]*">(?:<svg[\s\S]*?<\/svg>)Upload Your Bank Statement<\/button>/);
    expect(upload).toMatch(/<button type="button" class="link-arrow touch-manipulation[^"]*">Try with sample data<\/button>/);
    const src = read('../../src/ui/components/UploadZone.tsx');
    expect(src).toContain('onClick={() => inputRef.current?.click()}');
    expect(src).toContain('ref={inputRef}');
  });

  it('opens the same file input that the drop zone uses, with the accepted formats', () => {
    expect(upload).toMatch(/<input id="[^"]+" type="file" accept="\.csv,\.xlsx,\.pdf,/);
    expect(upload).toMatch(/<label for="([^"]+)"[\s\S]*<input id="\1"/);
  });

  it('says "Tap to choose a statement" on touch screens and keeps the drag wording elsewhere', () => {
    expect(upload).toContain('<span class="touch-only text-lg text-bone">Tap to choose a statement</span>');
    expect(upload).toContain('<span class="pointer-only text-lg text-bone">Drag &amp; drop your statement here</span>');
    expect(css).toMatch(/\.touch-only\s*{\s*display:\s*none/);
    expect(css).toMatch(/@media \(pointer: coarse\)\s*{\s*\.touch-only\s*{\s*display:\s*inline;\s*}\s*\.pointer-only\s*{\s*display:\s*none/);
  });

  it('is more compact under 480px', () => {
    for (const cls of ['max-[480px]:pt-8', 'max-[480px]:gap-4', 'max-[480px]:text-4xl', 'max-[480px]:h-52']) expect(upload).toContain(cls);
  });
});

describe('Privacy line', () => {
  it('centres the lock and the text together, with the wording unchanged', () => {
    const html = renderToStaticMarkup(createElement(PrivacyBadge));
    expect(html).toMatch(/^<p class="flex w-full items-center justify-center gap-2 text-center /);
    expect(html).toContain('Your statement never leaves this browser.');
    expect(html).toMatch(/<svg[^>]*shrink-0/);
  });

  it('is centred in the hero on every screen size', () => {
    expect(upload).toMatch(/<div class="mt-4 flex w-full justify-center [^"]*"><p class="flex w-full items-center justify-center/);
  });
});

describe('Ghost mascot appearances', () => {
  const files = (dir: string): string[] =>
    readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(`${dir}${e.name}/`) : /\.(tsx|ts)$/.test(e.name) ? [`${dir}${e.name}`] : [],
    );
  const sources = files('../../src/').map((f) => [f, read(f)] as const);
  const using = (needle: RegExp) => sources.filter(([, text]) => needle.test(text)).map(([f]) => f.split('/').pop());

  it('the ghost image is used in exactly three places: the splash, the brand logo and the hero', () => {
    const places = using(/ghost-(happy|mobile)(-hero|-icon)?\.png/).sort();
    expect(places).toEqual(['SplashScreen.tsx', 'UploadZone.tsx', 'art.tsx']);
  });

  it('no other screen draws the ghost: not the dashboard, sidebar, drawer, meter, dialogs or upload panel', () => {
    for (const name of ['Dashboard.tsx', 'BloodMeter.tsx', 'CancelGuideModal.tsx', 'SidebarDrawer.tsx', 'ModalShell.tsx', 'InfoModal.tsx', 'EmptyState.tsx']) {
      expect(using(/ghost-(happy|mobile)/)).not.toContain(name);
    }
    expect(upload.match(/ghost-happy-hero\.png/g)).toHaveLength(1); // the hero only
    expect(upload).not.toContain('ghost-mobile.png');
    expect(dashboard).not.toContain('ghost-mobile.png');
    expect(dashboard.match(/ghost-happy-icon\.png/g)?.length ?? 0).toBe(1); // only the brand logo in the sidebar
  });

  it('the functional "possibly cancelled" icon on a card is not a decoration, and is kept', () => {
    const lapsed = SAMPLE.map((v) => (v.key === 'NETFLIX' ? { ...v, possiblyCancelled: true } : v));
    const html = renderToStaticMarkup(
      createElement(Dashboard, { vampires: lapsed, decisions: {}, counted: new Set<string>(), skippedRows: 0, onDecide: noop, onCount: noop, onUndo: noop, onExport: noop }),
    );
    expect(html).toContain('Possibly cancelled');
    expect(html).toContain('fill-rule="evenodd"');
  });
});

describe('Brand logos are untouched', () => {
  it('keeps the mapping, the bundled glyphs and the fallback', () => {
    expect(brandFor('Spotify')).toBe('spotify');
    expect(brandFor('YouTube Premium')).toBe('youtube');
    expect(brandFor('ChatGPT')).toBe('openai');
    expect(brandFor('Cult.fit')).toBeNull();
    expect(dashboard).toContain(BRAND_GLYPHS.spotify.path);
    expect(dashboard).toContain(BRAND_GLYPHS.youtube.path);
    expect(dashboard).toContain(BRAND_GLYPHS.openai.path);
  });
});
