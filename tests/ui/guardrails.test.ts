import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const EXPECTED_CSP = [
  "default-src 'self'",
  "connect-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

describe('CSP guardrail (horror-theme 1.4)', () => {
  const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');

  it('vite.config.ts ships exactly the approved Content Security Policy', () => {
    const body = config.match(/const CSP = \[([\s\S]*?)\]\.join\('; '\)/)?.[1] ?? '';
    const directives = [...body.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(directives.join('; ')).toBe(EXPECTED_CSP);
  });

  it('keeps connect-src limited to self and allows no remote script or font hosts', () => {
    expect(EXPECTED_CSP).toContain("connect-src 'self';");
    expect(config).not.toMatch(/(script|font|connect)-src[^"]*https?:/);
  });
});
