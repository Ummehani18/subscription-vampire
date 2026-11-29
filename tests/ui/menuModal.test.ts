import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { INFO, INFO_LINKS } from '../../src/ui/components/infoContent';
import InfoModal from '../../src/ui/components/InfoModal';
import SiteHeader from '../../src/ui/components/SiteHeader';
import UploadZone from '../../src/ui/components/UploadZone';
import { attachEscape, lockScroll, tabWrapTarget } from '../../src/ui/overlay';

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const css = read('../../src/index.css');
const header = (props: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(SiteHeader, { showNav: true, ...props }));
const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

describe('Header navigation', () => {
  it('shows the three links in a desktop nav that is hidden below 768px', () => {
    const html = header();
    expect(html).toMatch(/<nav aria-label="Page sections" class="hidden md:block"/);
    for (const { label } of INFO_LINKS) expect(html).toContain(`>${label}</button>`);
  });

  it('has a hamburger that is only shown below 768px, closed by default, with full ARIA', () => {
    const html = header();
    expect(html).toMatch(/<div class="md:hidden">/);
    const toggle = /<button[^>]*id="site-menu-toggle"[^>]*>/.exec(html)?.[0] ?? '';
    expect(toggle).toContain('aria-expanded="false"');
    expect(toggle).toContain('aria-controls="site-menu"');
    expect(toggle).toContain('aria-label="Open menu"');
    expect(html).not.toContain('id="site-menu"');
  });

  it('lists the three links in the open menu and labels the toggle "Close menu"', () => {
    const html = header({ defaultMenuOpen: true });
    const menu = html.slice(html.indexOf('id="site-menu"'));
    for (const { label } of INFO_LINKS) expect(menu).toContain(`>${label}</button>`);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-label="Close menu"');
    expect(html).toMatch(/id="site-menu"[^>]*class="[^"]*max-w-\[calc\(100vw-1\.5rem\)\]/);
  });

  it('hides the links on screens without content for them, and keeps the one h1', () => {
    const html = header({ showNav: false });
    expect(html).not.toContain('site-menu-toggle');
    expect(html).not.toContain('How it works');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it('the menu closes on selection, on Escape and on an outside click (source check; clicks need a browser)', () => {
    const src = read('../../src/ui/components/SiteHeader.tsx');
    expect(src).toMatch(/const choose[\s\S]*setMenuOpen\(false\)[\s\S]*onOpen\?\.\(key\)/);
    expect(src).toContain('attachEscape(document');
    expect(src).toContain("document.addEventListener('mousedown'");
  });

  it('the brand icon is the ghost image, not the bat', () => {
    const html = header();
    expect(html).toContain('src="/images/ghost-happy-icon.png"');
    expect(html).toMatch(/<img[^>]*alt=""[^>]*width="160"[^>]*height="148"/);
    expect(html).not.toContain('viewBox="0 0 64 32"');
  });
});

describe('Info modals', () => {
  const render = (which: 'how' | 'about' | 'privacy') =>
    renderToStaticMarkup(createElement(InfoModal, { which, onClose: () => undefined }));

  it('each link opens its own dialog with its own content', () => {
    const how = render('how');
    const about = render('about');
    const privacy = render('privacy');
    expect(text(how)).toContain('Upload');
    expect(text(how)).toContain('Stake');
    expect(text(about)).toContain('rule-based');
    expect(text(privacy)).toContain('never uploaded');
    expect(text(how)).not.toContain('rule-based');
    expect(text(about)).not.toContain('never uploaded');
    expect(text(privacy)).not.toContain('rule-based');
    expect(new Set(Object.values(INFO).map((i) => i.title)).size).toBe(3);
  });

  it('is an accessible modal dialog with a labelled close button', () => {
    const html = render('about');
    expect(html).toMatch(/role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="([^"]+)"/);
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1] ?? '';
    expect(html).toContain(`<h2 id="${id}"`);
    expect(html).toMatch(/<button[^>]*aria-label="Close"/);
  });

  it('dims and blurs the page, scrolls inside itself and fits small screens', () => {
    const backdrop = /\.modal-backdrop\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(backdrop).toContain('position: fixed');
    expect(backdrop).toMatch(/backdrop-filter:\s*blur/);
    expect(backdrop).toMatch(/background:\s*rgb\(8 3 14 \/ 0\.72\)/);
    const card = /\.modal-card\s*{([^}]*)}/.exec(css)?.[1] ?? '';
    expect(card).toContain('max-height: calc(100dvh - 2rem)');
    expect(card).toContain('overflow-y: auto');
  });

  it('the landing page no longer stacks the three sections', () => {
    const html = renderToStaticMarkup(createElement(UploadZone, { onFile: () => undefined, onSample: () => undefined, busy: false, error: null }));
    expect(html).not.toContain('id="how-it-works"');
    expect(html).not.toContain('id="about"');
    expect(html).not.toContain('id="privacy"');
  });

  it('the App covers the page while a modal is open and closes it through state', () => {
    const app = read('../../src/ui/App.tsx');
    expect(app).toContain('const covered = splash || info !== null');
    expect(app).toContain('onOpen={setInfo}');
    expect(app).toContain('<InfoModal key={info}');
  });
});

describe('overlay helpers', () => {
  it('attachEscape fires on Escape only and its cleanup removes the listener', () => {
    const target = new EventTarget();
    const onEscape = vi.fn();
    const detach = attachEscape(target, onEscape);
    target.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Enter' }));
    expect(onEscape).not.toHaveBeenCalled();
    target.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
    expect(onEscape).toHaveBeenCalledTimes(1);
    detach();
    target.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('lockScroll hides page overflow and restores the previous value', () => {
    const body = { style: { overflow: 'auto' } };
    const unlock = lockScroll(body);
    expect(body.style.overflow).toBe('hidden');
    unlock();
    expect(body.style.overflow).toBe('auto');
  });

  it('tabWrapTarget keeps focus inside the dialog', () => {
    const items = ['close', 'link', 'last'];
    expect(tabWrapTarget(items, 'last', false)).toBe('close');
    expect(tabWrapTarget(items, 'close', true)).toBe('last');
    expect(tabWrapTarget(items, 'link', false)).toBeNull();
    expect(tabWrapTarget(items, 'link', true)).toBeNull();
    expect(tabWrapTarget(items, null, false)).toBe('close');
    expect(tabWrapTarget([], null, false)).toBeNull();
  });
});
