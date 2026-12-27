export interface ColorPalette {
  background: string;
  gradientStart: string;
  gradientMid: string;
  gradientEnd: string;
  secondaryBackground: string;
  card: string;
  cardSolid: string;
  elevatedCard: string;
  glassTint: string;
  glassBorder: string;
  glassHandle: string;
  scrim: string;
  shadowColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentOnBg: string; // contrast-checked >= 3:1 against bg/card (buttons, lap ticks, charts, scroller needle)
  accentText: string; // readable text/icon color placed on accentOnBg
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  border: string;
  divider: string;
  tabBarBackground: string;
  isDark: boolean;
}

export const DARK_PALETTE: ColorPalette = {
  background: '#0F1113',
  gradientStart: '#0D1012',
  gradientMid: '#0F1113',
  gradientEnd: '#161419',
  secondaryBackground: '#15181C',
  card: '#1A1D21',
  cardSolid: '#1A1D21',
  elevatedCard: '#24282D',
  glassTint: 'rgba(36, 40, 45, 0.86)', // #24282D frosted sheet surface (>= 75% tint)
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  glassHandle: 'rgba(255, 255, 255, 0.30)',
  scrim: 'rgba(0, 0, 0, 0.52)',
  shadowColor: '#000000',
  textPrimary: '#F5F7FA',
  textSecondary: 'rgba(245, 247, 250, 0.72)',
  textMuted: 'rgba(245, 247, 250, 0.52)',
  accent: '#5B5BD6',
  accentSoft: 'rgba(91, 91, 214, 0.20)',
  accentOnBg: '#7E7EF0',
  accentText: '#FFFFFF',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.16)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.16)',
  danger: '#FB7185',
  dangerSoft: 'rgba(251, 113, 133, 0.16)',
  border: 'rgba(255, 255, 255, 0.11)',
  divider: 'rgba(255, 255, 255, 0.08)',
  tabBarBackground: 'rgba(20, 23, 27, 0.92)',
  isDark: true,
};

export const LIGHT_PALETTE: ColorPalette = {
  background: '#F0F5F4',
  gradientStart: '#E8F3F0', // pale mint-grey
  gradientMid: '#F3F2F5', // soft airy neutral
  gradientEnd: '#F8ECEE', // pale blush
  secondaryBackground: '#E9EEF0',
  card: 'rgba(255, 255, 255, 0.92)',
  cardSolid: '#FFFFFF',
  elevatedCard: '#F1F4F7',
  glassTint: 'rgba(255, 255, 255, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.76)',
  glassHandle: 'rgba(20, 24, 30, 0.22)',
  scrim: 'rgba(15, 23, 28, 0.28)',
  shadowColor: '#24303C',
  textPrimary: '#14191F',
  textSecondary: 'rgba(20, 25, 31, 0.64)',
  textMuted: 'rgba(20, 25, 31, 0.46)',
  accent: '#5B5BD6',
  accentSoft: 'rgba(91, 91, 214, 0.13)',
  accentOnBg: '#5B5BD6',
  accentText: '#FFFFFF',
  success: '#138A5C',
  successSoft: 'rgba(19, 138, 92, 0.13)',
  warning: '#B86A08',
  warningSoft: 'rgba(184, 106, 8, 0.13)',
  danger: '#D4334C',
  dangerSoft: 'rgba(212, 51, 76, 0.12)',
  border: 'rgba(20, 25, 31, 0.10)',
  divider: 'rgba(20, 25, 31, 0.08)',
  tabBarBackground: 'rgba(255, 255, 255, 0.90)',
  isDark: false,
};

export const DEFAULT_SAVED_COLORS: string[] = [
  '#8C8D9A',
  '#5B5BD6',
  '#29C46F',
  '#FF6C35',
  '#E54666',
  '#FFD600',
  '#12A594',
  '#7CE2FE',
  '#6E56CF',
];

export const SUBJECT_COLOR_SWATCHES = [...DEFAULT_SAVED_COLORS];

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.length >= 6
      ? clean.slice(0, 6)
      : '5B5BD6';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [91, 91, 214];
  }
  return [r, g, b];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to2 = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

function srgbChannelToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = parseRgb(hex);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const r1 = r / 255;
  const g1 = g / 255;
  const b1 = b / 255;
  const max = Math.max(r1, g1, b1);
  const min = Math.min(r1, g1, b1);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r1) h = ((g1 - b1) / d + (g1 < b1 ? 6 : 0)) / 6;
    else if (max === g1) h = ((b1 - r1) / d + 2) / 6;
    else h = ((r1 - g1) / d + 4) / 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255,
  ];
}

/**
 * Ensures an accent color hits at least `minRatio` contrast against `backgroundHex`.
 * Black or very dark accents automatically lighten cleanly on dark charcoal surfaces,
 * and very light accents darken on light backgrounds.
 */
export function ensureAccessibleAccent(
  accentHex: string,
  backgroundHex: string,
  minRatio = 3.2
): string {
  if (getContrastRatio(accentHex, backgroundHex) >= minRatio) {
    return accentHex;
  }
  const [r, g, b] = parseRgb(accentHex);
  const [h, s, initialL] = rgbToHsl(r, g, b);
  const bgLum = getRelativeLuminance(backgroundHex);
  const lighten = bgLum < 0.5;

  // For near-black neutral accents on dark mode, shift to a crisp light neutral
  const adjustedS = lighten && initialL < 0.14 ? Math.min(s, 0.12) : s;
  let l = initialL;
  for (let i = 0; i < 24; i++) {
    l = lighten ? Math.min(0.92, l + 0.04) : Math.max(0.14, l - 0.04);
    const [nr, ng, nb] = hslToRgb(h, adjustedS, l);
    const candidate = rgbToHex(nr, ng, nb);
    if (getContrastRatio(candidate, backgroundHex) >= minRatio) {
      return candidate;
    }
  }
  return lighten ? '#E6EAEF' : '#1E242B';
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getContrastTextColor(hex: string): string {
  const whiteRatio = getContrastRatio(hex, '#FFFFFF');
  const darkRatio = getContrastRatio(hex, '#11151A');
  return darkRatio >= whiteRatio ? '#11151A' : '#FFFFFF';
}
