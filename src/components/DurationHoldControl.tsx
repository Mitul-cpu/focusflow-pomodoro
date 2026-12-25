import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  DURATION_STEPS,
  HorizontalTickRuler,
  INDICATOR_RED,
  TICK_SPACING,
} from '@/components/HorizontalTickRuler';
import { useTheme } from '@/theme/ThemeContext';

interface DurationHoldControlProps {
  selectedMinutes: number; // 0 = Stopwatch, 5..120 = Timer
  enabled: boolean;
  onAdjustingChange: (adjusting: boolean) => void;
  onPreviewMinutes: (minutes: number) => void;
  onCommitMinutes: (minutes: number) => void;
}

const REST_TICKS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

export function DurationHoldControl({
  selectedMinutes,
  enabled,
  onAdjustingChange,
  onPreviewMinutes,
  onCommitMinutes,
}: DurationHoldControlProps) {
  const { colors } = useTheme();

  const [isAdjusting, setIsAdjusting] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState(selectedMinutes);
  const [subOffsetPx, setSubOffsetPx] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adjustingRef = useRef(false);
  const startIndexRef = useRef(0);
  const lastIndexRef = useRef(0);

  // Keep fresh refs so PanResponder never reads stale props/closures
  const currentIdx = Math.max(0, DURATION_STEPS.indexOf(selectedMinutes));
  const currentIdxRef = useRef(currentIdx);
  currentIdxRef.current = currentIdx;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const onAdjustingChangeRef = useRef(onAdjustingChange);
  onAdjustingChangeRef.current = onAdjustingChange;

  const onPreviewRef = useRef(onPreviewMinutes);
  onPreviewRef.current = onPreviewMinutes;

  const onCommitRef = useRef(onCommitMinutes);
  onCommitRef.current = onCommitMinutes;

  useEffect(() => {
    if (!adjustingRef.current) {
      setPreviewMinutes(selectedMinutes);
      lastIndexRef.current = currentIdx;
    }
  }, [selectedMinutes, currentIdx]);

  const enterAdjust = () => {
    if (!enabledRef.current || adjustingRef.current) return;
    adjustingRef.current = true;
    const idx = currentIdxRef.current;
    startIndexRef.current = idx;
    lastIndexRef.current = idx;
    const initialMin = DURATION_STEPS[idx];
    setPreviewMinutes(initialMin);
    setSubOffsetPx(0);
    setIsAdjusting(true);
    onAdjustingChangeRef.current(true);
    onPreviewRef.current(initialMin);

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  const exitAdjust = (commit: boolean) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!adjustingRef.current) return;
    adjustingRef.current = false;
    const committedMin = DURATION_STEPS[lastIndexRef.current];
    setIsAdjusting(false);
    setPreviewMinutes(committedMin);
    onAdjustingChangeRef.current(false);

    if (commit) {
      onCommitRef.current(committedMin);
    }

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => enabledRef.current,
      onMoveShouldSetPanResponder: (_, g) =>
        enabledRef.current && Math.abs(g.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (!enabledRef.current) return;
        holdTimerRef.current = setTimeout(() => {
          enterAdjust();
        }, 280);
      },
      onPanResponderMove: (_, gesture) => {
        if (!enabledRef.current) return;
        if (!adjustingRef.current && Math.abs(gesture.dx) > 6) {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          enterAdjust();
        }
        if (!adjustingRef.current) return;
        const deltaFloat = -gesture.dx / TICK_SPACING;
        const rawIdx = startIndexRef.current + deltaFloat;
        const clampedIdx = Math.max(
          0,
          Math.min(DURATION_STEPS.length - 1, rawIdx)
        );
        const snappedIdx = Math.round(clampedIdx);

        if (snappedIdx !== lastIndexRef.current) {
          lastIndexRef.current = snappedIdx;
          const nextMin = DURATION_STEPS[snappedIdx];
          setPreviewMinutes(nextMin);
          onPreviewRef.current(nextMin);
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
        }
        const rem = clampedIdx - snappedIdx;
        setSubOffsetPx(-rem * (TICK_SPACING * 0.45));
      },
      onPanResponderRelease: () => {
        exitAdjust(true);
      },
      onPanResponderTerminate: () => {
        exitAdjust(true);
      },
    })
  ).current;

  const displayMinutes = isAdjusting ? previewMinutes : selectedMinutes;

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityLabel="Adjust duration"
      accessibilityHint="Drag horizontally to switch between stopwatch and timer durations"
      style={[
        styles.wrapper,
        Platform.OS === 'web'
          ? ({ touchAction: 'none', userSelect: 'none' } as never)
          : null,
      ]}
    >
      {isAdjusting ? (
        <Animated.View style={[styles.scrollerBox, { opacity: fadeAnim }]}>
          <HorizontalTickRuler
            currentMinutes={displayMinutes}
            dragOffsetPx={subOffsetPx}
            width={248}
          />
        </Animated.View>
      ) : (
        <View style={styles.restScale}>
          {REST_TICKS.map((offset) => {
            const isCenter = offset === 0;
            const distance = Math.abs(offset);
            const opacity = isCenter ? 1 : Math.max(0.12, 0.52 - distance * 0.1);
            return (
              <View
                key={offset}
                style={[
                  isCenter ? styles.restCenterTick : styles.restSideTick,
                  {
                    height: isCenter ? 24 : distance % 2 === 0 ? 12 : 8,
                    backgroundColor: isCenter ? INDICATOR_RED : colors.textSecondary,
                    opacity,
                  },
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    minHeight: 48,
    minWidth: 220,
  },
  restScale: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 11,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  restCenterTick: {
    width: 2.5,
    borderRadius: 1.25,
  },
  restSideTick: {
    width: 1.5,
    borderRadius: 1,
  },
  scrollerBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
