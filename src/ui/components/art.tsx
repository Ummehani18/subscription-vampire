// Decorative artwork, drawn as inline SVG so nothing is fetched. Every piece is aria-hidden.
const HIDDEN = { 'aria-hidden': true, focusable: 'false' } as const;

const BAT_PATH =
  'M32 10c-2 0-3-3-3-5-2 2-2 5-1 7-6-6-16-8-28-4 6 2 10 6 11 12 3-3 7-3 10 0 2-4 5-6 8-6s6 2 8 6c3-3 7-3 10 0 1-6 5-10 11-12-12-4-22-2-28 4 1-2 1-5-1-7 0 2-1 5-3 5Z';

/** The kawaii ghost mascot, optionally wearing a small gold crown. */
export function GhostMascot({ className = 'h-24 w-20', crown = true }: { className?: string; crown?: boolean }) {
  return (
    <svg {...HIDDEN} viewBox="0 0 100 120" className={className}>
      <path
        d="M50 10C28 10 14 28 14 52v46q0 8 6 4l8-6 10 8 12-8 12 8 10-8 8 6q6 4 6-4V52C86 28 72 10 50 10Z"
        fill="#fdeef3"
      />
      <path d="M22 60q-10 6-9 16" stroke="#fdeef3" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M78 60q10 6 9 16" stroke="#fdeef3" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="38" cy="54" rx="4" ry="5.5" fill="#2a1432" />
      <ellipse cx="62" cy="54" rx="4" ry="5.5" fill="#2a1432" />
      <circle cx="29" cy="65" r="6" fill="#f59ab5" opacity="0.7" />
      <circle cx="71" cy="65" r="6" fill="#f59ab5" opacity="0.7" />
      <path d="M45 65q5 5 10 0" stroke="#2a1432" strokeWidth="2" strokeLinecap="round" fill="none" />
      {crown && <path d="M35 17 38 3l8 8 4-10 4 10 8-8 3 14Z" fill="#e3b04b" transform="rotate(-8 50 10)" />}
    </svg>
  );
}

/** Brand mark: the crowned ghost image and the two-line name. Pass `heading` for the page's single <h1>. */
export function Logo({ heading = false }: { heading?: boolean }) {
  const name = (
    <span className="font-display text-xl leading-[1.05] text-bone sm:text-2xl">
      Subscription
      <br />
      Vampire
    </span>
  );
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/images/ghost-happy-icon.png" alt="" width={160} height={148} decoding="async" className="logo-ghost h-9 w-auto shrink-0 sm:h-10" />
      {heading ? <h1 className="m-0 font-normal">{name}</h1> : name}
    </span>
  );
}

/** Moonlit castle, bare trees, fog and bats behind the landing text. Scales to cover its box. */
export function HeroScene() {
  return (
    <svg {...HIDDEN} viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b1a4b" />
          <stop offset="0.6" stopColor="#24102e" />
          <stop offset="1" stopColor="#12081a" />
        </linearGradient>
        <radialGradient id="hs-moon-glow">
          <stop offset="0" stopColor="#f3a6c0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f3a6c0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b980c9" stopOpacity="0" />
          <stop offset="1" stopColor="#b980c9" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#hs-sky)" />
      <circle cx="520" cy="120" r="150" fill="url(#hs-moon-glow)" />
      <circle cx="520" cy="120" r="64" fill="#f0a9c1" />
      <circle cx="502" cy="104" r="12" fill="#e592b0" opacity="0.7" />
      <circle cx="540" cy="140" r="8" fill="#e592b0" opacity="0.7" />
      {/* castle */}
      <g fill="#150a1d">
        <path d="M420 330V210h14v-26l8-18 8 18v26h14v40h22v-70l10-24 10 24v70h20v-34h16v34h20v-60l12-28 12 28v60h26v90Z" />
        <rect x="380" y="270" width="48" height="70" />
        <path d="M380 270l24-40 24 40Z" />
      </g>
      <g className="hero-scene__lights" fill="#f3c27a" opacity="0.75">
        <rect x="446" y="238" width="5" height="9" />
        <rect x="508" y="256" width="5" height="9" />
        <rect x="560" y="240" width="5" height="9" />
        <rect x="600" y="276" width="5" height="9" />
      </g>
      {/* hill and graveyard */}
      <path d="M0 400q160-50 330-30t300-10 170 20v120H0Z" fill="#0f0615" />
      <g fill="#1d0e28">
        <rect x="560" y="400" width="22" height="30" rx="10" />
        <rect x="610" y="410" width="18" height="26" rx="8" />
        <rect x="660" y="396" width="22" height="32" rx="10" />
      </g>
      <path d="M690 430h110M700 410v36M726 410v36M752 410v36M778 410v36" stroke="#1d0e28" strokeWidth="4" />
      {/* bare trees */}
      <g stroke="#0c0511" strokeLinecap="round" fill="none">
        <path d="M70 460V260M70 330l-40-50M70 300l36-50M70 360l-34-30M70 280l-10-50M106 250l20-20M30 280l-10-30" strokeWidth="9" />
        <path d="M740 470V280M740 340l-34-40M740 310l32-46M740 380l30-24" strokeWidth="8" />
      </g>
      <rect y="380" width="800" height="120" fill="url(#hs-fog)" />
      {/* bats */}
      <g fill="#0c0511">
        <path transform="translate(300 80) scale(0.7)" d={BAT_PATH} />
        <path transform="translate(640 60) scale(0.55)" d={BAT_PATH} />
        <path transform="translate(710 150) scale(0.45)" d={BAT_PATH} />
        <path transform="translate(150 140) scale(0.5)" d={BAT_PATH} />
      </g>
    </svg>
  );
}
