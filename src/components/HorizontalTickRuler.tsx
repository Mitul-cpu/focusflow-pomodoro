import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

export const DURATION_STEPS = [
  0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95,
  100, 105, 110, 115, 120,
];
export const TICK_SPACING = 22;
export const INDICATOR_RED = '#FF453A';
export const TRACK_WIDTH = (DURATION_STEPS.length - 1) * TICK_SPACING + 4;

interface HorizontalTickRulerProps {
  translateX: Animated.Value | number;
  activeIndex: number;
  width?: number;
}

export function HorizontalTickRuler({
  translateX,
  activeIndex,
  width = 276,
}: HorizontalTickRulerProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { width }]}>
      <View style={styles.ticksViewport}>
        <Animated.View
          style={[
            styles.ticksTrack,
            {
              width: TRACK_WIDTH,
              transform: [{ translateX }],
            },
          ]}
        >
          {DURATION_STEPS.map((m, idx) => {
            const isZero = m === 0;
            const isHalfHour = m > 0 && m % 30 === 0;
            const isQuarter = m > 0 && m % 15 === 0;
            const isActive = idx === activeIndex;
            const tickHeight = isActive
              ? 22
              : isZero
              ? 20
              : isHalfHour
              ? 18
              : isQuarter
              ? 14
              : 9;
            return (
              <View
                key={m}
                style={[styles.tickSlot, { left: idx * TICK_SPACING }]}
              >
                <View
                  style={[
                    styles.tickLine,
                    {
                      height: tickHeight,
                      opacity: isActive ? 0.95 : isHalfHour || isZero ? 0.78 : isQuarter ? 0.56 : 0.34,
                      backgroundColor:
                        isZero || isHalfHour || isActive
                          ? colors.textPrimary
                          : isQuarter
                          ? colors.textSecondary
                          : colors.textMuted,
                    },
                  ]}
                />
              </View>
            );
          })}
        </Animated.View>

        {/* Ambient edge fade mask (no fixed border) */}
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={48}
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
          <Rect x="0" y="0" width="60" height="48" fill="url(#leftAmbientFade)" />
          <Rect x={width - 60} y="0" width="60" height="48" fill="url(#rightAmbientFade)" />
        </Svg>
      </View>

      {/* Single red vertical scale center marker */}
      <View
        style={[styles.centerIndicator, { backgroundColor: INDICATOR_RED }]}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 48,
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
    left: 0,
    height: '100%',
  },
  tickSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tickLine: {
    width: 1.5,
    borderRadius: 1,
  },
  centerIndicator: {
    position: 'absolute',
    width: 2.5,
    height: 28,
    borderRadius: 1.25,
  },
});
