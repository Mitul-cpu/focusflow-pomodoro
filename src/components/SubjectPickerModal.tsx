import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Check, X } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';

interface SubjectPickerModalProps {
  visible: boolean;
  selectedSubjectId: string | null;
  onSelect: (subjectId: string | null) => void;
  onClose: () => void;
}

export function SubjectPickerModal({
  visible,
  selectedSubjectId,
  onSelect,
  onClose,
}: SubjectPickerModalProps) {
  const { colors } = useTheme();
  const { subjects } = useApp();
  const { height } = useWindowDimensions();
  const maxDialogHeight = Math.min(Math.round(height * 0.42), 320);

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.92);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 240,
          friction: 20,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, scaleAnim, opacityAnim]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View
          style={[
            styles.dialog,
            {
              maxHeight: maxDialogHeight,
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={styles.dialogInner}
          >
            {/* Fixed Title Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                Select a tag
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Close tag picker"
                style={styles.closeBtn}
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Scrollable Tag List */}
            <ScrollView
              style={styles.list}
              showsVerticalScrollIndicator
              bounces={false}
            >
              {subjects.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No tags available. Add tags in Settings.
                </Text>
              ) : (
                subjects.map((subj, idx) => {
                  const isSelected = subj.id === selectedSubjectId;
                  const isLast = idx === subjects.length - 1;
                  return (
                    <Pressable
                      key={subj.id}
                      onPress={() => {
                        onSelect(subj.id);
                        onClose();
                      }}
                      style={({ pressed }) => [
                        styles.row,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.border,
                        },
                        { opacity: pressed ? 0.7 : 1 },
                      ]}
                    >
                      <View style={styles.rowLeft}>
                        <View
                          style={[styles.colorDot, { backgroundColor: subj.color }]}
                        />
                        <Text
                          style={[
                            styles.rowText,
                            {
                              color: isSelected ? colors.accent : colors.textPrimary,
                              fontFamily: isSelected
                                ? 'Inter_600SemiBold'
                                : 'Inter_500Medium',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {subj.name}
                        </Text>
                      </View>
                      {isSelected ? <Check size={16} color={colors.accent} /> : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {/* Fixed Clear Selection Footer */}
            {selectedSubjectId ? (
              <Pressable
                onPress={() => {
                  onSelect(null);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.footerBtn,
                  {
                    borderTopColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.clearText, { color: colors.textSecondary }]}>
                  Clear selection
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: 256,
    borderRadius: 14,
    overflow: 'hidden',
  },
  dialogInner: {
    maxHeight: '100%',
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flexShrink: 1,
    paddingHorizontal: 14,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowText: {
    fontSize: 15,
    flex: 1,
  },
  footerBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  clearText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 18,
  },
});
