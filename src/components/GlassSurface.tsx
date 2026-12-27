import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@/theme/ThemeContext';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  intensity?: number;
  solidFallback?: boolean;
}

/**
 * Reusable frosted glass surface:
 * - Translucent tint >= 75% opaque (0.82) for guaranteed contrast over gradients
 * - Thin light border & soft diffused shadow
 * - Safe solid fallback when blur is unsupported or disabled
 */
export function GlassSurface({
  children,
  style,
  contentStyle,
  intensity = 34,
  solidFallback = false,
}: GlassSurfaceProps) {
  const { colors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  // Use native BlurView on iOS/Web/modern Android; fallback seamlessly to opaque surface if requested
  const useBlur = !solidFallback && Platform.OS !== 'android';

  return (
    <View
      style={[
        styles.outer,
        {
          borderColor: colors.glassBorder,
          shadowColor: colors.shadowColor,
          backgroundColor: useBlur ? colors.glassTint : colors.cardSolid,
        },
        style,
      ]}
    >
      {useBlur ? (
        <BlurView
          intensity={intensity}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          styles.innerTint,
          { backgroundColor: useBlur ? colors.glassTint : colors.cardSolid },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.14,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  innerTint: {
    width: '100%',
  },
});
