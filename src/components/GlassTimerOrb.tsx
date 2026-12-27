import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { StopwatchLap } from '@/types';
import { formatCountdownParts, formatStopwatchParts } from '@/utils/date';

interface GlassTimerOrbProps {
  size: number;
  mode: 'timer' | 'stopwatch';
  progress: number; // 0 to 1 for timer mode
  remainingSeconds: number;
  stopwatchElapsedMs: number;
  showSeconds?: boolean;
  laps?: StopwatchLap[];
}

export function GlassTimerOrb({
  size,
  mode,
  progress,
  remainingSeconds,
  stopwatchElapsedMs,
  showSeconds = false,
  laps = [],
}: GlassTimerOrbProps) {
  const { colors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const strokeWidth = mode === 'stopwatch' ? 3 : 4;
  const padding = 12;
  const svgSize = size + padding * 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = svgSize / 2;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);
  const accessibleAccent = colors.accentOnBg;

  // Stopwatch orbiting dot angle (1 rev per 60s)
  const orbitFraction = (stopwatchElapsedMs % 60000) / 60000;
  const orbitAngle = orbitFraction * 2 * Math.PI - Math.PI / 2;
  const dotX = center + radius * Math.cos(orbitAngle);
  const dotY = center + radius * Math.sin(orbitAngle);

  // Lap ticks strictly INSIDE the ring border: 2.5dp wide, 10dp long, rounded ends
  const tickOuterR = radius - strokeWidth / 2 - 4;
  const tickInnerR = tickOuterR - 10;

  const countdown = formatCountdownParts(remainingSeconds);
  const swParts = formatStopwatchParts(stopwatchElapsedMs);

  const mainFontSize = size < 210 ? 40 : size < 245 ? 48 : 56;
  const mainText = mode === 'stopwatch' ? swParts.hhmm : countdown.hhmm;
  const subText = mode === 'stopwatch' ? swParts.sscc : showSeconds ? countdown.seconds : null;

  return (
    <View
      style={[
        styles.outerWrap,
        {
          width: svgSize,
          height: svgSize,
          shadowColor: colors.shadowColor,
        },
      ]}
    >
      <Svg width={svgSize} height={svgSize} style={styles.svgRing}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill={isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.52)'}
          stroke={isDark ? 'rgba(255,255,255,0.13)' : 'rgba(20,25,31,0.10)'}
          strokeWidth={strokeWidth}
        />

        {mode === 'timer' && clampedProgress > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={accessibleAccent}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            rotation="-90"
            origin={`${center}, ${center}`}
          />
        ) : null}

        {mode === 'stopwatch' ? (
          <>
            {laps.map((lap) => {
              const lapFrac = (lap.elapsedMs % 60000) / 60000;
              const lapAngle = lapFrac * 2 * Math.PI - Math.PI / 2;
              const x1 = center + tickInnerR * Math.cos(lapAngle);
              const y1 = center + tickInnerR * Math.sin(lapAngle);
              const x2 = center + tickOuterR * Math.cos(lapAngle);
              const y2 = center + tickOuterR * Math.sin(lapAngle);
              return (
                <Line
                  key={lap.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={accessibleAccent}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              );
            })}

            <Circle cx={dotX} cy={dotY} r={10} fill={accessibleAccent} opacity={0.22} />
            <Circle cx={dotX} cy={dotY} r={4.5} fill={accessibleAccent} />
          </>
        ) : null}
      </Svg>

      {/* Main HH:MM digits dead-center (never shifts) */}
      <Text
        style={[
          styles.clockText,
          {
            color: colors.textPrimary,
            fontSize: mainFontSize,
          },
        ]}
      >
        {mainText}
      </Text>

      {/* Secondary SS (countdown) or SS.cc (stopwatch) overlaid below */}
      {subText !== null ? (
        <Text
          style={[
            styles.subClockText,
            {
              color: colors.textSecondary,
              top: center + mainFontSize * 0.56,
            },
          ]}
        >
          {subText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  svgRing: {
    position: 'absolute',
  },
  clockText: {
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
  subClockText: {
    position: 'absolute',
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.6,
  },
});
