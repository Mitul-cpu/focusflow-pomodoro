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
import { formatTimerClock } from '@/utils/date';

interface DurationHoldControlProps {
  selectedMinutes: number; // 0 = Stopwatch, 5..120 = Timer
  enabled: boolean;
  onAdjustingChange: (adjusting: boolean) => void;
  onCommitMinutes: (minutes: number) => void;
}

export function DurationHoldControl({
  selectedMinutes,
  enabled,
  onAdjustingChange,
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
    setPreviewMinutes(DURATION_STEPS[currentIdx]);
    setSubOffsetPx(0);
    setIsAdjusting(true);
    onAdjustingChange(true);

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
        // Require holding for > 1 second (1050ms) to open ambient scroller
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
          setPreviewMinutes(DURATION_STEPS[snappedIdx]);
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
  const labelText =
    displayMinutes === 0 ? '00:00' : formatTimerClock(displayMinutes * 60);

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
      <View style={styles.numberArea}>
        <Text
          style={[
            styles.numberText,
            {
              color: isAdjusting ? colors.accent : colors.textPrimary,
            },
          ]}
        >
          {labelText}
        </Text>
        <Text style={[styles.subHint, { color: colors.textSecondary }]}>
          {isAdjusting
            ? displayMinutes === 0
              ? 'Stopwatch'
              : 'Focus timer'
            : 'Hold 1s to adjust'}
        </Text>
      </View>

      {isAdjusting ? (
        <Animated.View style={[styles.scrollerBox, { opacity: fadeAnim }]}>
          <HorizontalTickRuler
            currentMinutes={displayMinutes}
            dragOffsetPx={subOffsetPx}
            width={248}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    minHeight: 48,
  },
  numberArea: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 18,
  },
  numberText: {
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  subHint: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  scrollerBox: {
    marginTop: 6,
  },
});
