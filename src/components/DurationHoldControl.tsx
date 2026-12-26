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
  TICK_SPACING,
} from '@/components/HorizontalTickRuler';

const RULER_WIDTH = 276;
const CENTER_X = RULER_WIDTH / 2 - 2; // Offset half of 4px tick slot so tick center hits exact center bar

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
  const initialIdx = Math.max(0, DURATION_STEPS.indexOf(selectedMinutes));
  const [activeIndex, setActiveIndex] = useState(initialIdx);

  const translateX = useRef(
    new Animated.Value(CENTER_X - initialIdx * TICK_SPACING)
  ).current;

  const isDraggingRef = useRef(false);
  const startIndexRef = useRef(initialIdx);
  const lastIndexRef = useRef(initialIdx);

  // Fresh refs so PanResponder never reads stale props/closures
  const currentIdxRef = useRef(initialIdx);
  currentIdxRef.current = initialIdx;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const onAdjustingChangeRef = useRef(onAdjustingChange);
  onAdjustingChangeRef.current = onAdjustingChange;

  const onPreviewRef = useRef(onPreviewMinutes);
  onPreviewRef.current = onPreviewMinutes;

  const onCommitRef = useRef(onCommitMinutes);
  onCommitRef.current = onCommitMinutes;

  // Keep ruler synced when selectedMinutes changes externally (e.g. from Settings)
  useEffect(() => {
    if (isDraggingRef.current) return;
    const idx = Math.max(0, DURATION_STEPS.indexOf(selectedMinutes));
    lastIndexRef.current = idx;
    setActiveIndex(idx);
    Animated.spring(translateX, {
      toValue: CENTER_X - idx * TICK_SPACING,
      useNativeDriver: true,
      tension: 260,
      friction: 26,
    }).start();
  }, [selectedMinutes, translateX]);

  const finishDrag = (commit: boolean) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    const snappedIdx = lastIndexRef.current;
    const committedMin = DURATION_STEPS[snappedIdx];

    Animated.spring(translateX, {
      toValue: CENTER_X - snappedIdx * TICK_SPACING,
      useNativeDriver: true,
      tension: 300,
      friction: 26,
    }).start();

    setActiveIndex(snappedIdx);
    onAdjustingChangeRef.current(false);

    if (commit) {
      onCommitRef.current(committedMin);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => enabledRef.current,
      onMoveShouldSetPanResponder: (_, g) =>
        enabledRef.current && Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (!enabledRef.current) return;
        translateX.stopAnimation();
        isDraggingRef.current = true;
        const idx = lastIndexRef.current;
        startIndexRef.current = idx;
        onAdjustingChangeRef.current(true);
        onPreviewRef.current(DURATION_STEPS[idx]);
      },
      onPanResponderMove: (_, gesture) => {
        if (!enabledRef.current || !isDraggingRef.current) return;

        // Ticks follow finger 1:1 continuously
        const minTx = CENTER_X - (DURATION_STEPS.length - 1) * TICK_SPACING;
        const maxTx = CENTER_X;
        const rawTx = CENTER_X - startIndexRef.current * TICK_SPACING + gesture.dx;
        const clampedTx = Math.max(minTx, Math.min(maxTx, rawTx));
        translateX.setValue(clampedTx);

        const rawIdx = (CENTER_X - clampedTx) / TICK_SPACING;
        const snappedIdx = Math.max(
          0,
          Math.min(DURATION_STEPS.length - 1, Math.round(rawIdx))
        );

        if (snappedIdx !== lastIndexRef.current) {
          lastIndexRef.current = snappedIdx;
          setActiveIndex(snappedIdx);
          const nextMin = DURATION_STEPS[snappedIdx];
          onPreviewRef.current(nextMin);
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
        }
      },
      onPanResponderRelease: () => {
        finishDrag(true);
      },
      onPanResponderTerminate: () => {
        finishDrag(true);
      },
    })
  ).current;

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityLabel="Duration scroller"
      accessibilityHint="Drag horizontally to switch between stopwatch and timer durations"
      accessibilityRole="adjustable"
      style={[
        styles.wrapper,
        Platform.OS === 'web'
          ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as never)
          : null,
      ]}
    >
      <HorizontalTickRuler
        translateX={translateX}
        activeIndex={activeIndex}
        width={RULER_WIDTH}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: RULER_WIDTH,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
