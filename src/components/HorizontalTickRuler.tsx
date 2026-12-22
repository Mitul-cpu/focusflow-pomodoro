import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 120;
export const STEP_MINUTES = 5;
export const TICK_SPACING = 22; // px between each 5-minute major tick

interface HorizontalTickRulerProps {
  currentMinutes: number;
  dragOffsetPx?: number;
  width?: number;
}

export function HorizontalTickRuler({
  currentMinutes,
  dragOffsetPx = 0,
  width = 232,
}: HorizontalTickRulerProps) {
  const steps: number[] = [];
  for (let m = MIN_MINUTES; m <= MAX_MINUTES; m += STEP_MINUTES) {
    steps.push(m);
  }

  const activeIndex = (currentMinutes - MIN_MINUTES) / STEP_MINUTES;
  const centerX = width / 2;
  const translateX = centerX - activeIndex * TICK_SPACING + dragOffsetPx;

  return (
    <View style={[styles.container, { width }]}>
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
                style={[
                  styles.tickSlot,
                  { left: idx * TICK_SPACING - 1 },
                ]}
              >
                <View
                  style={[
                    styles.tickLine,
                    {
                      height: isMajor ? 18 : 11,
                      backgroundColor: isSelected
                        ? '#FFFFFF'
                        : isMajor
                        ? 'rgba(255,255,255,0.55)'
                        : 'rgba(255,255,255,0.28)',
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>

        {/* Left & Right Soft Edge Fade Masks */}
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={44}
        >
          <Defs>
            <LinearGradient id="leftFade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#0E2826" stopOpacity="0.92" />
              <Stop offset="1" stopColor="#0E2826" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="rightFade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#0E2826" stopOpacity="0" />
              <Stop offset="1" stopColor="#0E2826" stopOpacity="0.92" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="44" height="44" fill="url(#leftFade)" />
          <Rect x={width - 44} y="0" width="44" height="44" fill="url(#rightFade)" />
        </Svg>
      </View>

      {/* Crisp Center Indicator Line */}
      <View style={styles.centerIndicator} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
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
    width: 2.5,
    height: 26,
    borderRadius: 2,
    backgroundColor: '#4EE1B5',
  },
});
