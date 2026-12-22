import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { ColorPalette, DARK_PALETTE, hexToRgba, LIGHT_PALETTE } from '@/theme/colors';
import { ThemeMode } from '@/types';

interface ThemeContextValue {
  colors: ColorPalette;
  resolvedTheme: 'dark' | 'light';
  themeMode: ThemeMode;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: DARK_PALETTE,
  resolvedTheme: 'dark',
  themeMode: 'dark',
});

export function ThemeProvider({
  themeMode,
  accentColor,
  children,
}: {
  themeMode: ThemeMode;
  accentColor: string;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const resolvedTheme: 'dark' | 'light' =
    themeMode === 'system'
      ? systemScheme === 'light'
        ? 'light'
        : 'dark'
      : themeMode;

  const colors = useMemo<ColorPalette>(() => {
    const base = resolvedTheme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    const effectiveAccent = accentColor || base.accent;
    return {
      ...base,
      accent: effectiveAccent,
      accentSoft: hexToRgba(effectiveAccent, resolvedTheme === 'dark' ? 0.14 : 0.12),
    };
  }, [resolvedTheme, accentColor]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const value = useMemo(
    () => ({ colors, resolvedTheme, themeMode }),
    [colors, resolvedTheme, themeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
