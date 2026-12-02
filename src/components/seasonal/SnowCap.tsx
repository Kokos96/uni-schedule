import React, { useId } from 'react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';

export type SnowCapVariant = 'island-sm' | 'island-md' | 'island-lg' | 'calendar-dual' | 'lesson-pair' | 'dock' | 'mounds' | 'full' | 'subtle' | 'none';
export interface SnowCapProps { variant?: SnowCapVariant; position?: 'left' | 'right' | 'dual'; className?: string }

// Distinct windward ridges and fractured leeward lips, in CSS pixel units.
const DEPOSITS = [
  { width: 88, body: 'M1 11L8 8 13 8Q17 4 22 5L27 3 31 4 35 3Q41 2 46 5L50 6 56 5 60 7 64 7Q69 5 75 8L87 11 80 12 75 11 69 13 65 12 60 14 55 13 50 11 46 13 43 17 41 13 38 12 32 13 28 12 23 14 18 12 12 13Z', ridge: 'M9 9l9-2 5-2 7 .4 M34 5l5-1 7 2 M55 7l5 .4 5 2' },
  { width: 124, body: 'M1 12L8 9 14 9 21 6 29 7 33 5 42 5Q46 1 53 2L61 3 66 2 71 4 80 4 85 6 94 5 101 7 106 7 114 10 123 11 118 13 111 12 105 14 99 12 94 13 89 12 84 15 79 14 74 12 70 14 68 19 65 14 59 13 54 15 48 14 43 12 37 14 30 13 25 15 21 13 16 14 11 12Z', ridge: 'M15 9l9-2 7 1 M36 7l9-2 6-2 8 1 M64 4l6 1 6-.5 M91 7l6-.3 7 2' },
  { width: 158, body: 'M1 13L11 9 19 9 23 7 32 8 39 5 47 6 55 4 62 5 69 3 75 3 81 1Q86 0 94 3L101 3 107 5 114 4 120 6 127 5 134 8 140 8 148 10 157 12 150 13 143 12 139 14 133 13 128 15 121 14 115 16 109 13 104 14 100 19 97 14 92 13 85 15 80 15 74 13 68 15 62 14 57 16 50 14 45 13 40 15 35 14 30 16 26 14 20 15 15 13 9 14Z', ridge: 'M22 9l10 0 8-3 8 1 M56 6l8 0 7-2 M77 4l7-2 10 2 M112 6l8 1 7-1 8 3' },
  { width: 94, body: 'M1 11L9 8 16 8 21 5 29 6 36 3 42 4 48 2 54 3 58 5 66 5 70 7 78 6 84 9 93 11 87 12 81 11 77 13 71 12 66 14 61 13 57 12 52 13 49 18 46 13 41 12 36 14 31 13 27 14 22 12 16 13 11 12Z', ridge: 'M12 9l9-3 7 1 M36 5l6-.6 6-1.4 7 2 M64 7l6 1 7-1' },
] as const;

export const SnowCap: React.FC<SnowCapProps> = ({ variant = 'island-md', position = 'right', className = '' }) => {
  const { isChristmas } = useSeasonalTheme();
  const id = useId().replace(/:/g, '');
  if (!isChristmas || variant === 'none') return null;
  const resolved = variant === 'mounds' ? 'calendar-dual' : variant === 'full' ? 'island-lg' : variant === 'subtle' ? 'island-sm' : variant;
  const dual = ['calendar-dual', 'lesson-pair', 'dock'].includes(resolved) || position === 'dual';
  const index = resolved === 'island-sm' ? 0 : resolved === 'island-lg' ? 2 : 1;
  const material = [
    { depth: 'M10 9Q22 8 31 11T51 10Q61 8 72 10L84 10Q72 14 61 12Q55 15 50 11Q39 11 29 13Q20 15 10 9Z', cap: 'M17 7Q23 3 31 5Q36 4 40 6Q29 6 23 8Z M49 6Q57 4 64 7L72 8Q58 7 54 8Z', ice: 'M42 12Q44 12 43.5 18L43 21L41.8 15Z M61 11L60.7 17L59.5 12Z' },
    { depth: 'M12 10Q27 9 39 11Q47 10 55 12Q65 9 76 11Q88 10 98 12L117 11Q102 16 89 13Q82 16 77 12Q69 12 65 17Q61 13 56 13Q48 16 44 12Q30 16 21 12Z', cap: 'M25 8Q32 4 41 6Q49 2 57 5Q47 5 42 8Z M62 6Q69 3 78 7L88 7Q78 9 69 8Z M95 9Q105 7 113 10L105 11Z', ice: 'M67 13Q69 12 68.6 19L68 23L66.5 17Z M91 12L90.5 18L89.6 13Z' },
    { depth: 'M13 10Q30 9 43 12Q54 10 65 13Q76 10 87 13Q98 10 111 12Q127 10 142 12L151 12Q136 17 121 14Q113 17 109 13Q99 13 96 19Q89 13 85 14Q78 17 73 13Q61 17 54 15Q43 13 36 15Q27 17 23 13Z', cap: 'M26 8Q33 4 42 6Q49 2 59 5Q48 5 42 8Z M63 6Q73 3 83 6L93 7Q82 9 72 8Z M105 8Q119 5 130 9Q116 8 113 10Z', ice: 'M98 14Q100 12 99 21L98.3 25L96.8 18Z M122 13L121 18L120.3 14Z' },
    { depth: 'M11 9Q24 8 37 11Q48 9 59 11Q71 9 84 11L89 11Q77 15 65 13Q60 15 57 11Q48 11 46 17Q41 12 36 13Q28 15 26 11Q18 13 11 9Z', cap: 'M25 7Q32 3 41 5Q48 2 56 5Q43 5 36 8Z M62 7Q71 5 78 8L70 9Z', ice: 'M48.5 12Q50 11 49.6 19L49 23L47.5 16Z' },
  ];
  const bank = (i: number, x = 0) => <g transform={`translate(${x} 0)`}>
    <defs><clipPath id={`bank-${id}-${i}-${x}`}><path d={DEPOSITS[i].body} /></clipPath></defs>
    <path d={DEPOSITS[i].body} fill='#142D43' opacity='.26' transform='translate(0 1.3)' />
    <path d={`M${DEPOSITS[i].width*.13} 9q2-6 8-5q4-5 10-1q5-2 9 4q-13-2-27 2Z M${DEPOSITS[i].width*.58} 9q3-5 7-3q5-5 11-1l7 5q-12-3-25-1Z`} fill="#f9fdff" stroke="#d9e7ef" strokeWidth=".4"/>
    <path d={material[i].ice} fill={`url(#ice-${id})`} stroke='#DAF1FB' strokeWidth='.3' />
    <path d={DEPOSITS[i].body} fill={`url(#snow-${id})`} stroke='#B8CFDC' strokeWidth='.4' strokeLinejoin='round' />
    <g clipPath={`url(#bank-${id}-${i}-${x})`}>
      <path d={material[i].depth} fill='#8CB5CC' opacity='.55' />
      <path d={DEPOSITS[i].ridge} transform="translate(1 2)" stroke="#a6c3d3" strokeWidth="1.4" opacity=".66" fill="none" />
      <path d={`M${DEPOSITS[i].width*.2} 8q7-3 13-1m5 3 8-1m${DEPOSITS[i].width*.27} 0 8 2`} stroke="#bbd3e0" strokeWidth=".7" fill="none"/>
      <path d={material[i].cap} fill='white' opacity='.9' />
      <path d={DEPOSITS[i].ridge} fill='none' stroke='white' strokeWidth='.8' strokeLinecap='round' opacity='.9' />
      {[.16,.29,.37,.53,.67,.79,.88].map((fraction, n) => <g key={n} transform={`translate(${DEPOSITS[i].width*fraction} ${7+(n%3)*1.3})`}>
        <path d='M-.7 0H.7M0-.6V.6' stroke={n%2 ? '#AFCBDF' : '#FFFFFF'} strokeWidth='.45' opacity='.65' />
      </g>)}
    </g>
  </g>;
  return <div data-testid='seasonal-snow-cap' data-snow-variant={resolved} aria-hidden='true'
    className={`pointer-events-none select-none absolute z-20 overflow-visible ${dual ? 'inset-x-0' : position === 'left' ? 'left-3' : 'right-3'} ${className}`}
    style={{ marginTop: 0, top: resolved === 'dock' ? -10 : -15, ...(dual ? {} : { width: DEPOSITS[index].width }) }}>
    <svg viewBox={dual ? '0 0 360 24' : `0 0 ${DEPOSITS[index].width} 24`} className='block h-[24px] w-full overflow-visible' preserveAspectRatio={dual ? 'none' : 'xMidYMid meet'}>
      <defs><linearGradient id={`snow-${id}`} gradientUnits='userSpaceOnUse' x1='0' y1='3' x2='0' y2='16'>
        <stop offset='0' stopColor='#FFFFFF' /><stop offset='.55' stopColor='#F9FDFF' />
        <stop offset='.78' stopColor='#E5F0F5' /><stop offset='1' stopColor='#A9C9DC' />
      </linearGradient><linearGradient id={`ice-${id}`} gradientUnits='userSpaceOnUse' x1='0' y1='12' x2='0' y2='24'><stop offset='0' stopColor='#CEE8F4' /><stop offset='.65' stopColor='#B2D4E6' stopOpacity='.78' /><stop offset='1' stopColor='#E8F8FF' stopOpacity='.3' /></linearGradient></defs>
      {dual ? <>{bank(resolved === 'dock' ? 3 : 0, resolved === 'dock' ? 16 : 6)}{bank(resolved === 'lesson-pair' ? 3 : resolved === 'dock' ? 0 : 1, resolved === 'lesson-pair' ? 249 : resolved === 'dock' ? 254 : 229)}</> : bank(index)}
    </svg>
  </div>;
};
