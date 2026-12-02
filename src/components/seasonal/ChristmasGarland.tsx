import React, { useId } from 'react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';

export interface ChristmasGarlandProps {
  /**
   * - header: Asymmetric right-side hanging jewel garland (~44% width, deep curve, 10 jewel bulbs + 2 purple baubles)
   * - calendar: Dedicated shallow full-width calendar top-edge garland (17 jewel bulbs)
   * - startup-top: Full-width upper startup garland (16 jewel bulbs + 2 purple baubles + gold thread cross-stars)
   * - startup-bottom: Lower startup landscape garland connecting the 4 Christmas trees (14 jewel bulbs)
   * - compact: Compact preview garland for Settings preview card
   */
  variant?: 'header' | 'calendar' | 'startup-top' | 'startup-bottom' | 'compact' | 'card' | 'splash';
  animated?: boolean;
  className?: string;
  forceShow?: boolean;
}

interface JewelColor {
  rim: string;
  core: string;
  glow: string;
}

const JEWEL_PALETTE: JewelColor[] = [
  { rim: '#E5A22E', core: '#FFE28A', glow: '#FFCA52' }, // Amber-Gold
  { rim: '#D9487A', core: '#FF98BE', glow: '#FF6B9D' }, // Rose-Pink
  { rim: '#2FA4DC', core: '#9AE8FF', glow: '#66D6FF' }, // Ice-Blue
  { rim: '#22B57B', core: '#93FFD0', glow: '#5CF0AD' }, // Mint-Green
  { rim: '#8C5CE0', core: '#D4B5FF', glow: '#B88CFF' }, // Jewel Purple
  { rim: '#D8B772', core: '#FFF7D6', glow: '#FFE8A3' }, // Warm Pearl
];

interface BulbSpec {
  x: number;
  y: number;
  colorIdx: number;
  dur: number;
  delay: number;
  scale?: number;
}

interface BaubleSpec {
  x: number;
  wireY: number;
  drop: number;
  r: number;
}

interface HangingStarSpec {
  x: number;
  wireY: number;
  drop: number;
  size: number;
}

/** Evaluates quadratic Bezier Y at parameter t in [0, 1]. */
function quadPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function buildBulbsAlongQuad(
  count: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  tMin = 0.06,
  tMax = 0.94,
  scale = 1
): BulbSpec[] {
  const out: BulbSpec[] = [];
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const t = tMin + frac * (tMax - tMin);
    const pt = quadPoint(x0, y0, cx, cy, x1, y1, t);
    out.push({
      x: Math.round(pt.x * 10) / 10,
      y: Math.round(pt.y * 10) / 10,
      colorIdx: i % JEWEL_PALETTE.length,
      dur: Number((3.4 + ((i * 37) % 15) * 0.1).toFixed(2)),
      delay: Number((((i * 53) % 24) * -0.15).toFixed(2)),
      scale,
    });
  }
  return out;
}

const HEADER_BULBS = buildBulbsAlongQuad(10, 4, 4, 96, 54, 188, 6, 0.07, 0.93, 0.78);
const HEADER_BAUBLES: BaubleSpec[] = [
  { x: 52, wireY: quadPoint(4, 4, 96, 54, 188, 6, ((52 - 4) / 184)).y, drop: 13, r: 6.5 },
  { x: 142, wireY: quadPoint(4, 4, 96, 54, 188, 6, ((142 - 4) / 184)).y, drop: 15, r: 7.2 },
];

const CALENDAR_BULBS = buildBulbsAlongQuad(10, 6, 6, 180, 24, 354, 6, 0.08, 0.92, 0.79);

const STARTUP_TOP_BULBS = buildBulbsAlongQuad(16, 10, 12, 195, 70, 380, 12, 0.05, 0.95, 0.8);
const STARTUP_TOP_BAUBLES: BaubleSpec[] = [
  { x: 96, wireY: quadPoint(10, 12, 195, 70, 380, 12, ((96 - 10) / 370)).y, drop: 16, r: 7.2 },
  { x: 294, wireY: quadPoint(10, 12, 195, 70, 380, 12, ((294 - 10) / 370)).y, drop: 18, r: 7.5 },
];
const STARTUP_HANGING_STARS: HangingStarSpec[] = [
  { x: 54, wireY: quadPoint(10, 12, 195, 70, 380, 12, 0.12).y, drop: 43, size: 5 },
  { x: 150, wireY: quadPoint(10, 12, 195, 70, 380, 12, 0.38).y, drop: 55, size: 4.5 },
  { x: 242, wireY: quadPoint(10, 12, 195, 70, 380, 12, 0.62).y, drop: 34, size: 5 },
  { x: 336, wireY: quadPoint(10, 12, 195, 70, 380, 12, 0.88).y, drop: 52, size: 4.5 },
];

const STARTUP_BOTTOM_BULBS = buildBulbsAlongQuad(14, 18, 6, 195, 36, 372, 6, 0.06, 0.94, 0.76);
const COMPACT_BULBS = buildBulbsAlongQuad(9, 6, 4, 110, 32, 214, 4, 0.08, 0.92, 0.86);

export const ChristmasGarland: React.FC<ChristmasGarlandProps> = ({
  variant = 'header',
  animated,
  className = '',
  forceShow = false,
}) => {
  const { isChristmas, garlandsAnimated } = useSeasonalTheme();
  const uid = useId().replace(/:/g, '');
  if (!isChristmas && !forceShow) return null;

  const isAnim = animated ?? garlandsAnimated;
  const resolved = variant === 'splash' ? 'startup-top' : variant;
  const baubleGradId = `baub-${uid}`;
  const haloGradId = `halo-${uid}`;

  const renderJewelBulb = (b: BulbSpec, idx: number) => {
    const col = JEWEL_PALETTE[b.colorIdx];
    const s = b.scale ?? 1;
    const phaseClass = isAnim ? `xmas-bulb-${(idx % 4) + 1}` : undefined;
    const haloClass = isAnim ? 'xmas-halo' : undefined;

    return (
      <g
        key={idx}
        transform={`translate(${b.x}, ${b.y}) scale(${s})`}
        data-garland-bulb={idx}
      >
        {/* Short hanging stem + metallic gold socket */}
        <line x1="0" y1="0" x2="0" y2="3" stroke="#C9A86A" strokeWidth="0.9" />
        <rect x="-1.7" y="2.4" width="3.4" height="2.2" rx="0.7" fill="#D5B272" stroke="#6E5730" strokeWidth="0.35" />
        {/* Restrained concentric colored halo (no heavy CSS blur) */}
        <g className={haloClass} style={isAnim ? { animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` } : undefined}>
          <circle cx="0" cy="8.4" r="16" fill={`url(#${haloGradId}-${b.colorIdx})`} />
          <ellipse cx="0" cy="15" rx="6" ry="1.5" fill={col.glow} opacity=".31" />
        </g>
        {/* A small pool of reflected color sits on the cable attachment. */}
        <ellipse cx="0" cy="1.1" rx="2.5" ry=".6" fill={col.glow} opacity=".2" />
        {/* Faceted jewel / gemstone body */}
        <g className={phaseClass} style={isAnim ? { animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` } : undefined}>
          <path
            d="M-1.6 4.4 Q0 3.9 1.6 4.4 L3.3 6.3 L3.1 9.5 Q2 12.1 0 13.1 Q-2 12.1-3.1 9.5 L-3.3 6.3Z"
            fill={col.rim}
            stroke={col.core}
            strokeWidth="0.65"
          />
          {/* Brighter inner faceted jewel surface */}
          <path
            d="M0 5 L1.8 6.4 L1.6 9.1 L0 11.7 L-1.6 9.1 L-1.8 6.4Z"
            fill={col.core}
            opacity="0.95"
          />
          <path d="M-2.8 6.4L0 5L2.7 6.5M0 5V11.7" fill="none" stroke={col.core} strokeWidth=".4" opacity=".6" />
          <ellipse cx=".25" cy="9.4" rx="1" ry="1.5" fill="#FFFEF0" opacity=".95" />
          <path d="M-2.1 9.8q2.1 3.7 4.2 0" stroke="#FFF9EC" strokeWidth=".36" opacity=".72" />
          {/* Crisp white reflective specular highlight */}
          <ellipse cx="-1" cy="7.2" rx="0.85" ry="1.4" transform="rotate(-14 -1 7.2)" fill="#FFFFFF" opacity="0.96" />
        </g>
      </g>
    );
  };

  const renderBauble = (ba: BaubleSpec, idx: number) => (
    <g key={`b-${idx}`} data-garland-bauble={idx}>
      {/* Thin vertical gold thread */}
      <line x1={ba.x} y1={ba.wireY} x2={ba.x} y2={ba.wireY + ba.drop} stroke="#E4C47A" strokeWidth="0.85" opacity="0.88" />
      {/* Gold crown cap */}
      <rect x={ba.x - 2.3} y={ba.wireY + ba.drop - 1.2} width="4.6" height="2.4" rx="0.8" fill="#E8C77B" stroke="#7A5F2C" strokeWidth="0.35" />
      {/* Muted purple jewel bauble body with gold rim */}
      <circle
        cx={ba.x}
        cy={ba.wireY + ba.drop + ba.r}
        r={ba.r}
        fill={`url(#${baubleGradId})`}
        stroke="#E4C178"
        strokeWidth="0.95"
      />
      {/* Subtle decorative gold equator band */}
      <path
        d={`M ${ba.x - ba.r + 1.1} ${ba.wireY + ba.drop + ba.r} Q ${ba.x} ${ba.wireY + ba.drop + ba.r + 2.1} ${ba.x + ba.r - 1.1} ${ba.wireY + ba.drop + ba.r}`}
        fill="none"
        stroke="#F4DC9E"
        strokeWidth="0.55"
        opacity="0.65"
      />
      {/* Specular highlight */}
      <ellipse
        cx={ba.x - ba.r * 0.34}
        cy={ba.wireY + ba.drop + ba.r * 0.68}
        rx={ba.r * 0.24}
        ry={ba.r * 0.16}
        transform={`rotate(-28 ${ba.x - ba.r * 0.34} ${ba.wireY + ba.drop + ba.r * 0.68})`}
        fill="#FFFFFF"
        opacity="0.72"
      />
    </g>
  );

  const renderHangingStar = (st: HangingStarSpec, idx: number) => {
    const cy = st.wireY + st.drop;
    const r = st.size;
    return (
      <g key={`hs-${idx}`}>
        <line x1={st.x} y1={st.wireY} x2={st.x} y2={cy - r * 0.6} stroke="#E6C77E" strokeWidth="0.65" opacity="0.72" />
        <path
          d={`M ${st.x} ${cy - r} L ${st.x + r * 0.22} ${cy - r * 0.22} L ${st.x + r} ${cy} L ${st.x + r * 0.22} ${cy + r * 0.22} L ${st.x} ${cy + r} L ${st.x - r * 0.22} ${cy + r * 0.22} L ${st.x - r} ${cy} L ${st.x - r * 0.22} ${cy - r * 0.22} Z`}
          fill="#F5D993"
          opacity="0.92"
        />
      </g>
    );
  };

  const renderBaubleDefs = () => (
    <defs>
      {JEWEL_PALETTE.map((color, index) => <radialGradient key={index} id={`${haloGradId}-${index}`}>
        <stop offset="0" stopColor={color.glow} stopOpacity="1" />
        <stop offset=".3" stopColor={color.glow} stopOpacity=".62" />
        <stop offset=".65" stopColor={color.glow} stopOpacity=".18" />
        <stop offset="1" stopColor={color.glow} stopOpacity="0" />
      </radialGradient>)}
      <radialGradient id={baubleGradId} cx="35%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#B893E6" />
        <stop offset="52%" stopColor="#7C56A8" />
        <stop offset="100%" stopColor="#462C6B" />
      </radialGradient>
    </defs>
  );

  if (resolved === 'header') {
    return (
      <div
        data-testid="christmas-garland-header"
        data-animated={isAnim ? 'true' : 'false'}
        aria-hidden="true"
        className={`pointer-events-none select-none overflow-visible ${className}`}
      >
        <svg viewBox="0 0 192 66" className="w-full h-full block overflow-visible" fill="none">
          {renderBaubleDefs()}
          <g stroke="#B6A37B" fill="#6D766F" strokeWidth=".6">
            <circle cx="4" cy="4" r="1.4" /><circle cx="188" cy="6" r="1.4" />
          </g>
          {/* Natural deeply curved hanging wire */}
          <path d="M 4 4 Q 96 54 188 6" stroke="#8C99B8" strokeWidth="1.25" strokeLinecap="round" opacity="0.85" />
          <path d="M 4 4 Q 96 54 188 6" stroke="#D8C294" strokeWidth="0.55" strokeLinecap="round" opacity="0.5" />
          {isAnim && <path className="xmas-wire-glint" d="M 4 4 Q 96 54 188 6" stroke="#FFF1C7" strokeWidth=".8" strokeDasharray="9 240" opacity=".8" />}
          {HEADER_BAUBLES.map(renderBauble)}
          {HEADER_BULBS.map(renderJewelBulb)}
        </svg>
      </div>
    );
  }

  if (resolved === 'calendar') {
    return (
      <div
        data-testid="christmas-garland-calendar"
        data-animated={isAnim ? 'true' : 'false'}
        aria-hidden="true"
        className={`pointer-events-none select-none absolute inset-x-0 -top-[5px] z-10 overflow-visible ${className}`}
      >
        <svg viewBox="0 0 360 32" className="w-full h-[32px] block overflow-visible" preserveAspectRatio="none" fill="none">
          {renderBaubleDefs()}
          <path d="M 6 7 Q 180 25 354 7" stroke="#263747" opacity=".4" strokeWidth="2"/>
          <path d="M 6 6 Q 180 24 354 6" stroke="#8B99B8" strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
          {isAnim && <path className="xmas-wire-glint" d="M 6 6 Q 180 24 354 6" stroke="#FFF1C7" strokeWidth=".65" strokeDasharray="10 390" opacity=".7" />}
          <g stroke="#B8B2A1" fill="#788793" strokeWidth=".6">
            <circle cx="6" cy="6" r="1.2" /><circle cx="354" cy="6" r="1.2" />
          </g>
          <path d="M7 7l4 2m339-1 4-2" stroke="#d7c495" strokeWidth="1.3" strokeLinecap="round"/>
          {CALENDAR_BULBS.map(renderJewelBulb)}
        </svg>
      </div>
    );
  }

  if (resolved === 'startup-top') {
    return (
      <div
        data-testid="christmas-garland-startup-top"
        aria-hidden="true"
        className={`pointer-events-none select-none w-full overflow-visible ${className}`}
      >
        <svg viewBox="0 0 390 88" className="w-full h-auto block overflow-visible" fill="none">
          {renderBaubleDefs()}
          <path d="M 10 12 Q 195 70 380 12" stroke="#8FA0C4" strokeWidth="1.35" strokeLinecap="round" opacity="0.85" />
          {isAnim && <path className="xmas-wire-glint" d="M 10 12 Q 195 70 380 12" stroke="#FFF1C7" strokeWidth=".7" strokeDasharray="11 420" opacity=".65" />}
          {STARTUP_HANGING_STARS.map(renderHangingStar)}
          {STARTUP_TOP_BAUBLES.map(renderBauble)}
          {STARTUP_TOP_BULBS.map(renderJewelBulb)}
        </svg>
      </div>
    );
  }

  if (resolved === 'startup-bottom') {
    return (
      <div
        data-testid="christmas-garland-startup-bottom"
        aria-hidden="true"
        className={`pointer-events-none select-none w-full overflow-visible ${className}`}
      >
        <svg viewBox="0 0 390 46" className="w-full h-auto block overflow-visible" fill="none">
          {renderBaubleDefs()}
          <path d="M 18 6 Q 195 36 372 6" stroke="#8FA0C4" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
          {STARTUP_BOTTOM_BULBS.map(renderJewelBulb)}
        </svg>
      </div>
    );
  }

  return (
    <div
      data-testid="christmas-garland-compact"
      aria-hidden="true"
      className={`pointer-events-none select-none w-full overflow-visible ${className}`}
    >
      <svg viewBox="0 0 220 38" className="w-full h-[38px] block overflow-visible" fill="none">
        {renderBaubleDefs()}
        <path d="M 6 4 Q 110 32 214 4" stroke="#8C99B8" strokeWidth="1.15" strokeLinecap="round" opacity="0.85" />
        {COMPACT_BULBS.map(renderJewelBulb)}
      </svg>
    </div>
  );
};
