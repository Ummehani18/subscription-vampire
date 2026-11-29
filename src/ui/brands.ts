import type { BrandSlug } from './brandGlyphs';

/** A logo the dashboard can draw: one of the bundled glyphs, or a locally drawn mark. */
export type BrandId = BrandSlug | 'jiohotstar';

/**
 * Which brand a merchant belongs to, from its key (the upper-case merchant key from normalizeMerchant,
 * or any name). Whole-word matches only, so "APPLEBEES" is not Apple. Unknown merchants return null and
 * get the monogram fallback. Order matters: the first match wins.
 */
const BRAND_PATTERNS: ReadonlyArray<readonly [RegExp, BrandId]> = [
  [/\bNETFLIX\b/, 'netflix'],
  [/\bSPOTIFY\b/, 'spotify'],
  [/\bYOUTUBE\b/, 'youtube'],
  [/\bADOBE\b/, 'adobe'],
  [/\bAMAZON\b|\bPRIME\s*VIDEO\b/, 'amazon'],
  [/\bJIO\s*HOTSTAR\b|\bHOTSTAR\b/, 'jiohotstar'],
  [/\bGOOGLE\s*DRIVE\b/, 'googledrive'],
  [/\bGOOGLE\b/, 'google'],
  [/\bAPPLE\b|\bICLOUD\b|\bITUNES\b/, 'apple'],
  [/\bMICROSOFT\b|\bOFFICE\s*365\b|\bXBOX\b/, 'microsoft'],
  [/\bCHATGPT\b|\bOPENAI\b/, 'openai'],
  [/\bNOTION\b/, 'notion'],
  [/\bLINKEDIN\b/, 'linkedin'],
  [/\bCANVA\b/, 'canva'],
  [/\bDROPBOX\b/, 'dropbox'],
];

export function brandFor(merchant: string): BrandId | null {
  const name = merchant.toUpperCase();
  for (const [pattern, brand] of BRAND_PATTERNS) if (pattern.test(name)) return brand;
  return null;
}

/** Dark marks (Apple, Notion, OpenAI...) would vanish on the dark theme, so they are drawn in the bone colour. */
export function glyphColour(hex: string): string {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance < 0.12 ? '#F1E9DA' : `#${hex}`;
}

// No brand logos are bundled for unknown merchants, so each gets a round monogram in one of a few jewel tones.
const TONES = ['bg-[#3a1d5c]', 'bg-[#5c1d3a]', 'bg-[#1d3a5c]', 'bg-[#1d5c4a]', 'bg-[#5c3a1d]', 'bg-[#4a1d5c]'] as const;
export function toneFor(name: string): string {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return TONES[sum % TONES.length] as string;
}