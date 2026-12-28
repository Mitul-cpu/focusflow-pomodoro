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
 * - Springy thumb squish (scaleX/scaleY) on both ON and OFF
 * - Smooth animated track color fade
 * - Pop/fade/scale check mark animation inside the thumb
 * - Clear disabled state and reduce-motion support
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
  const colorAnim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const checkAnim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const squishAnim = useRef(new Animated.Value(0)).current;
  const isFirstRender = useRef(true);

  useEffect(() => {
    const toVal = value ? 1 : 0;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      slideAnim.setValue(toVal);
      colorAnim.setValue(toVal);
      checkAnim.setValue(toVal);
      return;
    }
    if (reduceMotion) {
      slideAnim.setValue(toVal);
      colorAnim.setValue(toVal);
      checkAnim.setValue(toVal);
      squishAnim.setValue(0);
      return;
    }

    squishAnim.setValue(0);
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: toVal,
        tension: 290,
        friction: 21,
        useNativeDriver: true,
      }),
      Animated.timing(colorAnim, {
        toValue: toVal,
        duration: 210,
        useNativeDriver: false,
      }),
      Animated.spring(checkAnim, {
        toValue: toVal,
        tension: 320,
        friction: 18,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(squishAnim, {
          toValue: 1,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.spring(squishAnim, {
          toValue: 0,
          tension: 250,
          friction: 14,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [value, slideAnim, colorAnim, checkAnim, squishAnim, reduceMotion]);

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 20],
  });
  const scaleX = squishAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.34],
  });
  const scaleY = squishAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.82],
  });

  const checkScale = checkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });
  const checkRotate = checkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-35deg', '0deg'],
  });

  const offTrack = colors.isDark
    ? 'rgba(255,255,255,0.16)'
    : 'rgba(20,25,31,0.16)';
  const disabledTrack = colors.isDark
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(20,25,31,0.08)';

  const animatedTrackBg = colorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [offTrack, colors.accent],
  });

  const checkColor = disabled
    ? '#8A919B'
    : colors.accentText === '#11151A'
    ? '#11151A'
    : colors.accent;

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
      <View style={styles.trackWrap}>
        <Animated.View
          style={[
            styles.track,
            { backgroundColor: disabled ? disabledTrack : animatedTrackBg },
          ]}
        />
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: disabled ? '#DCE0E5' : '#FFFFFF',
              transform: [{ translateX }, { scaleX }, { scaleY }],
            },
          ]}
        >
          <Animated.View
            style={{
              opacity: checkAnim,
              transform: [{ scale: checkScale }, { rotate: checkRotate }],
            }}
          >
            <Check size={13} strokeWidth={3} color={checkColor} />
          </Animated.View>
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
  trackWrap: {
    width: 50,
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 15,
  },
  thumb: {
    position: 'absolute',
    left: 3,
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
