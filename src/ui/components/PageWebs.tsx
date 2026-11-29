// Spider webs in the four page corners: inline SVG, a few hundred bytes of path data, no image files.

const SIZE = 200;
const RADIALS = 7; // threads fanning out from the corner, 0 to 90 degrees
const RINGS = [34, 66, 98, 130, 162, 194];

const point = (radius: number, angle: number) => `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;

/** Threads from the corner (0,0), plus curved cross-threads that sag toward the corner between neighbouring threads. */
function buildWeb(): string {
  const step = Math.PI / 2 / (RADIALS - 1);
  const parts: string[] = [];
  for (let i = 0; i < RADIALS; i++) parts.push(`M0 0L${point(SIZE, i * step)}`);
  for (const r of RINGS) {
    for (let i = 0; i < RADIALS - 1; i++) {
      const a = i * step;
      const b = a + step;
      const sag = r * 0.86; // control point pulled inwards, so each cross-thread droops like a real web
      parts.push(`M${point(r, a)}Q${point(sag, (a + b) / 2)} ${point(r, b)}`);
    }
  }
  return parts.join('');
}

const WEB_PATH = buildWeb();
const LEGS = [
  'M0 0l-5-4-3 1', 'M0 0l-6 0-4 3', 'M0 0l-5 3-3 5', 'M0 0l-3 5-1 5',
  'M0 0l5-4 3 1', 'M0 0l6 0 4 3', 'M0 0l5 3 3 5', 'M0 0l3 5 1 5',
];

function Spider({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x} 0V${y}`} className="web__thread" />
      <g transform={`translate(${x} ${y})`} className="web__spider">
        <path d={LEGS.join('')} fill="none" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx="0" cy="1" rx="3.4" ry="4.2" stroke="none" />
        <circle cx="0" cy="-4" r="2.2" stroke="none" />
      </g>
    </g>
  );
}

export function Web({ className, spider = false }: { className: string; spider?: boolean }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${SIZE} ${SIZE}`} className={`web ${className}`} fill="none">
      <path d={WEB_PATH} className="web__thread" />
      {spider && <Spider x={64} y={92} />}
    </svg>
  );
}

/** Decorative layer behind the page. Fixed, non-interactive and hidden from assistive tech. */
export default function PageWebs() {
  return (
    <div className="web-layer" aria-hidden="true">
      <Web className="left-0 top-0" spider />
      <Web className="right-0 top-0 -scale-x-100" />
      <Web className="bottom-0 left-0 -scale-y-100" />
      <Web className="bottom-0 right-0 -scale-100" spider />
    </div>
  );
}
