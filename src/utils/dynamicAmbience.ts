/**
 * Deterministic OKLab Dynamic Christmas Ambience Engine (v4.4.0).
 *
 * Continuously interpolates coordinated Dark and Light seasonal palettes
 * across the 24-hour local daily cycle:
 *   Midnight Blue (00:00) -> Winter Blue (06:00–10:00) -> Blue-Plum (14:00)
 *   -> Festive Purple (17:00) -> Christmas Burgundy (20:00) -> Burgundy-Plum (23:00)
 *   -> Midnight Blue (24:00, continuous wrap-around).
 *
 * Zero external dependencies, zero network requests, zero per-frame React renders.
 */

export type FestivePaletteMode = 'dynamic' | 'midnight' | 'burgundy';

export interface AmbiencePaletteTokens {
  canvas: string;
  secondary: string;
  surface: string;
  elevated: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  gold: string;
  goldFg: string;
  iceAccent: string;
  redAccent: string;
  wire: string;
  snowShade: string;
  phaseLabelUk: string;
  /** 0..1 evening warmth factor (higher in Burgundy evening for slightly warmer garland glow) */
  warmth: number;
}

interface PaletteAnchor {
  minutes: number; // 0..1440
  tokens: AmbiencePaletteTokens;
}

// --- Perceptually smooth OKLab color interpolation (no muddy sRGB midpoints) ---

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255;
}

function hexToOklab(hex: string): [number, number, number] {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

function oklabToHex(L: number, a: number, b: number): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  return rgbToHex(linearToSrgb(r), linearToSrgb(g), linearToSrgb(bl));
}

export function interpolateHexOklab(hexA: string, hexB: string, t: number): string {
  if (t <= 0) return hexA;
  if (t >= 1) return hexB;
  const [L1, a1, b1] = hexToOklab(hexA);
  const [L2, a2, b2] = hexToOklab(hexB);
  return oklabToHex(L1 + (L2 - L1) * t, a1 + (a2 - a1) * t, b1 + (b2 - b1) * t);
}

function hexToRgbChannels(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return `${r} ${g} ${b}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// --- Coordinated Dark Anchors (Midnight Blue -> Winter Blue -> Festive Purple -> Burgundy -> Midnight Blue) ---

const DARK_MIDNIGHT: AmbiencePaletteTokens = {
  canvas: '#141D33',
  secondary: '#19233B',
  surface: '#202C47',
  elevated: '#27344F',
  border: '#3A4864',
  borderStrong: '#4F6185',
  textPrimary: '#F4F5FC',
  textSecondary: '#B3BED3',
  textMuted: '#8796B2',
  gold: '#DAB879',
  goldFg: '#FFE3AA',
  iceAccent: '#A9CCF6',
  redAccent: '#C9505F',
  wire: '#586B8C',
  snowShade: '#8BA5CE',
  phaseLabelUk: 'Магічна ніч',
  warmth: 0.15,
};

const DARK_WINTER_BLUE: AmbiencePaletteTokens = {
  canvas: '#192840',
  secondary: '#1E2F4A',
  surface: '#243650',
  elevated: '#30435E',
  border: '#425875',
  borderStrong: '#577092',
  textPrimary: '#F2F6FC',
  textSecondary: '#B7C8DD',
  textMuted: '#8CA1BD',
  gold: '#E0C28A',
  goldFg: '#FFE7B8',
  iceAccent: '#B5D7FF',
  redAccent: '#CE5665',
  wire: '#5D7494',
  snowShade: '#94B0D6',
  phaseLabelUk: 'Зимовий день',
  warmth: 0.25,
};

const DARK_FESTIVE_PURPLE: AmbiencePaletteTokens = {
  canvas: '#29233F',
  secondary: '#302948',
  surface: '#39304C',
  elevated: '#463956',
  border: '#59496A',
  borderStrong: '#705D84',
  textPrimary: '#F7F1FC',
  textSecondary: '#C8BBD8',
  textMuted: '#9E8FB2',
  gold: '#E2BD83',
  goldFg: '#FFE2B3',
  iceAccent: '#C6C0F5',
  redAccent: '#D85A72',
  wire: '#6E5B80',
  snowShade: '#A99CC4',
  phaseLabelUk: 'Святковий вечір',
  warmth: 0.65,
};

const DARK_BURGUNDY: AmbiencePaletteTokens = {
  canvas: '#321B2A',
  secondary: '#3B2031',
  surface: '#472535',
  elevated: '#563044',
  border: '#704457',
  borderStrong: '#8A586E',
  textPrimary: '#FCF3F5',
  textSecondary: '#D6B9C3',
  textMuted: '#B08F9B',
  gold: '#E7BF80',
  goldFg: '#FFE5B8',
  iceAccent: '#EBC2CD',
  redAccent: '#E05E6E',
  wire: '#805265',
  snowShade: '#BA94A2',
  phaseLabelUk: 'Різдвяний вечір',
  warmth: 1.0,
};

export const DARK_AMBIENCE_ANCHORS: readonly PaletteAnchor[] = [
  { minutes: 0, tokens: DARK_MIDNIGHT },
  { minutes: 180, tokens: { ...DARK_MIDNIGHT, canvas: '#152037', surface: '#212E4A', phaseLabelUk: 'Магічна ніч' } },
  { minutes: 360, tokens: { ...DARK_WINTER_BLUE, canvas: '#17253D', surface: '#22334C', phaseLabelUk: 'Морозний ранок' } },
  { minutes: 600, tokens: DARK_WINTER_BLUE },
  { minutes: 840, tokens: { ...DARK_FESTIVE_PURPLE, canvas: '#212541', surface: '#2F324E', elevated: '#3B3D5B', border: '#4E5070', phaseLabelUk: 'Сині сутінки' } },
  { minutes: 1020, tokens: DARK_FESTIVE_PURPLE },
  { minutes: 1200, tokens: DARK_BURGUNDY },
  { minutes: 1380, tokens: { ...DARK_FESTIVE_PURPLE, canvas: '#241B31', surface: '#34243D', elevated: '#412D4A', border: '#594261', phaseLabelUk: 'Повернення до півночі', warmth: 0.55 } },
  { minutes: 1440, tokens: DARK_MIDNIGHT },
];

// --- Coordinated Light Anchors (Frosted Morning -> Winter Day -> Festive Afternoon -> Christmas Evening -> Frosted Morning) ---

const LIGHT_FROSTED: AmbiencePaletteTokens = {
  canvas: '#F1F3F9',
  secondary: '#E9EDF5',
  surface: '#FCFCFF',
  elevated: '#F5F7FC',
  border: '#D3DBE8',
  borderStrong: '#B6C3D8',
  textPrimary: '#27334B',
  textSecondary: '#5A6982',
  textMuted: '#6C7B94',
  gold: '#A47735',
  goldFg: '#7D561E',
  iceAccent: '#D5E4FA',
  redAccent: '#B84958',
  wire: '#64748F',
  snowShade: '#A4B6D4',
  phaseLabelUk: 'Морозний ранок',
  warmth: 0.15,
};

const LIGHT_WINTER_DAY: AmbiencePaletteTokens = {
  canvas: '#EDF3F8',
  secondary: '#E4ECF5',
  surface: '#FBFCFF',
  elevated: '#F2F6FB',
  border: '#CEDAE8',
  borderStrong: '#B2C3D8',
  textPrimary: '#24344C',
  textSecondary: '#556782',
  textMuted: '#687A94',
  gold: '#A07433',
  goldFg: '#79541C',
  iceAccent: '#CFE3FC',
  redAccent: '#B64756',
  wire: '#5F7390',
  snowShade: '#9FB6D4',
  phaseLabelUk: 'Зимовий день',
  warmth: 0.25,
};

const LIGHT_FESTIVE_AFTERNOON: AmbiencePaletteTokens = {
  canvas: '#F1EDF5',
  secondary: '#E9E3F0',
  surface: '#FDFBFF',
  elevated: '#F5F1FA',
  border: '#D8CFE3',
  borderStrong: '#C0B4CF',
  textPrimary: '#2F2A45',
  textSecondary: '#645D7B',
  textMuted: '#77708E',
  gold: '#A67838',
  goldFg: '#7F561E',
  iceAccent: '#E2D8F5',
  redAccent: '#B9495D',
  wire: '#73688A',
  snowShade: '#B6AACB',
  phaseLabelUk: 'Святковий вечір',
  warmth: 0.65,
};

const LIGHT_CHRISTMAS_EVENING: AmbiencePaletteTokens = {
  canvas: '#F5EBED',
  secondary: '#EEE1E4',
  surface: '#FFFBF9',
  elevated: '#F9EFF1',
  border: '#DFCCD1',
  borderStrong: '#C9B0B7',
  textPrimary: '#3A252E',
  textSecondary: '#6F545F',
  textMuted: '#826671',
  gold: '#A97434',
  goldFg: '#82541C',
  iceAccent: '#F2DCE0',
  redAccent: '#B84556',
  wire: '#826470',
  snowShade: '#C8AEB6',
  phaseLabelUk: 'Різдвяний вечір',
  warmth: 1.0,
};

export const LIGHT_AMBIENCE_ANCHORS: readonly PaletteAnchor[] = [
  { minutes: 0, tokens: LIGHT_FROSTED },
  { minutes: 180, tokens: LIGHT_FROSTED },
  { minutes: 360, tokens: LIGHT_FROSTED },
  { minutes: 600, tokens: LIGHT_WINTER_DAY },
  { minutes: 840, tokens: { ...LIGHT_FESTIVE_AFTERNOON, canvas: '#EFF0F7', surface: '#FCFCFF', phaseLabelUk: 'Сині сутінки' } },
  { minutes: 1020, tokens: LIGHT_FESTIVE_AFTERNOON },
  { minutes: 1200, tokens: LIGHT_CHRISTMAS_EVENING },
  { minutes: 1380, tokens: { ...LIGHT_FESTIVE_AFTERNOON, canvas: '#F3EDF3', phaseLabelUk: 'Повернення до півночі', warmth: 0.55 } },
  { minutes: 1440, tokens: LIGHT_FROSTED },
];

function interpolatePalette(
  a: AmbiencePaletteTokens,
  b: AmbiencePaletteTokens,
  t: number
): AmbiencePaletteTokens {
  return {
    canvas: interpolateHexOklab(a.canvas, b.canvas, t),
    secondary: interpolateHexOklab(a.secondary, b.secondary, t),
    surface: interpolateHexOklab(a.surface, b.surface, t),
    elevated: interpolateHexOklab(a.elevated, b.elevated, t),
    border: interpolateHexOklab(a.border, b.border, t),
    borderStrong: interpolateHexOklab(a.borderStrong, b.borderStrong, t),
    textPrimary: interpolateHexOklab(a.textPrimary, b.textPrimary, t),
    textSecondary: interpolateHexOklab(a.textSecondary, b.textSecondary, t),
    textMuted: interpolateHexOklab(a.textMuted, b.textMuted, t),
    gold: interpolateHexOklab(a.gold, b.gold, t),
    goldFg: interpolateHexOklab(a.goldFg, b.goldFg, t),
    iceAccent: interpolateHexOklab(a.iceAccent, b.iceAccent, t),
    redAccent: interpolateHexOklab(a.redAccent, b.redAccent, t),
    wire: interpolateHexOklab(a.wire, b.wire, t),
    snowShade: interpolateHexOklab(a.snowShade, b.snowShade, t),
    phaseLabelUk: t < 0.5 ? a.phaseLabelUk : b.phaseLabelUk,
    warmth: a.warmth + (b.warmth - a.warmth) * t,
  };
}

/**
 * Resolves the exact interpolated Christmas ambience tokens for a given local time (minutes 0..1440),
 * palette mode ('dynamic' | 'midnight' | 'burgundy'), and Light/Dark preference.
 */
export function resolveDynamicAmbiencePalette(
  paletteMode: FestivePaletteMode,
  isDark: boolean,
  minutesSinceLocalMidnight: number
): AmbiencePaletteTokens {
  if (paletteMode === 'midnight') {
    return isDark ? DARK_MIDNIGHT : LIGHT_FROSTED;
  }
  if (paletteMode === 'burgundy') {
    return isDark ? DARK_BURGUNDY : LIGHT_CHRISTMAS_EVENING;
  }

  const anchors = isDark ? DARK_AMBIENCE_ANCHORS : LIGHT_AMBIENCE_ANCHORS;
  const wrapped = ((minutesSinceLocalMidnight % 1440) + 1440) % 1440;

  for (let i = 0; i < anchors.length - 1; i++) {
    const start = anchors[i]!;
    const end = anchors[i + 1]!;
    if (wrapped >= start.minutes && wrapped <= end.minutes) {
      const span = Math.max(1, end.minutes - start.minutes);
      const t = (wrapped - start.minutes) / span;
      return interpolatePalette(start.tokens, end.tokens, t);
    }
  }
  return anchors[0]!.tokens;
}

export function getLocalMinutes(date: Date = new Date()): number {
  if (typeof window !== 'undefined') {
    const testMinutes = (window as unknown as { __UNI_AMBIENCE_TEST_MINUTES?: unknown })
      .__UNI_AMBIENCE_TEST_MINUTES;
    if (typeof testMinutes === 'number' && Number.isFinite(testMinutes)) {
      return testMinutes;
    }
  }
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

const DYNAMIC_CSS_VARS = [
  '--rgb-canvas',
  '--rgb-surface',
  '--rgb-surface-elevated',
  '--rgb-border',
  '--rgb-text-primary',
  '--rgb-text-secondary',
  '--rgb-amber',
  '--rgb-terracotta',
  '--rgb-beige',
  '--bg-canvas',
  '--bg-surface',
  '--bg-surface-elevated',
  '--bg-surface-secondary',
  '--border-subtle',
  '--border-strong',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--accent-amber',
  '--accent-amber-fg',
  '--accent-amber-soft',
  '--accent-beige',
  '--bg-glass',
  '--bg-glass-strong',
  '--border-glass',
  '--glow-amber',
  '--xmas-gold',
  '--xmas-gold-bright',
  '--xmas-ice',
  '--xmas-burgundy',
  '--xmas-wire',
  '--xmas-snow-shade',
  '--xmas-warmth',
] as const;

/**
 * Applies interpolated seasonal CSS custom properties onto the root element.
 */
export function applyDynamicAmbienceTokens(
  root: HTMLElement,
  tokens: AmbiencePaletteTokens,
  isDark: boolean
): void {
  const s = root.style;
  s.setProperty('--rgb-canvas', hexToRgbChannels(tokens.canvas));
  s.setProperty('--rgb-surface', hexToRgbChannels(tokens.surface));
  s.setProperty('--rgb-surface-elevated', hexToRgbChannels(tokens.elevated));
  s.setProperty('--rgb-border', hexToRgbChannels(tokens.border));
  s.setProperty('--rgb-text-primary', hexToRgbChannels(tokens.textPrimary));
  s.setProperty('--rgb-text-secondary', hexToRgbChannels(tokens.textSecondary));
  s.setProperty('--rgb-amber', hexToRgbChannels(tokens.gold));
  s.setProperty('--rgb-terracotta', hexToRgbChannels(tokens.redAccent));
  s.setProperty('--rgb-beige', hexToRgbChannels(tokens.iceAccent));

  s.setProperty('--bg-canvas', tokens.canvas);
  s.setProperty('--bg-surface', tokens.surface);
  s.setProperty('--bg-surface-elevated', tokens.elevated);
  s.setProperty('--bg-surface-secondary', tokens.secondary);
  s.setProperty('--border-subtle', tokens.border);
  s.setProperty('--border-strong', tokens.borderStrong);

  s.setProperty('--text-primary', tokens.textPrimary);
  s.setProperty('--text-secondary', tokens.textSecondary);
  s.setProperty('--text-muted', tokens.textMuted);

  s.setProperty('--accent-amber', tokens.gold);
  s.setProperty('--accent-amber-fg', tokens.goldFg);
  s.setProperty('--accent-amber-soft', hexToRgba(tokens.gold, isDark ? 0.17 : 0.14));
  s.setProperty('--accent-beige', tokens.iceAccent);

  s.setProperty('--bg-glass', hexToRgba(tokens.surface, isDark ? 0.80 : 0.85));
  s.setProperty('--bg-glass-strong', hexToRgba(tokens.elevated, isDark ? 0.90 : 0.94));
  s.setProperty('--border-glass', hexToRgba(tokens.gold, isDark ? 0.22 : 0.18));
  s.setProperty('--glow-amber', `0 10px 32px -10px ${hexToRgba(tokens.gold, isDark ? 0.34 : 0.24)}`);

  s.setProperty('--xmas-gold', tokens.gold);
  s.setProperty('--xmas-gold-bright', tokens.goldFg);
  s.setProperty('--xmas-ice', tokens.iceAccent);
  s.setProperty('--xmas-burgundy', tokens.redAccent);
  s.setProperty('--xmas-wire', tokens.wire);
  s.setProperty('--xmas-snow-shade', hexToRgba(tokens.snowShade, isDark ? 0.44 : 0.56));
  s.setProperty('--xmas-warmth', tokens.warmth.toFixed(2));
}

/**
 * Completely removes all inline seasonal overrides so Classic mode returns
 * 100% identically to production v4.3.4.1 with zero residual tokens.
 */
export function clearDynamicAmbienceTokens(root: HTMLElement): void {
  const s = root.style;
  for (const name of DYNAMIC_CSS_VARS) {
    s.removeProperty(name);
  }
}
