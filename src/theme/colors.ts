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
  background: '#0B1F1E',
  secondaryBackground: '#102B29',
  card: 'rgba(255, 255, 255, 0.07)',
  elevatedCard: '#122E2C',
  textPrimary: '#F5FAFA',
  textSecondary: 'rgba(245, 250, 250, 0.68)',
  textMuted: 'rgba(245, 250, 250, 0.42)',
  accent: '#2F9E7D',
  accentSoft: 'rgba(47, 158, 125, 0.18)',
  success: '#4EE1B5',
  successSoft: 'rgba(78, 225, 181, 0.16)',
  warning: '#FFCC70',
  warningSoft: 'rgba(255, 204, 112, 0.16)',
  danger: '#FF7B7B',
  dangerSoft: 'rgba(255, 123, 123, 0.16)',
  border: 'rgba(255, 255, 255, 0.15)',
  glassBackground: 'rgba(255, 255, 255, 0.08)',
  tabBarBackground: 'rgba(11, 31, 30, 0.94)',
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
  accent: '#5B67E8',
  accentSoft: 'rgba(91, 103, 232, 0.12)',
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

export const ACCENT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Indigo', value: '#8995FF' },
  { label: 'Sage', value: '#7FE0B0' },
  { label: 'Sky', value: '#67B8E3' },
  { label: 'Violet', value: '#B594F9' },
  { label: 'Amber', value: '#E5A96C' },
  { label: 'Rose', value: '#E0829D' },
];

export const SUBJECT_COLOR_SWATCHES = [
  '#8995FF',
  '#7FE0B0',
  '#67B8E3',
  '#E5A96C',
  '#B594F9',
  '#E0829D',
  '#9299A5',
  '#5EC2B7',
];

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(137, 149, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
