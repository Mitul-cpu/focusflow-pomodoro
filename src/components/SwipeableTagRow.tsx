import React, { useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';
import { Subject } from '@/types';
import { formatDuration } from '@/utils/date';

interface SwipeableTagRowProps {
  subject: Subject;
  totalSeconds: number;
  isLast: boolean;
  onPressEdit: (subject: Subject) => void;
  onSwipeDelete: (subject: Subject) => void;
}

const DELETE_THRESHOLD = -86;

export function SwipeableTagRow({
  subject,
  totalSeconds,
  isLast,
  onPressEdit,
  onSwipeDelete,
}: SwipeableTagRowProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const translateX = useRef(new Animated.Value(0)).current;

  const onDeleteRef = useRef(onSwipeDelete);
  onDeleteRef.current = onSwipeDelete;
  const subjectRef = useRef(subject);
  subjectRef.current = subject;
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;

  // Red delete layer strictly stays opacity 0 at rest and only fades in during active swipe left
  const backdropOpacity = translateX.interpolate({
    inputRange: [-18, -2, 0],
    outputRange: [1, 0, 0],
    extrapolate: 'clamp',
  });

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        if (g.dx < 0) {
          translateX.setValue(Math.max(-132, g.dx));
        }
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx < DELETE_THRESHOLD || g.vx < -0.6) {
          Animated.timing(translateX, {
            toValue: -360,
            duration: reduceRef.current ? 0 : 180,
            useNativeDriver: true,
          }).start(() => {
            onDeleteRef.current(subjectRef.current);
          });
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            tension: 250,
            friction: 22,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          tension: 250,
          friction: 22,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.wrapper,
        { backgroundColor: colors.cardSolid },
        !isLast && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      {/* Hidden at rest; revealed ONLY while swiping left */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.deleteBackdrop,
          {
            backgroundColor: colors.danger,
            opacity: backdropOpacity,
          },
        ]}
      >
        <Trash2 size={18} strokeWidth={2} color="#FFFFFF" />
        <Text style={styles.deleteText}>Delete</Text>
      </Animated.View>

      {/* Solid foreground row prevents ANY bleed-through in both light & dark themes */}
      <Animated.View
        {...pan.panHandlers}
        style={[
          styles.foreground,
          {
            backgroundColor: colors.cardSolid,
            transform: [{ translateX }],
          },
        ]}
      >
        <Pressable
          onPress={() => onPressEdit(subject)}
          accessibilityRole="button"
          accessibilityLabel={`Edit tag ${subject.name}`}
          accessibilityHint="Tap to edit, swipe left to delete"
          style={({ pressed }) => [
            styles.rowInner,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <View style={styles.left}>
            <View style={[styles.colorDot, { backgroundColor: subject.color }]} />
            <Text
              style={[styles.name, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {subject.name}
            </Text>
          </View>
          <Text style={[styles.totalTime, { color: colors.textSecondary }]}>
            {totalSeconds > 0 ? formatDuration(totalSeconds) : '0m'}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    overflow: 'hidden',
  },
  deleteBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: 20,
    gap: 8,
  },
  deleteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
  foreground: {
    width: '100%',
  },
  rowInner: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  colorDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  name: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  totalTime: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
  },
});
