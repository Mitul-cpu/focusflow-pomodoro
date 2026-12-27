import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { BarChart3, Settings, X } from 'lucide-react-native';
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
  const { colors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.max(228, Math.round(width * 0.58));

  const slideAnim = useRef(new Animated.Value(drawerWidth)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(drawerWidth);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 210,
          friction: 24,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, drawerWidth, slideAnim, fadeAnim]);

  const useBlur = Platform.OS !== 'android';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.container}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.scrim, opacity: fadeAnim },
          ]}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          style={[
            styles.drawerOuter,
            {
              width: drawerWidth,
              borderLeftColor: colors.glassBorder,
              backgroundColor: useBlur ? colors.glassTint : colors.cardSolid,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          {useBlur ? (
            <BlurView
              intensity={36}
              tint={isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          ) : null}

          <View
            style={[
              styles.drawerInner,
              {
                backgroundColor: useBlur ? colors.glassTint : colors.cardSolid,
                paddingTop: insets.top + 12,
                paddingBottom: insets.bottom + 24,
              },
            ]}
          >
            <View style={styles.header}>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Close menu"
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: colors.elevatedCard,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <X size={18} strokeWidth={1.9} color={colors.textPrimary} />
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
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={[styles.iconTile, { backgroundColor: colors.accentSoft }]}>
                  <BarChart3 size={18} strokeWidth={1.9} color={colors.accentOnBg} />
                </View>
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
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={[styles.iconTile, { backgroundColor: colors.accentSoft }]}>
                  <Settings size={18} strokeWidth={1.9} color={colors.accentOnBg} />
                </View>
                <Text style={[styles.linkText, { color: colors.textPrimary }]}>
                  Settings
                </Text>
              </Pressable>
            </View>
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
  drawerOuter: {
    height: '100%',
    borderLeftWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: -6, height: 0 },
    elevation: 12,
  },
  drawerInner: {
    flex: 1,
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 20,
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  links: {
    gap: 10,
  },
  linkRow: {
    minHeight: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
});
