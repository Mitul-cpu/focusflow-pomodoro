import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Clock, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SessionDetailModal } from '@/components/SessionDetailModal';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { StudySession } from '@/types';
import {
  addDays,
  formatDateLabel,
  formatDuration,
  formatTimeOfDay,
  getStartOfLocalDay,
} from '@/utils/date';

type DateFilter = 'all' | 'today' | '7d' | '30d';

const DATE_FILTERS: Array<{ key: DateFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
];

export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { sessions, subjects, removeSession } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);

  const filteredSessions = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return sessions.filter((s) => {
      if (dateFilter === 'today') {
        if (s.startTime < getStartOfLocalDay(now)) return false;
      } else if (dateFilter === '7d') {
        if (s.startTime < getStartOfLocalDay(addDays(now, -6))) return false;
      } else if (dateFilter === '30d') {
        if (s.startTime < getStartOfLocalDay(addDays(now, -29))) return false;
      }

      if (subjectFilter !== 'all') {
        if (s.subjectId !== subjectFilter) return false;
      }

      if (q) {
        const subjectName = (s.subjectNameSnapshot ?? 'Unassigned').toLowerCase();
        const typeStr = s.sessionType.replace('_', ' ').toLowerCase();
        const statusStr = s.status.toLowerCase();
        const dateStr = formatDateLabel(s.startTime).toLowerCase();
        if (
          !subjectName.includes(q) &&
          !typeStr.includes(q) &&
          !statusStr.includes(q) &&
          !dateStr.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [sessions, dateFilter, subjectFilter, searchQuery]);

  const renderItem = ({ item }: { item: StudySession }) => {
    const isCompleted = item.status === 'completed';
    const isInterrupted = item.status === 'interrupted';
    const statusColor = isCompleted
      ? colors.success
      : isInterrupted
      ? colors.warning
      : colors.danger;
    const statusBg = isCompleted
      ? colors.successSoft
      : isInterrupted
      ? colors.warningSoft
      : colors.dangerSoft;

    const typeLabel =
      item.sessionType === 'focus'
        ? 'Focus'
        : item.sessionType === 'short_break'
        ? 'Short Break'
        : 'Long Break';

    return (
      <Pressable
        onPress={() => setActiveSession(item)}
        style={({ pressed }) => [
          styles.sessionCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={styles.cardTop}>
          <View style={styles.subjectRow}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    item.subjectColorSnapshot ?? colors.textMuted,
                },
              ]}
            />
            <Text
              style={[styles.subjectTitle, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {item.sessionType === 'focus'
                ? item.subjectNameSnapshot ?? 'Unassigned'
                : typeLabel}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {isCompleted ? 'Completed' : isInterrupted ? 'Interrupted' : 'Incomplete'}
            </Text>
          </View>
        </View>

        <View style={styles.cardBottom}>
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            {formatDateLabel(item.startTime)} · {formatTimeOfDay(item.startTime)} –{' '}
            {formatTimeOfDay(item.endTime)}
          </Text>
          <Text style={[styles.durationText, { color: colors.textPrimary }]}>
            {formatDuration(item.durationSeconds)}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            onPress={() => router.back()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.title, { color: colors.textPrimary }]}>History</Text>
        </View>
        <Text style={[styles.countText, { color: colors.textSecondary }]}>
          {filteredSessions.length}{' '}
          {filteredSessions.length === 1 ? 'record' : 'records'}
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Search size={16} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search subject, status, date..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <X size={15} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Date Filter */}
      <View style={styles.filterGroup}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {DATE_FILTERS.map((df) => {
            const active = dateFilter === df.key;
            return (
              <Pressable
                key={df.key}
                onPress={() => setDateFilter(df.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.accentSoft : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {df.label}
                </Text>
              </Pressable>
            );
          })}

          <View style={[styles.chipDivider, { backgroundColor: colors.border }]} />

          <Pressable
            onPress={() => setSubjectFilter('all')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  subjectFilter === 'all' ? colors.elevatedCard : colors.card,
                borderColor:
                  subjectFilter === 'all' ? colors.textMuted : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    subjectFilter === 'all'
                      ? colors.textPrimary
                      : colors.textSecondary,
                },
              ]}
            >
              All Subjects
            </Text>
          </Pressable>

          {subjects.map((subj) => {
            const active = subjectFilter === subj.id;
            return (
              <Pressable
                key={subj.id}
                onPress={() => setSubjectFilter(active ? 'all' : subj.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.elevatedCard : colors.card,
                    borderColor: active ? subj.color : colors.border,
                  },
                ]}
              >
                <View style={[styles.smallDot, { backgroundColor: subj.color }]} />
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.textPrimary : colors.textSecondary },
                  ]}
                >
                  {subj.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredSessions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Clock size={32} color={colors.textMuted} strokeWidth={1.5} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No study sessions yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {sessions.length === 0
                ? 'Start a focus session from the Focus tab to build your history.'
                : 'No sessions match your current filters.'}
            </Text>
          </View>
        }
      />

      <SessionDetailModal
        session={activeSession}
        onClose={() => setActiveSession(null)}
        onDelete={removeSession}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.3,
  },
  countText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  searchWrap: {
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    padding: 0,
  },
  filterGroup: {
    marginBottom: 10,
  },
  chipRow: {
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  chipDivider: {
    width: 1,
    height: 18,
    marginHorizontal: 2,
  },
  smallDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 8,
    flexGrow: 1,
  },
  sessionCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subjectTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  durationText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
});
