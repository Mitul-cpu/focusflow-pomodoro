import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, TextStyle, View } from 'react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';

interface RollingNumberProps {
  value: string;
  direction?: 1 | -1;
  style?: StyleProp<TextStyle>;
}

/**
 * Smooth vertical rolling animation whenever numeric value changes.
 * Respects OS reduce-motion preference.
 */
export function RollingNumber({ value, direction = 1, style }: RollingNumberProps) {
  const reduceMotion = useReduceMotion();
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const prevValue = useRef(value);

  useEffect(() => {
    if (prevValue.current === value) return;
    prevValue.current = value;
    if (reduceMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }
    translateY.setValue(direction > 0 ? 10 : -10);
    opacity.setValue(0.3);
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [value, direction, translateY, opacity, reduceMotion]);

  return (
    <View style={styles.clip}>
      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        maxFontSizeMultiplier={1.25}
        style={[
          style,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        {value}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    width: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
