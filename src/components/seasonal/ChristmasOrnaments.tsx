import React, { useId } from 'react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';

interface OrnamentProps {
  className?: string;
  size?: number;
  animated?: boolean;
}

/**
 * Reference-accurate 12-ray Golden Radial Starburst ornament (Section 14).
 * Features 12 slender tapered rays, alternating tip details, 4 tiny diagonal
 * cross-sparkles, and a bright central star core.
 */
export const GoldenRadialStarburst: React.FC<OrnamentProps & { animated?: boolean }> = ({
  className = '', size = 40, animated = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true"
    className={`shrink-0 ${animated ? 'xmas-star-twinkle' : ''} ${className}`}>
    {Array.from({ length: 12 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 30} 32 32)`}>
        <path d={`M32 29 V${i % 3 === 0 ? 4 : 8}`} stroke={i % 2 ? '#D9B574' : '#F0D595'}
          strokeWidth={i % 3 === 0 ? '1.25' : '.9'} strokeLinecap="round" />
        <circle cx="32" cy={i % 3 === 0 ? 2.7 : 5.5} r={i % 3 === 0 ? '.95' : '.65'} fill="#EBD49D" />
        {i % 3 === 0 && <path d="M29 13L32 16 35 13" stroke="#D9B574" strokeWidth=".6" />}
      </g>
    ))}
    <circle cx="32" cy="32" r="6.4" fill="#ebc676" opacity=".08"/>
    <circle cx="32" cy="32" r="3.8" fill="#f5d591" opacity=".16"/>
    <circle cx="32" cy="32" r="2.3" stroke="#F2D998" strokeWidth=".65" />
    <path d="M32 26L33 31 38 32 33 33 32 38 31 33 26 32 31 31Z" fill="#F5DEAA" />
    <g fill="#E8CF92">
      <path d="M9 20v5m-2.5-2.5h5M51 42v6m-3-3h6M18 51v4m-2-2h4M47 12v4m-2-2h4" stroke="#E8CF92" strokeWidth=".55" />
      <circle cx="8" cy="42" r=".65" /><circle cx="43" cy="56" r=".65" />
    </g>
  </svg>
);

/** Alias preserved for backward compatibility. */
export const GoldenStarburst = GoldenRadialStarburst;

/**
 * Reference-accurate Golden 4-Point Header Star Cluster (Section 9)
 * positioned above the upper-right snow island of the Calendar card.
 */
export const GoldenHeaderStarCluster: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isChristmas, animationsEnabled } = useSeasonalTheme();
  const starId = useId();
  if (!isChristmas) return null;
  return (
    <svg
      data-testid="golden-header-star-cluster"
      width="74"
      height="34"
      viewBox="0 0 74 34"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none shrink-0 ${className}`}
    >
      <defs><linearGradient id={starId} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff3c5"/><stop offset=".38" stopColor="#f4d38b"/><stop offset=".7" stopColor="#b68b49"/><stop offset="1" stopColor="#f4ddaa"/></linearGradient></defs>
      {/* Large elongated 4-point star (~26px) */}
      <g className={animationsEnabled ? 'xmas-star-twinkle' : ''}>
        <circle cx="46" cy="16" r="6.5" fill="#F0C86E" opacity=".13" />
        <path
          d="M46 0 L47.6 13.8 L57 16 L47.6 18.1 L46 31 L44.4 18.1 L35 16 L44.4 13.8 Z"
          fill={`url(#${starId})`}
        />
        <path d="M46 2v14l-9 .2m9-.2 1.2 1.5" stroke="#fff8de" strokeWidth=".55" opacity=".85"/>
        <circle cx="46" cy="16" r="1.8"  fill="#FFF9E0" />
      </g>
      {/* Medium 4-point star (~17px) */}
      <path
        transform="translate(-5 -1)"
        d="M19 8 L20.4 15.2 L27 16.5 L20.4 17.8 L19 25 L17.6 17.8 L11 16.5 L17.6 15.2 Z"
        fill="#E5C072"
        opacity="0.92"
      />
      <circle cx="14" cy="15.5" r="5" fill="#E6C476" opacity=".07" />
      {/* Small 4-point star (~10px) */}
      <path
        d="M66 13 L66.5 18 L70 19 L66.5 19.5 L66 23 L65.5 19.5 L62 19 L65.5 18 Z"
        fill="#EAC980"
        opacity="0.88"
      />
      {/* Tiny sparkle dots */}
      <circle cx="31" cy="8" r="1.1" fill="#F8E4AE" opacity="0.85" />
      <circle cx="6" cy="24" r="0.95" fill="#F8E4AE" opacity="0.7" />
      <circle cx="58" cy="7" r="0.9" fill="#F8E4AE" opacity="0.75" />
    </svg>
  );
};

/**
 * Detailed snowy pine branch with visible stem, layered evergreen needles,
 * and crisp white snow highlights (Section 18 — startup corners).
 */
const PINE_SPRIGS = Array.from({ length: 13 }, (_, index) => {
  const x = 5 + index * 7.5;
  const y = 9 + index * 2.65;
  const top = index % 2 === 0;
  return { x, y, angle: top ? -36 + 12 * Math.sin(index * 2.4) : 49 + 17 * Math.cos(index), length: 22 + (index * 7 % 17) };
});

export const ChristmasPineBranch: React.FC<{ side?: 'left' | 'right'; className?: string }> = ({
  side = 'left', className = '',
}) => (
  /* Painted bounds are x[-4,128.3], y[-20.32,67.3]; include the needles and stroke
     inside this SVG instead of clipping them at y=0. Paths/artwork stay unchanged. */
  <svg viewBox="-6 -22 136 92" fill="none" aria-hidden="true"
    className={`pointer-events-none select-none ${side === 'right' ? '-scale-x-100' : ''} ${className}`}>
    <path d="M-4 7 Q48 18 114 48" stroke="#66513B" strokeWidth="2.2" />
    <path d="M-4 6 Q48 17 114 47" stroke="#B79E66" strokeWidth=".55" />
    {PINE_SPRIGS.map(({ x, y, angle, length }, index) => (
      <g key={index} transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path d={`M0 0 Q${length / 2} -2 ${length} 0`} stroke="#597454" strokeWidth=".8" />
        {Array.from({ length: 11 }, (_, n) => {
          const position = 2 + n * (length - 4) / 11;
          const needle = 8.5 - n * .43 + (index % 3) + Math.sin(n * 1.8 + index) * 1.4;
          return <g key={n} strokeLinecap="round">
            <path d={`M${position} 0 Q${position - 3.2} ${-needle * .60} ${position - 4.8} ${-needle} M${position} 0 Q${position - 3.7} ${needle * .32} ${position - 4} ${needle * .8}`}
              stroke={n % 3 === 0 ? '#93AE82' : n % 3 === 1 ? '#426E58' : '#6B9772'} strokeWidth={n % 3 === 0 ? ".85" : ".65"} />
            {n % 3 === 0 && <path d={`M${position - 4.8} ${-needle} l1.8 3.4`}
              stroke="#E9F2EF" strokeWidth="1.1" opacity=".9" />}
          </g>;
        })}
      </g>
    ))}
    <g fill="#F0F6F7" opacity=".92">
      <path d="M6 10 Q9 6 13 9 Q17 6 20 11 L29 15 Q16 14 6 10Z" />
      <path d="M45 23 Q50 17 54 21 Q58 19 63 26 L71 29 Q56 28 45 23Z" />
      <path d="M88 39 Q92 33 97 38 Q101 35 108 44 Q96 42 88 39Z" />
    </g>
    <g fill="#D7A551"><circle cx="25" cy="22" r="1.4" /><circle cx="72" cy="34" r="1.2" /></g>
  </svg>
);

/** Legacy alias kept for compatibility. */
export const ChristmasPineCorner = ChristmasPineBranch;

/**
 * Layered evergreen Christmas tree with golden top star, snow tips, and subtle ornaments.
 */
const TREE_BOUGHS = [
  { y: 14, width: 8, height: 9 }, { y: 21, width: 12, height: 10 },
  { y: 29, width: 17, height: 10 }, { y: 37, width: 20, height: 11 },
];

export const ChristmasTreeAccent: React.FC<OrnamentProps> = ({ className = '', size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 48 56" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <rect x="22" y="44" width="4" height="10" rx=".8" fill="#6F4C36" />
    {TREE_BOUGHS.map(({ y, width: w, height: h }, i) => (
      <g key={y}>
        <path d={`M24 ${y - 8} C${24 - w * .2} ${y - 1} ${24 - w * .7} ${y + 2} ${24 - w} ${y + h}
          l4 -1 -1 3 5 -1 -1 2 6 -1 3 1 4 -1 5 1 -1 -2 5 1 -1 -3 4 1
          C${24 + w * .7} ${y + 2} ${24 + w * .2} ${y - 1} 24 ${y - 8}Z`}
          fill={['#436D51', '#365E46', '#315C45', '#294F3B'][i]} />
        <path d={`M24 ${y - 6} Q${24 - w * .4} ${y + 3} ${24 - w + 3} ${y + h - 2}
          Q${24 - w * .5} ${y + h - 5} 24 ${y + h - 2} Q${24 + w * .5} ${y + h - 5} ${24 + w - 3} ${y + h - 2}
          Q${24 + w * .4} ${y + 3} 24 ${y - 6}Z`} fill="#75A078" opacity=".42" />
        <path d={`M${24 - w + 1} ${y + h - 1} q3 -3 5 -2 q2 -3 5 -1 q3 -2 5 0 q3 -2 6 0 l${Math.max(0,w * 2 - 22)} 3 q-4 -1 -6 1 q-3 -2 -5 0 q-3 -2 -5 0 q-2 -2 -5 0Z`}
          fill="#EFF5EE" opacity=".95" />
      </g>
    ))}
    <g fill="#E7BD66"><circle cx="20" cy="19" r="1.1" /><circle cx="29" cy="28" r="1.1" /><circle cx="16" cy="37" r="1.2" /><circle cx="32" cy="43" r="1.3" /></g>
    <g fill="#C47987"><circle cx="28" cy="20" r="1" /><circle cx="21" cy="30" r="1.1" /><circle cx="23" cy="43" r="1.1" /></g>
    <g fill="#ADC9C4"><circle cx="33" cy="36" r="1" /><circle cx="12" cy="44" r="1" /></g>
    <path d="M24 1 L25.3 5.1 29.5 5.3 26.1 7.8 27.2 12 24 9.4 20.8 12 21.9 7.8 18.5 5.3 22.7 5.1Z" fill="#EBCD7F" />
    <path d="M24 2.5V8M21.5 6H26.5" stroke="#FFF5CB" strokeWidth=".6" />
  </svg>
);

/** Winter book emblem used only by the festive startup and appearance preview. */
export const ChristmasBrandLogo: React.FC<OrnamentProps & { showSnowCap?: boolean }> = ({
  className = '', size = 44, showSnowCap = false,
}) => {
  const id = useId();
  return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
    <defs><linearGradient id={id} x2=".8" y2="1"><stop stopColor="#35415c"/><stop offset="1" stopColor="#202b46"/></linearGradient></defs>
    <rect x="1" y="1" width="62" height="62" rx="12" fill={'url(#' + id + ')'} stroke="#71839d" strokeWidth=".75"/>
    <path d="M13 26Q20 25 22 22Q28 23 32 27V47Q24 42 13 46Z" stroke="#eef2fa" strokeWidth=".9" strokeLinejoin="round"/>
    <path d="M32 27Q38 23 42 23Q46 26 51 25V46Q41 42 32 47Z M38 24V39L41 36L44 39V24" stroke="#f0ce86" strokeWidth=".9" strokeLinejoin="round"/>
    <g transform="translate(49 14)" stroke="#f8d78d" strokeLinecap="round">
      {Array.from({length: 14}, (_, i) => <g key={i} transform={'rotate(' + i * 360 / 14 + ')'}>
        <path d={i % 2 ? 'M0 -2V-7.3' : 'M0 -1.8V-9.2'} strokeWidth={i % 2 ? '.66' : '.86'}/>
        <circle cy={i % 2 ? -8.6 : -10.5} r=".45" fill="#ffe9ab" stroke="none"/>
      </g>)}
      <circle r="1.55" fill="#ffecb8" strokeWidth=".5"/>
    </g>
    {showSnowCap && <path d="M6 7Q8 3 13 4Q17 1 20 3Q25 1 29 4Q34 3 36 5Q29 6 23 5Q16 7 13 5Z" fill="#eaf5fa"/>}
  </svg>;
};

export const FestiveGiftAccent: React.FC<OrnamentProps> = ({ className = '', size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <rect x="4" y="10" width="16" height="10" rx="2" fill="#B83B55" stroke="#F3D68D" strokeWidth="1" />
    <rect x="3" y="7" width="18" height="3.5" rx="1" fill="#D14964" />
    <rect x="10.7" y="7" width="2.6" height="13" fill="#F3D68D" />
    <path d="M12 7 C10 3.5, 6 4, 7.5 6.8 C8.2 7.5, 10.5 7.2, 12 7 Z M12 7 C14 3.5, 18 4, 16.5 6.8 C15.8 7.5, 13.5 7.2, 12 7 Z" fill="#F7DF9C" />
  </svg>
);

export const CandyCaneAccent: React.FC<OrnamentProps> = ({ className = '', size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M15 20 L15 8.5 C15 5.2, 12.6 3.5, 10.2 3.5 C7.8 3.5, 6.2 5.4, 6.2 7.6" stroke="#F8FAFC" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M15 20 L15 8.5 C15 5.2, 12.6 3.5, 10.2 3.5 C7.8 3.5, 6.2 5.4, 6.2 7.6" stroke="#D93D59" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="2.5 3" />
  </svg>
);

export const FestiveBellAccent: React.FC<OrnamentProps> = ({ className = '', size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M12 4 C8.2 4, 6 7, 6 11 L4.5 16.5 L19.5 16.5 L18 11 C18 7, 15.8 4, 12 4 Z" fill="#E8C272" stroke="#9E7932" strokeWidth="0.9" />
    <circle cx="12" cy="18.2" r="2" fill="#C99D44" />
    <circle cx="12" cy="3.2" r="1.2" fill="#F8E2A6" />
  </svg>
);
