import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';

interface ToggleButtonProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/**
 * Pill toggle switch with:
 * - Check icon inside thumb when ON
 * - Liquid squish scaleX/scaleY animation on switch
 * - Clear disabled state
 * - Respects reduce-motion
 */
export function ToggleButton({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: ToggleButtonProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const slideAnim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const squishAnim = useRef(new Animated.Value(0)).current;
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      slideAnim.setValue(value ? 1 : 0);
      return;
    }
    if (reduceMotion) {
      slideAnim.setValue(value ? 1 : 0);
      squishAnim.setValue(0);
      return;
    }
    squishAnim.setValue(0);
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: value ? 1 : 0,
        tension: 280,
        friction: 22,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(squishAnim, {
          toValue: 1,
          duration: 95,
          useNativeDriver: true,
        }),
        Animated.spring(squishAnim, {
          toValue: 0,
          tension: 260,
          friction: 16,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [value, slideAnim, squishAnim, reduceMotion]);

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 20],
  });
  const scaleX = squishAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.32],
  });
  const scaleY = squishAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.84],
  });

  const trackBg = disabled
    ? colors.isDark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(20,25,31,0.08)'
    : value
    ? colors.accent
    : colors.isDark
    ? 'rgba(255,255,255,0.16)'
    : 'rgba(20,25,31,0.16)';

  return (
    <Pressable
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.touchTarget,
        { opacity: disabled ? 0.45 : pressed ? 0.84 : 1 },
      ]}
    >
      <View style={[styles.track, { backgroundColor: trackBg }]}>
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: disabled ? '#DCE0E5' : colors.accent === '#FFFFFF' ? '#FFFFFF' : '#FFFFFF',
              transform: [{ translateX }, { scaleX }, { scaleY }],
            },
          ]}
        >
          {value ? (
            <Check
              size={13}
              strokeWidth={3}
              color={
                disabled
                  ? '#8A919B'
                  : colors.accentText === '#11151A'
                  ? '#11151A'
                  : colors.accent
              }
            />
          ) : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: 56,
    height: 48,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  track: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
