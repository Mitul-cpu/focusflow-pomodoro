import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

export const DURATION_STEPS = [
  0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95,
  100, 105, 110, 115, 120,
];
export const TICK_SPACING = 22;

interface HorizontalTickRulerProps {
  currentMinutes: number;
  dragOffsetPx?: number;
  width?: number;
}

export function HorizontalTickRuler({
  currentMinutes,
  dragOffsetPx = 0,
  width = 240,
}: HorizontalTickRulerProps) {
  const { colors } = useTheme();
  const activeIndex = Math.max(0, DURATION_STEPS.indexOf(currentMinutes));
  const centerX = width / 2;
  const translateX = centerX - activeIndex * TICK_SPACING + dragOffsetPx;

  return (
    <View style={[styles.container, { width }]}>
      <View style={styles.ticksViewport}>
        <View style={[styles.ticksTrack, { transform: [{ translateX }] }]}>
          {DURATION_STEPS.map((m, idx) => {
            const isZero = m === 0;
            const isMajor = m % 15 === 0;
            const isSelected = m === currentMinutes;
            return (
              <View
                key={m}
                style={[styles.tickSlot, { left: idx * TICK_SPACING - 1 }]}
              >
                <View
                  style={[
                    styles.tickLine,
                    {
                      height: isZero ? 20 : isMajor ? 16 : 10,
                      backgroundColor: isSelected
                        ? colors.accent
                        : isZero
                        ? colors.textPrimary
                        : isMajor
                        ? colors.textSecondary
                        : colors.textMuted,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>

        {/* Ambient edge fade mask (no fixed border) */}
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={44}
        >
          <Defs>
            <LinearGradient id="leftAmbientFade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.background} stopOpacity="1" />
              <Stop offset="1" stopColor={colors.background} stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="rightAmbientFade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.background} stopOpacity="0" />
              <Stop offset="1" stopColor={colors.background} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="56" height="44" fill="url(#leftAmbientFade)" />
          <Rect x={width - 56} y="0" width="56" height="44" fill="url(#rightAmbientFade)" />
        </Svg>
      </View>

      <View
        style={[styles.centerIndicator, { backgroundColor: colors.accent }]}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ticksViewport: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ticksTrack: {
    position: 'absolute',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickSlot: {
    position: 'absolute',
    width: 2,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tickLine: {
    width: 1.5,
    borderRadius: 1,
  },
  centerIndicator: {
    position: 'absolute',
    width: 2,
    height: 26,
    borderRadius: 1,
  },
});
