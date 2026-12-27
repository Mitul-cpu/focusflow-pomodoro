import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';

interface ToggleButtonProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/**
 * Pill toggle switch with a check icon inside the thumb when ON
 * and clear disabled styling.
 */
export function ToggleButton({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: ToggleButtonProps) {
  const { colors } = useTheme();
  const slideAnim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: value ? 1 : 0,
      tension: 260,
      friction: 22,
      useNativeDriver: true,
    }).start();
  }, [value, slideAnim]);

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 20],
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
        { opacity: disabled ? 0.45 : pressed ? 0.82 : 1 },
      ]}
    >
      <View style={[styles.track, { backgroundColor: trackBg }]}>
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: disabled ? '#DCE0E5' : '#FFFFFF',
              transform: [{ translateX }],
            },
          ]}
        >
          {value ? (
            <Check
              size={13}
              strokeWidth={3}
              color={disabled ? '#8A919B' : colors.accent}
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
    shadowOpacity: 0.16,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
