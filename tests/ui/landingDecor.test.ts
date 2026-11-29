import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PageWebs from '../../src/ui/components/PageWebs';
import UploadZone from '../../src/ui/components/UploadZone';

const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8');
const upload = renderToStaticMarkup(createElement(UploadZone, { onFile: () => undefined, onSample: () => undefined, busy: false, error: null }));

describe('Upload card width', () => {
  const panel = /<section aria-labelledby="[^"]+-heading" class="([^"]*)"/.exec(upload)?.[1] ?? '';

  it('is not capped or centred, so it spans the same width as the hero', () => {
    expect(panel).toContain('panel');
    expect(panel).toContain('w-full');
    expect(panel).not.toMatch(/\bmax-w-/);
    expect(panel).not.toContain('mx-auto');
  });

  it('keeps the drop zone, its label and the file input', () => {
    expect(upload).toContain('Drag &amp; drop your statement here');
    expect(upload).toMatch(/<label for="([^"]+)"[\s\S]*<input id="\1" type="file" accept="[^"]*\.csv/);
  });
});

describe('Upload messaging', () => {
  it('names exactly the formats that are supported, and the ones that are not', () => {
    expect(upload).toContain('Supports CSV, Excel (.xlsx) and text-based PDF statements, up to 10 MB');
    expect(upload).toContain('Scanned PDFs and old .xls files are not supported');
    expect(upload).toContain('accept=".csv,.xlsx,.pdf,');
    expect(upload).not.toMatch(/accept="[^"]*\.xls[,"]/);
  });

  it('shows the small ghost image in the panel corner, decorative and not interactive', () => {
    const img = /<img[^>]*ghost-mobile\.png[^>]*>/.exec(upload)?.[0] ?? '';
    expect(img).toContain('alt=""');
    expect(img).toContain('aria-hidden="true"');
    expect(img).toContain('width="266"');
    expect(img).toContain('height="235"');
    expect(img).toMatch(/pointer-events-none[^"]*absolute|absolute[^"]*pointer-events-none/);
    expect(img).toMatch(/bottom-2[^"]*right-3|right-3[^"]*bottom-2/);
    expect(upload).not.toContain('viewBox="0 0 100 120"'); // the old GhostMascot SVG is gone from this panel
  });
});
describe('Page spider webs', () => {
  const html = renderToStaticMarkup(createElement(PageWebs));

  it('puts one web in each corner, decorative and hidden from assistive tech', () => {
    expect(html).toContain('class="web-layer" aria-hidden="true"');
    expect((html.match(/<svg/g) ?? []).length).toBe(4);
    for (const svg of html.match(/<svg[^>]*>/g) ?? []) {
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('focusable="false"');
    }
    for (const corner of ['left-0 top-0', 'right-0 top-0', 'bottom-0 left-0', 'bottom-0 right-0']) expect(html).toContain(corner);
    expect((html.match(/web__spider/g) ?? []).length).toBe(2);
  });

  it('is drawn as inline vector paths, with no images', () => {
    expect(html).not.toContain('<img');
    expect(html).not.toContain('url(');
  });

  it('sits behind the content, ignores the pointer and stays subtle', () => {
    const layer = /\.web-layer\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(layer).toContain('position: fixed');
    expect(layer).toContain('z-index: 0');
    expect(layer).toContain('pointer-events: none');
    expect(layer).toContain('overflow: hidden');
    const thread = /\.web__thread\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    const alpha = Number(/rgb\([^/]*\/\s*([\d.]+)\)/.exec(thread)?.[1]);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThanOrEqual(0.3);
    const app = readFileSync(new URL('../../src/ui/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/id="top"[\s\S]*className=\{`relative z-10/);
  });

  it('scales down on small screens', () => {
    expect(css).toMatch(/\.web\s*{[^}]*width:\s*9rem/);
    expect(css).toMatch(/@media \(min-width: 1024px\)\s*{\s*\.web\s*{\s*width:\s*20rem/);
  });
});
