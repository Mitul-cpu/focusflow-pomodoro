import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 120;
export const STEP_MINUTES = 5;
export const TICK_SPACING = 20;

interface HorizontalTickRulerProps {
  currentMinutes: number;
  dragOffsetPx?: number;
  width?: number;
}

export function HorizontalTickRuler({
  currentMinutes,
  dragOffsetPx = 0,
  width = 204,
}: HorizontalTickRulerProps) {
  const { colors } = useTheme();
  const steps: number[] = [];
  for (let m = MIN_MINUTES; m <= MAX_MINUTES; m += STEP_MINUTES) {
    steps.push(m);
  }

  const activeIndex = (currentMinutes - MIN_MINUTES) / STEP_MINUTES;
  const centerX = width / 2;
  const translateX = centerX - activeIndex * TICK_SPACING + dragOffsetPx;

  return (
    <View
      style={[
        styles.container,
        { width, backgroundColor: colors.elevatedCard },
      ]}
    >
      <View style={styles.ticksViewport}>
        <View
          style={[
            styles.ticksTrack,
            { transform: [{ translateX }] },
          ]}
        >
          {steps.map((m, idx) => {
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
                      height: isMajor ? 16 : 10,
                      backgroundColor: isSelected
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
    height: 40,
    borderRadius: 20,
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
    height: 24,
    borderRadius: 1,
  },
});
