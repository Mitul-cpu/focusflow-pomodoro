import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { getContrastTextColor } from '@/theme/colors';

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
  const actionTextColor = getContrastTextColor(colors.accent);
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    if (message) {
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
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [message, opacity, translateY]);

  if (!message) return null;

  // Positioned cleanly above bottom buttons (64px) + scroller (56px) + safe gap
  const bottomOffset = Math.max(20, insets.bottom + 12) + 64 + 12 + 56 + 16;

  return (
    <View
      pointerEvents={action ? 'box-none' : 'none'}
      style={[styles.host, { bottom: bottomOffset }]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          {
            backgroundColor: colors.isDark ? 'rgba(30,34,42,0.94)' : 'rgba(20,25,31,0.92)',
            borderColor: colors.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.18)',
            opacity,
            transform: [{ translateY }],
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
            <Text style={[styles.actionText, { color: actionTextColor }]}>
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
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
});
