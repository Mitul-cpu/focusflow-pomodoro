import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { StopwatchLap } from '@/types';
import { formatStopwatchClock, formatTimerClock } from '@/utils/date';

interface GlassTimerOrbProps {
  size: number;
  mode: 'timer' | 'stopwatch';
  progress: number; // 0 to 1 for timer mode
  remainingSeconds: number;
  stopwatchElapsedMs: number;
  laps?: StopwatchLap[];
}

export function GlassTimerOrb({
  size,
  mode,
  progress,
  remainingSeconds,
  stopwatchElapsedMs,
  laps = [],
}: GlassTimerOrbProps) {
  const { colors } = useTheme();
  const strokeWidth = mode === 'stopwatch' ? 2 : 3;
  const padding = 10; // Room for orbiting dot glow
  const svgSize = size + padding * 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = svgSize / 2;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);

  // Stopwatch orbiting dot angle (clockwise, 1 revolution per 60 seconds, starting at 12 o'clock)
  const orbitFraction = (stopwatchElapsedMs % 60000) / 60000;
  const orbitAngle = orbitFraction * 2 * Math.PI - Math.PI / 2;
  const dotX = center + radius * Math.cos(orbitAngle);
  const dotY = center + radius * Math.sin(orbitAngle);

  return (
    <View style={[styles.outerWrap, { width: svgSize, height: svgSize }]}>
      <Svg width={svgSize} height={svgSize} style={styles.svgRing}>
        {/* Faint translucent hairline circle */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {mode === 'timer' && clampedProgress > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={colors.accent}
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
            {/* Lap tick/pin markers directly on the ring */}
            {laps.map((lap) => {
              const lapFrac = (lap.elapsedMs % 60000) / 60000;
              const lapAngle = lapFrac * 2 * Math.PI - Math.PI / 2;
              const innerR = radius - 6;
              const outerR = radius + 6;
              const x1 = center + innerR * Math.cos(lapAngle);
              const y1 = center + innerR * Math.sin(lapAngle);
              const x2 = center + outerR * Math.cos(lapAngle);
              const y2 = center + outerR * Math.sin(lapAngle);
              return (
                <Line
                  key={lap.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="rgba(245, 250, 250, 0.55)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Softly glowing orbiting dot */}
            <Circle
              cx={dotX}
              cy={dotY}
              r={9}
              fill={colors.accent}
              opacity={0.22}
            />
            <Circle cx={dotX} cy={dotY} r={4.5} fill={colors.accent} />
          </>
        ) : null}
      </Svg>

      {/* Dead-Centered Crisp Tabular Numerals */}
      <Text
        style={[
          styles.clockText,
          {
            color: colors.textPrimary,
            fontSize:
              mode === 'stopwatch'
                ? size < 245
                  ? 42
                  : 48
                : size < 245
                ? 50
                : 56,
          },
        ]}
      >
        {mode === 'stopwatch'
          ? formatStopwatchClock(stopwatchElapsedMs)
          : formatTimerClock(remainingSeconds)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgRing: {
    position: 'absolute',
  },
  clockText: {
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
});
