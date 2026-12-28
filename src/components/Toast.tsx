import React, { useEffect, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ToastBannerProps {
  message: string | null;
  action?: ToastAction | null;
  onActionDone?: () => void;
}

export function ToastBanner({ message, action, onActionDone }: ToastBannerProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;
  const swipeX = useRef(new Animated.Value(0)).current;

  const onDismissRef = useRef(onActionDone);
  onDismissRef.current = onActionDone;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    swipeX.setValue(0);
    if (message) {
      if (reduceMotion) {
        opacity.setValue(1);
        translateY.setValue(0);
        return;
      }
      opacity.setValue(0);
      translateY.setValue(10);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 220,
          friction: 22,
        }),
      ]).start();
    } else {
      Animated.timing(opacity, {
        toValue: 0,
        duration: reduceMotion ? 0 : 150,
        useNativeDriver: true,
      }).start();
    }
  }, [message, opacity, translateY, swipeX, reduceMotion]);

  const swipePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => g.dx < -6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        if (g.dx < 0) {
          swipeX.setValue(g.dx);
        }
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60 || g.vx < -0.5) {
          Animated.parallel([
            Animated.timing(swipeX, {
              toValue: -280,
              duration: reduceMotionRef.current ? 0 : 160,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: reduceMotionRef.current ? 0 : 160,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onDismissRef.current?.();
          });
        } else {
          Animated.spring(swipeX, {
            toValue: 0,
            tension: 240,
            friction: 22,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!message) return null;

  // Positioned cleanly above controls (64px) + scroller (56px) + safe gap
  const bottomOffset = Math.max(20, insets.bottom + 12) + 64 + 12 + 56 + 14;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { bottom: bottomOffset }]}
    >
      <Animated.View
        {...swipePan.panHandlers}
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          {
            backgroundColor: colors.isDark ? '#24282D' : 'rgba(20,25,31,0.92)',
            borderColor: colors.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.18)',
            opacity,
            transform: [{ translateY }, { translateX: swipeX }],
          },
        ]}
      >
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
        {action ? (
          <Pressable
            onPress={() => {
              action.onPress();
              onActionDone?.();
            }}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.actionText, { color: colors.accentText }]}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 9999,
  },
  pill: {
    maxWidth: 340,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    flexShrink: 1,
  },
  actionBtn: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
});
