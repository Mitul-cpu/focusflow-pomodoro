import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { StopwatchLap } from '@/types';
import { formatCountdownParts, formatStopwatchClock } from '@/utils/date';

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
  const padding = 12; // Room for orbiting dot glow
  const svgSize = size + padding * 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = svgSize / 2;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);

  // Contrast-checked accent (>= 3:1 against background) so ticks & dot are always sharp
  const accessibleAccent = colors.accentOnBg;

  // Stopwatch orbiting dot angle (clockwise, 1 revolution per 60 seconds, starting at 12 o'clock)
  const orbitFraction = (stopwatchElapsedMs % 60000) / 60000;
  const orbitAngle = orbitFraction * 2 * Math.PI - Math.PI / 2;
  const dotX = center + radius * Math.cos(orbitAngle);
  const dotY = center + radius * Math.sin(orbitAngle);

  // Lap tick geometry strictly INSIDE the ring border (2.5dp wide, 10dp long, rounded ends)
  const tickOuterR = radius - strokeWidth / 2 - 4;
  const tickInnerR = tickOuterR - 10;

  const countdown = formatCountdownParts(remainingSeconds);
  const mainFontSize =
    mode === 'stopwatch'
      ? size < 210
        ? 34
        : size < 245
        ? 40
        : 46
      : size < 210
      ? 40
      : size < 245
      ? 48
      : 56;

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
        {/* Soft translucent dial backing matching the airy glass language */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill={isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.52)'}
          stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(20,25,31,0.10)'}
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
            {/* Lap ticks strictly INSIDE the ring border: accent color, 2.5dp wide, 10dp long, rounded ends */}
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

            {/* Orbiting indicator dot */}
            <Circle cx={dotX} cy={dotY} r={10} fill={accessibleAccent} opacity={0.22} />
            <Circle cx={dotX} cy={dotY} r={4.5} fill={accessibleAccent} />
          </>
        ) : null}
      </Svg>

      {/* Dead-Centered Crisp Tabular Numerals */}
      <Text
        style={[
          styles.clockText,
          {
            color: colors.textPrimary,
            fontSize: mainFontSize,
          },
        ]}
      >
        {mode === 'stopwatch'
          ? formatStopwatchClock(stopwatchElapsedMs)
          : countdown.hhmm}
      </Text>

      {/* Small muted seconds below HH:MM while running and paused (absolute so main digits never shift) */}
      {mode === 'timer' && showSeconds ? (
        <Text
          style={[
            styles.secondsText,
            {
              color: colors.textSecondary,
              top: center + mainFontSize * 0.56,
            },
          ]}
        >
          {countdown.seconds}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.10,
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
  secondsText: {
    position: 'absolute',
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.6,
  },
});
