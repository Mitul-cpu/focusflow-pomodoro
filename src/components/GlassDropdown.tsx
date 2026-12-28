import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Check, ChevronDown } from 'lucide-react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';

export interface DropdownOption<T extends string> {
  key: T;
  label: string;
  colorDot?: string;
}

interface GlassDropdownProps<T extends string> {
  options: Array<DropdownOption<T>>;
  value: T;
  displayLabel?: string;
  onSelect: (key: T) => void;
  accessibilityLabel?: string;
  minWidth?: number;
  maxMenuHeight?: number;
}

interface AnchorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Frosted glass dropdown menu that measures and expands smoothly from its trigger button.
 * Respects reduce-motion and clamps cleanly within viewport bounds.
 */
export function GlassDropdown<T extends string>({
  options,
  value,
  displayLabel,
  onSelect,
  accessibilityLabel,
  minWidth = 132,
  maxMenuHeight = 280,
}: GlassDropdownProps<T>) {
  const { colors, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const reduceMotion = useReduceMotion();
  const { width: winW, height: winH } = useWindowDimensions();

  const triggerRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<AnchorRect>({ x: 20, y: 120, width: minWidth, height: 44 });

  const openAnim = useRef(new Animated.Value(0)).current;

  const selectedOption = options.find((o) => o.key === value);
  const labelText = displayLabel ?? selectedOption?.label ?? '';

  const showMenu = () => {
    if (triggerRef.current) {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        setAnchor({ x, y, width, height });
        setOpen(true);
      });
    } else {
      setOpen(true);
    }
  };

  useEffect(() => {
    if (open) {
      if (reduceMotion) {
        openAnim.setValue(1);
        return;
      }
      openAnim.setValue(0);
      Animated.spring(openAnim, {
        toValue: 1,
        tension: 300,
        friction: 24,
        useNativeDriver: true,
      }).start();
    }
  }, [open, openAnim, reduceMotion]);

  const closeMenu = () => {
    if (reduceMotion) {
      setOpen(false);
      return;
    }
    Animated.timing(openAnim, {
      toValue: 0,
      duration: 130,
      useNativeDriver: true,
    }).start(() => setOpen(false));
  };

  const menuWidth = Math.max(anchor.width, Math.min(240, Math.max(minWidth, 168)));
  const clampedLeft = Math.max(16, Math.min(anchor.x, winW - menuWidth - 16));
  const preferredTop = anchor.y + anchor.height + 6;
  const openUpwards = preferredTop + Math.min(maxMenuHeight, options.length * 46 + 12) > winH - 28;
  const menuTop = openUpwards
    ? Math.max(24, anchor.y - Math.min(maxMenuHeight, options.length * 46 + 12) - 6)
    : preferredTop;

  const scale = openAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });
  const translateY = openAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [openUpwards ? 10 : -10, 0],
  });
  const chevronRotate = openAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const useBlur = Platform.OS !== 'android';

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <Pressable
          onPress={showMenu}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? labelText}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => [
            styles.trigger,
            {
              backgroundColor: colors.card,
              borderColor: open ? colors.accentOnBg : colors.glassBorder,
              shadowColor: colors.shadowColor,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <View style={styles.triggerLeft}>
            {selectedOption?.colorDot ? (
              <View
                style={[styles.dot, { backgroundColor: selectedOption.colorDot }]}
              />
            ) : null}
            <Text
              style={[styles.triggerText, { color: colors.textPrimary }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {labelText}
            </Text>
          </View>
          <Animated.View style={[styles.chevronWrap, { transform: [{ rotate: chevronRotate }] }]}>
            <ChevronDown size={16} strokeWidth={2} color={colors.textSecondary} />
          </Animated.View>
        </Pressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={closeMenu}
        statusBarTranslucent
      >
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} />

          <Animated.View
            style={[
              styles.menuOuter,
              {
                top: menuTop,
                left: clampedLeft,
                width: menuWidth,
                maxHeight: maxMenuHeight,
                borderColor: colors.glassBorder,
                backgroundColor: useBlur ? colors.glassTint : colors.elevatedCard,
                shadowColor: colors.shadowColor,
                opacity: openAnim,
                transform: [{ translateY }, { scale }],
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
                styles.menuInner,
                { backgroundColor: useBlur ? colors.glassTint : colors.elevatedCard },
              ]}
            >
              <ScrollView
                showsVerticalScrollIndicator={options.length > 5}
                bounces={false}
                contentContainerStyle={styles.menuList}
              >
                {options.map((opt, idx) => {
                  const selected = opt.key === value;
                  const isLast = idx === options.length - 1;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        closeMenu();
                        onSelect(opt.key);
                      }}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.menuItem,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.divider,
                        },
                        {
                          backgroundColor: selected ? colors.accentSoft : 'transparent',
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <View style={styles.itemLeft}>
                        {opt.colorDot ? (
                          <View
                            style={[styles.dot, { backgroundColor: opt.colorDot }]}
                          />
                        ) : null}
                        <Text
                          style={[
                            styles.itemLabel,
                            {
                              color: selected ? colors.accentOnBg : colors.textPrimary,
                              fontFamily: selected
                                ? 'Inter_600SemiBold'
                                : 'Inter_500Medium',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                      </View>
                      {selected ? (
                        <Check size={16} strokeWidth={2.4} color={colors.accentOnBg} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: '100%',
    minWidth: 0,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  triggerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  triggerText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    flexShrink: 1,
  },
  chevronWrap: {
    flexShrink: 0,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    flexShrink: 0,
  },
  modalRoot: {
    flex: 1,
  },
  menuOuter: {
    position: 'absolute',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  menuInner: {
    width: '100%',
  },
  menuList: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  menuItem: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemLabel: {
    fontSize: 14,
    flex: 1,
  },
});
