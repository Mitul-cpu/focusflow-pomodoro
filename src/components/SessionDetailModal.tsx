import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Trash2, X } from 'lucide-react-native';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useTheme } from '@/theme/ThemeContext';
import { StudySession } from '@/types';
import { formatDateLabel, formatDuration, formatTimeOfDay } from '@/utils/date';

interface SessionDetailModalProps {
  session: StudySession | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
}

export function SessionDetailModal({
  session,
  onClose,
  onDelete,
}: SessionDetailModalProps) {
  const { colors } = useTheme();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!session) return null;

  const typeLabel =
    session.sessionType === 'focus'
      ? 'Focus Session'
      : session.sessionType === 'short_break'
      ? 'Short Break'
      : 'Long Break';

  const statusColor =
    session.status === 'completed'
      ? colors.success
      : session.status === 'interrupted'
      ? colors.warning
      : colors.danger;

  const statusBg =
    session.status === 'completed'
      ? colors.successSoft
      : session.status === 'interrupted'
      ? colors.warningSoft
      : colors.dangerSoft;

  const statusLabel =
    session.status === 'completed'
      ? 'Completed'
      : session.status === 'interrupted'
      ? 'Interrupted'
      : 'Incomplete';

  return (
    <Modal visible={Boolean(session)} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: colors.elevatedCard, borderColor: colors.border },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Session Details
            </Text>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.body}>
            {session.title ? (
              <View style={styles.row}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Title</Text>
                <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>
                  {session.title}
                </Text>
              </View>
            ) : null}

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Type</Text>
              <Text style={[styles.value, { color: colors.textPrimary }]}>{typeLabel}</Text>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Subject</Text>
              <View style={styles.subjectWrap}>
                {session.subjectColorSnapshot ? (
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: session.subjectColorSnapshot },
                    ]}
                  />
                ) : null}
                <Text style={[styles.value, { color: colors.textPrimary }]}>
                  {session.subjectNameSnapshot ?? 'Unassigned'}
                </Text>
              </View>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Date</Text>
              <Text style={[styles.value, { color: colors.textPrimary }]}>
                {formatDateLabel(session.startTime)}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Time</Text>
              <Text style={[styles.value, { color: colors.textPrimary }]}>
                {formatTimeOfDay(session.startTime)} – {formatTimeOfDay(session.endTime)}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Duration</Text>
              <Text style={[styles.value, { color: colors.textPrimary }]}>
                {formatDuration(session.durationSeconds)}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Status</Text>
              <View style={[styles.badge, { backgroundColor: statusBg }]}>
                <Text style={[styles.badgeText, { color: statusColor }]}>
                  {statusLabel}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => setConfirmOpen(true)}
            style={({ pressed }) => [
              styles.deleteButton,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Trash2 size={15} color={colors.danger} />
            <Text style={[styles.deleteText, { color: colors.danger }]}>
              Delete Session Record
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>

      <ConfirmModal
        visible={confirmOpen}
        title="Delete Session"
        message="Remove this study session record? Analytics will be recalculated."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          setConfirmOpen(false);
          await onDelete(session.id);
          onClose();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  value: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  subjectWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 18,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
  },
  deleteText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
