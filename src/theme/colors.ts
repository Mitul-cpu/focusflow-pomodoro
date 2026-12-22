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
  background: '#0B0D10',
  secondaryBackground: '#101318',
  card: '#15181D',
  elevatedCard: '#1C2027',
  textPrimary: '#F5F5F5',
  textSecondary: '#9299A5',
  textMuted: '#626A76',
  accent: '#8995FF',
  accentSoft: 'rgba(137, 149, 255, 0.14)',
  success: '#7FE0B0',
  successSoft: 'rgba(127, 224, 176, 0.14)',
  warning: '#FFCC70',
  warningSoft: 'rgba(255, 204, 112, 0.14)',
  danger: '#FF7272',
  dangerSoft: 'rgba(255, 114, 114, 0.14)',
  border: '#272C34',
  glassBackground: 'rgba(21, 24, 29, 0.78)',
  tabBarBackground: 'rgba(16, 19, 24, 0.94)',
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
