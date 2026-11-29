import { BRAND_GLYPHS } from '../brandGlyphs';
import { brandFor, glyphColour, toneFor, type BrandId } from '../brands';

/** The brand's mark, or null for an unknown merchant (the caller then draws a monogram). Decorative. */
export function BrandMark({ brand, className }: { brand: BrandId; className: string }) {
  const common = { 'aria-hidden': true, focusable: 'false', viewBox: '0 0 24 24', className } as const;

  if (brand === 'microsoft') {
    // The four-square mark in its four colours.
    return (
      <svg {...common}>
        <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
        <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
        <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
        <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
      </svg>
    );
  }
  if (brand === 'jiohotstar') {
    // No JioHotstar glyph is bundled, so this is a plain star in the service's purple, not its logo.
    return (
      <svg {...common}>
        <path fill="#B26BFF" d="m12 2.5 2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.4 6 20.9l1.3-6.7-5-4.7 6.8-.8z" />
      </svg>
    );
  }
  const glyph = BRAND_GLYPHS[brand];
  return (
    <svg {...common}>
      <path fill={glyphColour(glyph.hex)} d={glyph.path} />
    </svg>
  );
}

/** Convenience: the mark for a merchant name, or null. */
export function brandMarkFor(merchant: string, className: string) {
  const brand = brandFor(merchant);
  return brand ? <BrandMark brand={brand} className={className} /> : null;
}

/** A round avatar for a merchant: its logo, or a monogram when it has none. Decorative. */
export function MerchantAvatar({ merchant, className = 'h-12 w-12' }: { merchant: string; className?: string }) {
  const brand = brandFor(merchant);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full border border-white/15 text-lg font-semibold text-bone ${brand ? 'bg-white/[0.07]' : toneFor(merchant)} ${className}`}
    >
      {brand ? <BrandMark brand={brand} className="h-2/3 w-2/3" /> : merchant.trim().charAt(0).toUpperCase()}
    </span>
  );
}