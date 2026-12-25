import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';

interface GlassMenuModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigate: (route: '/analytics' | '/settings') => void;
}

export function GlassMenuModal({
  visible,
  onClose,
  onNavigate,
}: GlassMenuModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.max(200, Math.round(width * 0.52));

  const slideAnim = useRef(new Animated.Value(drawerWidth)).current;

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(drawerWidth);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, drawerWidth, slideAnim]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.container}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <Animated.View
          style={[
            styles.drawer,
            {
              width: drawerWidth,
              backgroundColor: colors.card,
              paddingTop: insets.top + 12,
              paddingBottom: insets.bottom + 24,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close menu"
              style={styles.closeBtn}
            >
              <X size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.links}>
            <Pressable
              onPress={() => {
                onClose();
                onNavigate('/analytics');
              }}
              style={({ pressed }) => [
                styles.linkRow,
                { borderBottomColor: colors.border, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Text style={[styles.linkText, { color: colors.textPrimary }]}>
                Analysis
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigate('/settings');
              }}
              style={({ pressed }) => [
                styles.linkRow,
                { borderBottomWidth: 0, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Text style={[styles.linkText, { color: colors.textPrimary }]}>
                Settings
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  drawer: {
    height: '100%',
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 16,
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  links: {
    gap: 2,
  },
  linkRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  linkText: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
});
