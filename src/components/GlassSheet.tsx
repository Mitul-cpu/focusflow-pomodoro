import React, { useEffect, useRef } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/GlassSurface';
import { useTheme } from '@/theme/ThemeContext';

interface GlassSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  variant?: 'sheet' | 'dialog';
  showHandle?: boolean;
  maxHeight?: number;
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  avoidKeyboard?: boolean;
}

/**
 * Reusable frosted glass modal sheet / centered dialog:
 * - Spring entry animation
 * - Close by swipe down, outside tap, or hardware Back
 * - Translucent >=75% tint with thin light border & dimmed backdrop
 */
export function GlassSheet({
  visible,
  onClose,
  children,
  variant = 'sheet',
  showHandle = variant === 'sheet',
  maxHeight,
  maxWidth,
  contentStyle,
  avoidKeyboard = false,
}: GlassSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const translateY = useRef(new Animated.Value(variant === 'sheet' ? 80 : 20)).current;
  const scale = useRef(new Animated.Value(variant === 'dialog' ? 0.94 : 1)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (visible) {
      translateY.setValue(variant === 'sheet' ? 80 : 18);
      scale.setValue(variant === 'dialog' ? 0.94 : 1);
      opacity.setValue(0);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          tension: 210,
          friction: 22,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          tension: 220,
          friction: 22,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, variant, translateY, scale, opacity]);

  const swipePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) {
          translateY.setValue(g.dy);
        }
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 64 || g.vy > 0.7) {
          onCloseRef.current();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            tension: 240,
            friction: 22,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const isSheet = variant === 'sheet';
  const body = (
    <View
      style={[
        styles.overlay,
        {
          justifyContent: isSheet ? 'flex-end' : 'center',
          paddingHorizontal: isSheet ? 12 : 20,
          paddingBottom: isSheet ? Math.max(14, insets.bottom + 8) : 20,
        },
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.scrim, opacity },
        ]}
      />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

      <Animated.View
        style={[
          styles.animatedWrap,
          {
            width: '100%',
            maxWidth: maxWidth ?? (isSheet ? Math.min(400, width - 24) : Math.min(380, width - 40)),
            maxHeight: maxHeight ?? Math.round(height * 0.85),
            opacity,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        <GlassSurface
          style={isSheet ? styles.sheetSurface : styles.dialogSurface}
          contentStyle={contentStyle}
        >
          {showHandle ? (
            <View {...swipePan.panHandlers} style={styles.handleZone}>
              <View style={[styles.handleBar, { backgroundColor: colors.glassHandle }]} />
            </View>
          ) : null}
          {children}
        </GlassSurface>
      </Animated.View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {avoidKeyboard ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
  },
  animatedWrap: {
    flexShrink: 1,
  },
  sheetSurface: {
    borderRadius: 24,
  },
  dialogSurface: {
    borderRadius: 24,
  },
  handleZone: {
    width: '100%',
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
});
