import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

export function AmbientBackground({ children }: { children?: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <View style={styles.container}>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 400 860"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={isDark ? '#0B1F1E' : '#EDF4F3'} />
            <Stop offset="0.55" stopColor={isDark ? '#0F2C2A' : '#E3EFEF'} />
            <Stop offset="1" stopColor={isDark ? '#133A36' : '#DCECEB'} />
          </LinearGradient>

          <RadialGradient id="orbEmerald" cx="50%" cy="50%" r="50%">
            <Stop
              offset="0%"
              stopColor="#2F9E7D"
              stopOpacity={isDark ? '0.42' : '0.24'}
            />
            <Stop
              offset="45%"
              stopColor="#2F9E7D"
              stopOpacity={isDark ? '0.16' : '0.09'}
            />
            <Stop offset="100%" stopColor="#2F9E7D" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="orbCyan" cx="50%" cy="50%" r="50%">
            <Stop
              offset="0%"
              stopColor="#4CB0C4"
              stopOpacity={isDark ? '0.34' : '0.20'}
            />
            <Stop
              offset="50%"
              stopColor="#4CB0C4"
              stopOpacity={isDark ? '0.12' : '0.07'}
            />
            <Stop offset="100%" stopColor="#4CB0C4" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="orbSlateTeal" cx="50%" cy="50%" r="50%">
            <Stop
              offset="0%"
              stopColor="#1F6D66"
              stopOpacity={isDark ? '0.50' : '0.18'}
            />
            <Stop
              offset="55%"
              stopColor="#164E4A"
              stopOpacity={isDark ? '0.18' : '0.06'}
            />
            <Stop offset="100%" stopColor="#164E4A" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="400" height="860" fill="url(#bgGrad)" />
        {/* Top-left soft cyan orb */}
        <Circle cx="75" cy="180" r="240" fill="url(#orbCyan)" />
        {/* Center-right muted emerald orb */}
        <Circle cx="330" cy="430" r="260" fill="url(#orbEmerald)" />
        {/* Bottom-left deep slate teal orb */}
        <Circle cx="120" cy="720" r="250" fill="url(#orbSlateTeal)" />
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
