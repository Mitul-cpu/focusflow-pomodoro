import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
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

            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {subjects.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No tags available. Add tags in Settings.
                </Text>
              ) : (
                subjects.map((subj, idx) => {
                  const isSelected = subj.id === selectedSubjectId;
                  const isLast = idx === subjects.length - 1 && !selectedSubjectId;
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
                      {isSelected ? <Check size={16} color={colors.accent} /> : null}
                    </Pressable>
                  );
                })
              )}

              {selectedSubjectId ? (
                <Pressable
                  onPress={() => {
                    onSelect(null);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.row,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={[styles.clearText, { color: colors.textSecondary }]}>
                    Clear selection
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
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
    width: 280,
    maxHeight: '65%',
    borderRadius: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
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
    marginTop: 4,
  },
  row: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  rowText: {
    fontSize: 15,
    flex: 1,
  },
  clearText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 18,
  },
});
