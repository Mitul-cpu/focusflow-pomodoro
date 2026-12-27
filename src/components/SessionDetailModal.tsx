import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, Clock, Coffee, Timer, Trash2 } from 'lucide-react-native';
import { GlassSheet } from '@/components/GlassSheet';
import { useTheme } from '@/theme/ThemeContext';
import { StudySession } from '@/types';
import { formatDateLabel, formatDuration, formatTimeOfDay } from '@/utils/date';

interface SessionDetailModalProps {
  session: StudySession | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
}

/**
 * Appointment-style frosted glass session details card:
 * Icon tile, title, tag, date, time, duration, status chip ("Stopped" for non-completed), and Delete pill.
 * Deleting closes the card and triggers the 5-second Undo toast from AppContext.
 */
export function SessionDetailModal({
  session,
  onClose,
  onDelete,
}: SessionDetailModalProps) {
  const { colors } = useTheme();

  if (!session) return null;

  const isCompleted = session.status === 'completed';
  const isBreak =
    session.sessionType === 'short_break' || session.sessionType === 'long_break';

  const typeLabel =
    session.sessionType === 'focus'
      ? 'Focus Session'
      : session.sessionType === 'short_break'
      ? 'Short Break'
      : 'Long Break';

  const heading =
    session.title?.trim() ||
    (session.sessionType === 'focus'
      ? session.subjectNameSnapshot ?? 'Untagged'
      : typeLabel);

  const statusColor = isCompleted ? colors.success : colors.warning;
  const statusBg = isCompleted ? colors.successSoft : colors.warningSoft;
  const statusLabel = isCompleted ? 'Completed' : 'Stopped';

  const IconComponent = isBreak ? Coffee : Timer;
  const tagColor = session.subjectColorSnapshot ?? colors.accent;

  return (
    <GlassSheet
      visible={Boolean(session)}
      onClose={onClose}
      variant="dialog"
      showHandle
      contentStyle={styles.content}
    >
      {/* Appointment-style header */}
      <View style={styles.header}>
        <View style={[styles.iconTile, { backgroundColor: colors.accentSoft }]}>
          <IconComponent size={22} strokeWidth={1.9} color={colors.accentOnBg} />
        </View>
        <View style={styles.headerText}>
          <Text
            style={[styles.title, { color: colors.textPrimary }]}
            numberOfLines={2}
          >
            {heading}
          </Text>
          <View style={styles.tagRow}>
            <View style={[styles.tagDot, { backgroundColor: tagColor }]} />
            <Text style={[styles.tagLabel, { color: colors.textSecondary }]} numberOfLines={1}>
              {session.subjectNameSnapshot ?? 'Untagged'}
            </Text>
          </View>
        </View>
        <View style={[styles.statusChip, { backgroundColor: statusBg }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      {/* Details block */}
      <View
        style={[
          styles.infoCard,
          {
            backgroundColor: colors.isDark
              ? 'rgba(255,255,255,0.05)'
              : 'rgba(20,25,31,0.04)',
          },
        ]}
      >
        <View style={styles.infoRow}>
          <Calendar size={16} strokeWidth={1.8} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Date</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            {formatDateLabel(session.startTime)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.divider }]} />

        <View style={styles.infoRow}>
          <Clock size={16} strokeWidth={1.8} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Time</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            {formatTimeOfDay(session.startTime)} – {formatTimeOfDay(session.endTime)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.divider }]} />

        <View style={styles.infoRow}>
          <Timer size={16} strokeWidth={1.8} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
            Duration
          </Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            {formatDuration(session.durationSeconds)}
          </Text>
        </View>
      </View>

      {/* Pill Delete button (triggers 5-second Undo toast) */}
      <Pressable
        onPress={async () => {
          const id = session.id;
          onClose();
          await onDelete(id);
        }}
        accessibilityRole="button"
        accessibilityLabel="Delete session"
        style={({ pressed }) => [
          styles.deleteBtn,
          {
            backgroundColor: colors.dangerSoft,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <Trash2 size={17} strokeWidth={1.9} color={colors.danger} />
        <Text style={[styles.deleteText, { color: colors.danger }]}>Delete</Text>
      </Pressable>
    </GlassSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.2,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tagLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    flexShrink: 1,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  infoCard: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  infoRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  deleteBtn: {
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
