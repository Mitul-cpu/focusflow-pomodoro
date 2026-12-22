import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useApp } from '@/context/AppContext';
import { SUBJECT_COLOR_SWATCHES, hexToRgba } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { Subject } from '@/types';
import { computeSubjectStats } from '@/utils/analytics';
import { formatDuration } from '@/utils/date';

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
  const { subjects, sessions, addSubject, editSubject, removeSubject } = useApp();

  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [colorInput, setColorInput] = useState(SUBJECT_COLOR_SWATCHES[0]);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  const statsMap = useMemo(() => {
    const stats = computeSubjectStats(sessions, subjects);
    const map = new Map<string, { totalSeconds: number; completedSessions: number }>();
    for (const st of stats) {
      if (st.subjectId) {
        map.set(st.subjectId, {
          totalSeconds: st.totalSeconds,
          completedSessions: st.completedSessions,
        });
      }
    }
    return map;
  }, [sessions, subjects]);

  const openCreate = () => {
    setEditingSubject(null);
    setNameInput('');
    setColorInput(SUBJECT_COLOR_SWATCHES[0]);
    setMode('create');
  };

  const openEdit = (subj: Subject) => {
    setEditingSubject(subj);
    setNameInput(subj.name);
    setColorInput(subj.color);
    setMode('edit');
  };

  const handleSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    if (mode === 'create') {
      const created = await addSubject(trimmed, colorInput);
      onSelect(created.id);
      setMode('list');
      onClose();
    } else if (mode === 'edit' && editingSubject) {
      await editSubject(editingSubject.id, trimmed, colorInput);
      setMode('list');
    }
  };

  const handleClose = () => {
    setMode('list');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.secondaryBackground,
              borderColor: colors.border,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              {mode === 'list'
                ? 'Study Subject'
                : mode === 'create'
                ? 'New Subject'
                : 'Edit Subject'}
            </Text>
            <View style={styles.headerActions}>
              {mode === 'list' ? (
                <Pressable
                  onPress={openCreate}
                  style={({ pressed }) => [
                    styles.iconBtn,
                    {
                      backgroundColor: colors.accentSoft,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Plus size={18} color={colors.accent} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={mode === 'list' ? handleClose : () => setMode('list')}
                style={({ pressed }) => [
                  styles.iconBtn,
                  {
                    backgroundColor: colors.card,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {mode === 'list' ? (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {subjects.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No subjects yet. Tap + to create one.
                  </Text>
                </View>
              ) : (
                subjects.map((subj) => {
                  const isSelected = subj.id === selectedSubjectId;
                  const stat = statsMap.get(subj.id);
                  return (
                    <Pressable
                      key={subj.id}
                      onPress={() => {
                        onSelect(subj.id);
                        handleClose();
                      }}
                      style={({ pressed }) => [
                        styles.subjectRow,
                        {
                          backgroundColor: isSelected
                            ? hexToRgba(subj.color, 0.12)
                            : colors.card,
                          borderColor: isSelected ? subj.color : colors.border,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <View style={styles.subjectLeft}>
                        <View
                          style={[styles.colorDot, { backgroundColor: subj.color }]}
                        />
                        <View style={styles.subjectInfo}>
                          <Text
                            style={[styles.subjectName, { color: colors.textPrimary }]}
                            numberOfLines={1}
                          >
                            {subj.name}
                          </Text>
                          <Text
                            style={[styles.subjectMeta, { color: colors.textSecondary }]}
                          >
                            {stat && stat.completedSessions > 0
                              ? `${stat.completedSessions} sessions · ${formatDuration(
                                  stat.totalSeconds
                                )}`
                              : 'No sessions yet'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.subjectActions}>
                        {isSelected ? <Check size={16} color={subj.color} /> : null}
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            openEdit(subj);
                          }}
                          hitSlop={8}
                          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 4 })}
                        >
                          <Pencil size={15} color={colors.textMuted} />
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(subj);
                          }}
                          hitSlop={8}
                          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 4 })}
                        >
                          <Trash2 size={15} color={colors.textMuted} />
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })
              )}
              <View style={{ height: 24 }} />
            </ScrollView>
          ) : (
            <View style={styles.form}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Subject Name
              </Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="e.g. Organic Chemistry"
                placeholderTextColor={colors.textMuted}
                autoFocus
                maxLength={40}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />

              <Text style={[styles.label, { color: colors.textSecondary, marginTop: 16 }]}>
                Accent Color
              </Text>
              <View style={styles.swatchRow}>
                {SUBJECT_COLOR_SWATCHES.map((swatch) => {
                  const active = colorInput === swatch;
                  return (
                    <Pressable
                      key={swatch}
                      onPress={() => setColorInput(swatch)}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: swatch,
                          borderColor: active ? colors.textPrimary : 'transparent',
                          borderWidth: active ? 2 : 0,
                        },
                      ]}
                    />
                  );
                })}
              </View>

              <Pressable
                onPress={handleSave}
                disabled={!nameInput.trim()}
                style={({ pressed }) => [
                  styles.saveButton,
                  {
                    backgroundColor: nameInput.trim() ? colors.accent : colors.elevatedCard,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.saveButtonText,
                    {
                      color: nameInput.trim() ? '#0B0D10' : colors.textMuted,
                    },
                  ]}
                >
                  {mode === 'create' ? 'Create Subject' : 'Save Changes'}
                </Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Pressable>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete Subject"
        message={`Delete "${deleteTarget?.name}"? Past session records will be preserved.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await removeSubject(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    maxHeight: '78%',
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  subjectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  subjectInfo: {
    flex: 1,
  },
  subjectName: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  subjectMeta: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  subjectActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  saveButton: {
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
