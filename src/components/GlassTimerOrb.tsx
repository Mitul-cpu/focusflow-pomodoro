import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  HorizontalTickRuler,
  MAX_MINUTES,
  MIN_MINUTES,
  STEP_MINUTES,
  TICK_SPACING,
} from '@/components/HorizontalTickRuler';
import { formatTimerClock } from '@/utils/date';

interface GlassTimerOrbProps {
  size: number;
  progress: number; // 0 to 1
  remainingSeconds: number;
  canAdjust: boolean;
  isAdjusting: boolean;
  onAdjustingChange: (adjusting: boolean) => void;
  onCommitMinutes: (minutes: number) => void;
  ringColor?: string;
}

export function GlassTimerOrb({
  size,
  progress,
  remainingSeconds,
  canAdjust,
  isAdjusting,
  onAdjustingChange,
  onCommitMinutes,
  ringColor = '#4EE1B5',
}: GlassTimerOrbProps) {
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);
  const center = size / 2;

  const baseMinutes = Math.max(
    MIN_MINUTES,
    Math.min(MAX_MINUTES, Math.round(remainingSeconds / 60 / STEP_MINUTES) * STEP_MINUTES || 25)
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
        toValue: 0.96,
        useNativeDriver: true,
        tension: 180,
        friction: 16,
      }),
      Animated.timing(rulerOpacity, {
        toValue: 1,
        duration: 180,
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
        duration: 160,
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

        // Dragging right decreases or increases? Natural iOS ruler: dragging left increases time, dragging right decreases time
        const stepDeltaFloat = -gesture.dx / TICK_SPACING;
        const rawMinutes = startMinutesRef.current + stepDeltaFloat * STEP_MINUTES;
        const clamped = Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, rawMinutes));
        const snapped =
          Math.round(clamped / STEP_MINUTES) * STEP_MINUTES;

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
  const innerSize = size - 16;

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
        Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as never) : null,
      ]}
    >
      {/* Outer Radial Progress Track */}
      <Svg width={size} height={size} style={styles.svgRing}>
        <Defs>
          <LinearGradient id="orbHighlight" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="rgba(255,255,255,0.28)" />
            <Stop offset="0.5" stopColor="rgba(255,255,255,0.08)" />
            <Stop offset="1" stopColor="rgba(255,255,255,0.16)" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke="rgba(255, 255, 255, 0.09)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clampedProgress > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={ringColor}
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

      {/* Inner Frosted Glass Orb */}
      <View
        style={[
          styles.glassOrb,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        {Platform.OS !== 'web' ? (
          <BlurView
            intensity={28}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={styles.glassOverlay} />

        {/* Specular Top-Left Highlight Border */}
        <View
          pointerEvents="none"
          style={[
            styles.specularRing,
            { borderRadius: innerSize / 2 },
          ]}
        />

        {/* Timer Display */}
        <View style={styles.centerContent}>
          <Text
            style={[
              styles.clockText,
              { fontSize: size < 245 ? 50 : 58 },
            ]}
          >
            {formatTimerClock(displayedSeconds)}
          </Text>

          {isAdjusting ? (
            <Animated.View
              style={[
                styles.rulerWrapper,
                { opacity: rulerOpacity },
              ]}
            >
              <HorizontalTickRuler
                currentMinutes={previewMinutes}
                dragOffsetPx={subOffsetPx}
                width={Math.min(220, innerSize - 28)}
              />
            </Animated.View>
          ) : null}
        </View>
      </View>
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
  glassOrb: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  glassOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  specularRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderTopColor: 'rgba(255, 255, 255, 0.30)',
    borderLeftColor: 'rgba(255, 255, 255, 0.24)',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
  rulerWrapper: {
    marginTop: 14,
  },
});
