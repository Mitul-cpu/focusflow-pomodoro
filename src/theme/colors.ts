export interface ColorPalette {
  background: string;
  secondaryBackground: string;
  card: string;
  elevatedCard: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  border: string;
  glassBackground: string;
  tabBarBackground: string;
  isDark: boolean;
}

export const DARK_PALETTE: ColorPalette = {
  background: '#000000',
  secondaryBackground: '#0E0E10',
  card: '#111113',
  elevatedCard: '#1C1C20',
  textPrimary: '#F5F5F7',
  textSecondary: 'rgba(245, 245, 247, 0.62)',
  textMuted: 'rgba(245, 245, 247, 0.40)',
  accent: '#5B5BD6',
  accentSoft: 'rgba(91, 91, 214, 0.18)',
  success: '#29C46F',
  successSoft: 'rgba(41, 196, 111, 0.16)',
  warning: '#FFD600',
  warningSoft: 'rgba(255, 214, 0, 0.16)',
  danger: '#FF6B6B',
  dangerSoft: 'rgba(255, 107, 107, 0.16)',
  border: 'rgba(255, 255, 255, 0.12)',
  glassBackground: '#111113',
  tabBarBackground: '#000000',
  isDark: true,
};

export const LIGHT_PALETTE: ColorPalette = {
  background: '#F6F7F9',
  secondaryBackground: '#ECEEF2',
  card: '#FFFFFF',
  elevatedCard: '#F1F3F7',
  textPrimary: '#111418',
  textSecondary: '#555E6B',
  textMuted: '#8B95A5',
  accent: '#5B5BD6',
  accentSoft: 'rgba(91, 91, 214, 0.12)',
  success: '#159A62',
  successSoft: 'rgba(21, 154, 98, 0.12)',
  warning: '#C97A0C',
  warningSoft: 'rgba(201, 122, 12, 0.12)',
  danger: '#D63B3B',
  dangerSoft: 'rgba(214, 59, 59, 0.12)',
  border: '#E2E6EE',
  glassBackground: 'rgba(255, 255, 255, 0.84)',
  tabBarBackground: 'rgba(255, 255, 255, 0.94)',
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

export const ACCENT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Indigo', value: '#5B5BD6' },
  { label: 'Green', value: '#29C46F' },
  { label: 'Teal', value: '#12A594' },
  { label: 'Orange', value: '#FF6C35' },
  { label: 'Rose', value: '#E54666' },
  { label: 'Violet', value: '#6E56CF' },
];

export const SUBJECT_COLOR_SWATCHES = [...DEFAULT_SAVED_COLORS];

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 8 ? clean.slice(0, 6) : clean;
  if (full.length !== 6) return `rgba(91, 91, 214, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 8 ? clean.slice(0, 6) : clean;
  if (full.length !== 6) return '#FFFFFF';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#FFFFFF';
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#000000' : '#FFFFFF';
}
