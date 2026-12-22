import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import {
  HorizontalTickRuler,
  MAX_MINUTES,
  MIN_MINUTES,
  STEP_MINUTES,
  TICK_SPACING,
} from '@/components/HorizontalTickRuler';
import { useTheme } from '@/theme/ThemeContext';
import { formatTimerClock } from '@/utils/date';

interface GlassTimerOrbProps {
  size: number;
  progress: number; // 0 to 1
  remainingSeconds: number;
  canAdjust: boolean;
  isIdle: boolean;
  isAdjusting: boolean;
  hintText?: string;
  onAdjustingChange: (adjusting: boolean) => void;
  onCommitMinutes: (minutes: number) => void;
}

export function GlassTimerOrb({
  size,
  progress,
  remainingSeconds,
  canAdjust,
  isIdle,
  isAdjusting,
  hintText = 'Hold and drag to set time',
  onAdjustingChange,
  onCommitMinutes,
}: GlassTimerOrbProps) {
  const { colors } = useTheme();
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);
  const center = size / 2;

  const baseMinutes = Math.max(
    MIN_MINUTES,
    Math.min(
      MAX_MINUTES,
      Math.round(remainingSeconds / 60 / STEP_MINUTES) * STEP_MINUTES || 25
    )
  );

  const [previewMinutes, setPreviewMinutes] = useState(baseMinutes);
  const [subOffsetPx, setSubOffsetPx] = useState(0);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rulerOpacity = useRef(new Animated.Value(0)).current;

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adjustingRef = useRef(false);
  const startMinutesRef = useRef(baseMinutes);
  const lastSnappedRef = useRef(baseMinutes);
  const canAdjustRef = useRef(canAdjust);
  canAdjustRef.current = canAdjust;

  useEffect(() => {
    if (!adjustingRef.current) {
      setPreviewMinutes(baseMinutes);
    }
  }, [baseMinutes]);

  const enterAdjustMode = () => {
    if (!canAdjustRef.current || adjustingRef.current) return;
    adjustingRef.current = true;
    startMinutesRef.current = baseMinutes;
    lastSnappedRef.current = baseMinutes;
    setPreviewMinutes(baseMinutes);
    setSubOffsetPx(0);
    onAdjustingChange(true);

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 0.97,
        useNativeDriver: true,
        tension: 180,
        friction: 16,
      }),
      Animated.timing(rulerOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const exitAdjustMode = (commit: boolean) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!adjustingRef.current) return;
    adjustingRef.current = false;
    onAdjustingChange(false);

    if (commit) {
      onCommitMinutes(lastSnappedRef.current);
    }

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 180,
        friction: 16,
      }),
      Animated.timing(rulerOpacity, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => canAdjustRef.current,
      onMoveShouldSetPanResponder: (_, gesture) =>
        canAdjustRef.current && Math.abs(gesture.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (!canAdjustRef.current) return;
        holdTimerRef.current = setTimeout(() => {
          enterAdjustMode();
        }, 180);
      },
      onPanResponderMove: (_, gesture) => {
        if (!canAdjustRef.current) return;
        if (!adjustingRef.current && Math.abs(gesture.dx) > 8) {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          enterAdjustMode();
        }
        if (!adjustingRef.current) return;

        const stepDeltaFloat = -gesture.dx / TICK_SPACING;
        const rawMinutes = startMinutesRef.current + stepDeltaFloat * STEP_MINUTES;
        const clamped = Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, rawMinutes));
        const snapped = Math.round(clamped / STEP_MINUTES) * STEP_MINUTES;

        if (snapped !== lastSnappedRef.current) {
          lastSnappedRef.current = snapped;
          setPreviewMinutes(snapped);
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
        }
        const remainderSteps = (clamped - snapped) / STEP_MINUTES;
        setSubOffsetPx(-remainderSteps * (TICK_SPACING * 0.45));
      },
      onPanResponderRelease: () => {
        exitAdjustMode(true);
      },
      onPanResponderTerminate: () => {
        exitAdjustMode(true);
      },
    })
  ).current;

  const displayedSeconds = isAdjusting ? previewMinutes * 60 : remainingSeconds;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.outerWrap,
        {
          width: size,
          height: size,
          transform: [{ scale: scaleAnim }],
        },
        Platform.OS === 'web'
          ? ({ touchAction: 'none', userSelect: 'none' } as never)
          : null,
      ]}
    >
      {/* Single Thin Progress Ring (no inner bordered circle) */}
      <Svg width={size} height={size} style={styles.svgRing}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clampedProgress > 0 ? (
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
      </Svg>

      {/* Dead-Centered Digits */}
      <Text
        style={[
          styles.clockText,
          {
            color: colors.textPrimary,
            fontSize: size < 245 ? 50 : 56,
          },
        ]}
      >
        {formatTimerClock(displayedSeconds)}
      </Text>

      {/* Idle Hint (zero layout impact) */}
      {isIdle && !isAdjusting ? (
        <Text
          pointerEvents="none"
          style={[styles.idleHint, { color: colors.textSecondary }]}
        >
          {hintText}
        </Text>
      ) : null}

      {/* Hidden Ruler (zero layout space) */}
      {isAdjusting ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.rulerWrapper, { opacity: rulerOpacity }]}
        >
          <HorizontalTickRuler
            currentMinutes={previewMinutes}
            dragOffsetPx={subOffsetPx}
            width={Math.min(204, size - 56)}
          />
        </Animated.View>
      ) : null}
    </Animated.View>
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
  idleHint: {
    position: 'absolute',
    top: '65%',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  rulerWrapper: {
    position: 'absolute',
    top: '65%',
  },
});
