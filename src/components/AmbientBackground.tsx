import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

export function AmbientBackground({ children }: { children?: React.ReactNode }) {
  const { colors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 400 860"
        preserveAspectRatio="xMidYMid slice"
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="bgMain" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.gradientStart} />
            <Stop offset="0.52" stopColor={colors.gradientMid} />
            <Stop offset="1" stopColor={colors.gradientEnd} />
          </LinearGradient>

          <RadialGradient id="glowTop" cx="15%" cy="10%" r="58%">
            <Stop
              offset="0%"
              stopColor={isDark ? '#1D292B' : '#D4ECE5'}
              stopOpacity={isDark ? '0.45' : '0.68'}
            />
            <Stop offset="100%" stopColor={colors.gradientStart} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowBottom" cx="88%" cy="88%" r="58%">
            <Stop
              offset="0%"
              stopColor={isDark ? '#271E26' : '#F4D8DE'}
              stopOpacity={isDark ? '0.40' : '0.66'}
            />
            <Stop offset="100%" stopColor={colors.gradientEnd} stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="400" height="860" fill="url(#bgMain)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#glowTop)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#glowBottom)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
