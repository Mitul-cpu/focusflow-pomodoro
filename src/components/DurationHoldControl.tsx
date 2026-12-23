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
import {
  DURATION_STEPS,
  HorizontalTickRuler,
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
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const onPreviewRef = useRef(onPreviewMinutes);
  onPreviewRef.current = onPreviewMinutes;

  const currentIdx = Math.max(0, DURATION_STEPS.indexOf(selectedMinutes));

  useEffect(() => {
    if (!adjustingRef.current) {
      setPreviewMinutes(selectedMinutes);
    }
  }, [selectedMinutes]);

  const enterAdjust = () => {
    if (!enabledRef.current || adjustingRef.current) return;
    adjustingRef.current = true;
    startIndexRef.current = currentIdx;
    lastIndexRef.current = currentIdx;
    const initialMin = DURATION_STEPS[currentIdx];
    setPreviewMinutes(initialMin);
    setSubOffsetPx(0);
    setIsAdjusting(true);
    onAdjustingChange(true);
    onPreviewRef.current(initialMin);

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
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
    setIsAdjusting(false);
    onAdjustingChange(false);

    if (commit) {
      onCommitMinutes(DURATION_STEPS[lastIndexRef.current]);
    }

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => enabledRef.current,
      onMoveShouldSetPanResponder: (_, g) =>
        enabledRef.current && adjustingRef.current && Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (!enabledRef.current) return;
        holdTimerRef.current = setTimeout(() => {
          enterAdjust();
        }, 1050);
      },
      onPanResponderMove: (_, gesture) => {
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
          <Text style={[styles.modeHint, { color: colors.accent }]}>
            {displayMinutes === 0 ? 'Stopwatch' : 'Focus timer'}
          </Text>
        </Animated.View>
      ) : (
        <View style={styles.hintTouch}>
          <Text style={[styles.subHint, { color: colors.textSecondary }]}>
            Hold 1s to set time
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    minHeight: 44,
  },
  hintTouch: {
    minHeight: 44,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHint: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  scrollerBox: {
    alignItems: 'center',
    gap: 4,
  },
  modeHint: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
});
