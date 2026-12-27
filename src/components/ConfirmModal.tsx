import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassSheet } from '@/components/GlassSheet';
import { getContrastTextColor } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { colors } = useTheme();
  const confirmBg = destructive ? colors.danger : colors.accent;
  const confirmText = getContrastTextColor(confirmBg);

  return (
    <GlassSheet
      visible={visible}
      onClose={onCancel}
      variant="dialog"
      showHandle={false}
      contentStyle={styles.dialogContent}
    >
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.elevatedCard,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.textPrimary }]}>
            {cancelLabel}
          </Text>
        </Pressable>
        <Pressable
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: confirmBg,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: confirmText }]}>
            {confirmLabel}
          </Text>
        </Pressable>
      </View>
    </GlassSheet>
  );
}

const styles = StyleSheet.create({
  dialogContent: {
    padding: 22,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
    marginBottom: 22,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
