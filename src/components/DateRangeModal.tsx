import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { GlassSheet } from '@/components/GlassSheet';
import { useTheme } from '@/theme/ThemeContext';
import { addDays, getStartOfLocalDay } from '@/utils/date';

interface DateRangeModalProps {
  visible: boolean;
  startMs: number;
  endMs: number;
  onApply: (startMs: number, endMs: number) => void;
  onClose: () => void;
}

function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function DateRangeModal({
  visible,
  startMs,
  endMs,
  onApply,
  onClose,
}: DateRangeModalProps) {
  const { colors } = useTheme();
  const [draftStart, setDraftStart] = useState(startMs);
  const [draftEnd, setDraftEnd] = useState(endMs);

  useEffect(() => {
    if (visible) {
      setDraftStart(getStartOfLocalDay(startMs));
      setDraftEnd(getStartOfLocalDay(endMs));
    }
  }, [visible, startMs, endMs]);

  const applyPreset = (days: number) => {
    const today = getStartOfLocalDay(Date.now());
    setDraftEnd(today);
    setDraftStart(getStartOfLocalDay(addDays(today, -(days - 1))));
  };

  const shiftStart = (delta: number) => {
    const next = getStartOfLocalDay(addDays(draftStart, delta));
    if (next <= draftEnd) setDraftStart(next);
  };

  const shiftEnd = (delta: number) => {
    const today = getStartOfLocalDay(Date.now());
    const next = getStartOfLocalDay(addDays(draftEnd, delta));
    if (next >= draftStart && next <= today) setDraftEnd(next);
  };

  return (
    <GlassSheet
      visible={visible}
      onClose={onClose}
      variant="sheet"
      showHandle
      contentStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        Custom date range
      </Text>

      <View style={styles.presets}>
        {[
          { label: 'Last 3d', days: 3 },
          { label: 'Last 14d', days: 14 },
          { label: 'Last 30d', days: 30 },
        ].map((p) => (
          <Pressable
            key={p.days}
            onPress={() => applyPreset(p.days)}
            style={({ pressed }) => [
              styles.presetPill,
              {
                backgroundColor: colors.elevatedCard,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Text style={[styles.presetText, { color: colors.textPrimary }]}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View
        style={[
          styles.rangeCard,
          {
            backgroundColor: colors.isDark
              ? 'rgba(255,255,255,0.05)'
              : 'rgba(20,25,31,0.04)',
          },
        ]}
      >
        <View style={styles.dateRow}>
          <Text style={[styles.dateLabel, { color: colors.textSecondary }]}>Start</Text>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => shiftStart(-1)}
              accessibilityLabel="Previous start day"
              style={[styles.stepBtn, { backgroundColor: colors.elevatedCard }]}
            >
              <Minus size={15} color={colors.textPrimary} />
            </Pressable>
            <Text style={[styles.dateValue, { color: colors.textPrimary }]}>
              {formatShortDate(draftStart)}
            </Text>
            <Pressable
              onPress={() => shiftStart(1)}
              accessibilityLabel="Next start day"
              style={[styles.stepBtn, { backgroundColor: colors.elevatedCard }]}
            >
              <Plus size={15} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.divider }]} />

        <View style={styles.dateRow}>
          <Text style={[styles.dateLabel, { color: colors.textSecondary }]}>End</Text>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => shiftEnd(-1)}
              accessibilityLabel="Previous end day"
              style={[styles.stepBtn, { backgroundColor: colors.elevatedCard }]}
            >
              <Minus size={15} color={colors.textPrimary} />
            </Pressable>
            <Text style={[styles.dateValue, { color: colors.textPrimary }]}>
              {formatShortDate(draftEnd)}
            </Text>
            <Pressable
              onPress={() => shiftEnd(1)}
              accessibilityLabel="Next end day"
              style={[styles.stepBtn, { backgroundColor: colors.elevatedCard }]}
            >
              <Plus size={15} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => {
          onApply(draftStart, draftEnd + 86399999);
          onClose();
        }}
        style={({ pressed }) => [
          styles.applyBtn,
          {
            backgroundColor: colors.accent,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Text style={[styles.applyText, { color: colors.accentText }]}>
          Apply range
        </Text>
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
  title: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.2,
  },
  presets: {
    flexDirection: 'row',
    gap: 8,
  },
  presetPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  rangeCard: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dateRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateValue: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    minWidth: 112,
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  applyBtn: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
