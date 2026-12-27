import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Check } from 'lucide-react-native';
import { GlassSheet } from '@/components/GlassSheet';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';

interface SubjectPickerModalProps {
  visible: boolean;
  selectedSubjectId: string | null;
  onSelect: (subjectId: string | null) => void;
  titleValue?: string;
  onChangeTitle?: (title: string) => void;
  showTitleInput?: boolean;
  onClose: () => void;
}

/**
 * Label sheet:
 * - No sheet title, no X button.
 * - Drag handle at top.
 * - Optional session title field on top (used on Timer screen).
 * - Scrollable tag list below with a check mark on the selected tag.
 * - Tapping the already-selected tag clears selection.
 */
export function SubjectPickerModal({
  visible,
  selectedSubjectId,
  onSelect,
  titleValue = '',
  onChangeTitle,
  showTitleInput = false,
  onClose,
}: SubjectPickerModalProps) {
  const { colors } = useTheme();
  const { subjects } = useApp();
  const { height } = useWindowDimensions();
  const maxListHeight = Math.min(Math.round(height * 0.40), 300);

  return (
    <GlassSheet
      visible={visible}
      onClose={onClose}
      variant="sheet"
      showHandle
      avoidKeyboard={showTitleInput}
      maxHeight={maxListHeight + (showTitleInput ? 124 : 56)}
      contentStyle={styles.sheetContent}
    >
      {showTitleInput && onChangeTitle ? (
        <View style={styles.titleWrap}>
          <TextInput
            value={titleValue}
            onChangeText={onChangeTitle}
            placeholder="Session title"
            placeholderTextColor={colors.textMuted}
            maxLength={60}
            returnKeyType="done"
            accessibilityLabel="Session title"
            style={[
              styles.titleInput,
              {
                color: colors.textPrimary,
                backgroundColor: colors.isDark
                  ? 'rgba(255,255,255,0.06)'
                  : 'rgba(20,25,31,0.05)',
                borderColor: colors.border,
              },
            ]}
          />
        </View>
      ) : null}

      <ScrollView
        style={{ maxHeight: maxListHeight }}
        showsVerticalScrollIndicator
        bounces={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
      >
        {subjects.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No tags yet. Add tags in Settings.
          </Text>
        ) : (
          subjects.map((subj, idx) => {
            const isSelected = subj.id === selectedSubjectId;
            const isLast = idx === subjects.length - 1;
            return (
              <Pressable
                key={subj.id}
                onPress={() => {
                  onSelect(isSelected ? null : subj.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={subj.name}
                style={({ pressed }) => [
                  styles.row,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.divider,
                  },
                  {
                    backgroundColor: isSelected ? colors.accentSoft : 'transparent',
                    opacity: pressed ? 0.72 : 1,
                  },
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
                        color: isSelected ? colors.accentOnBg : colors.textPrimary,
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
                {isSelected ? (
                  <Check size={18} strokeWidth={2.2} color={colors.accentOnBg} />
                ) : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </GlassSheet>
  );
}

const styles = StyleSheet.create({
  sheetContent: {
    paddingBottom: 14,
  },
  titleWrap: {
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 10,
  },
  titleInput: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  row: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  colorDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  rowText: {
    fontSize: 15,
    flex: 1,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    padding: 20,
    textAlign: 'center',
  },
});
