import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

interface ToggleButtonProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel?: string;
}

export function ToggleButton({
  value,
  onValueChange,
  accessibilityLabel,
}: ToggleButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.touchTarget,
        { opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View
        style={[
          styles.track,
          {
            backgroundColor: value ? colors.accent : colors.elevatedCard,
          },
        ]}
      >
        <View
          style={[
            styles.thumb,
            {
              transform: [{ translateX: value ? 18 : 0 }],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: 52,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
});
