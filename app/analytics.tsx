import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Clock, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusBarChart } from '@/components/AnalyticsCharts';
import { SessionDetailModal } from '@/components/SessionDetailModal';
import { useApp } from '@/context/AppContext';
import { getContrastTextColor } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { StudySession, SubjectStat, Timeframe } from '@/types';
import {
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  computeYearlyAnalytics,
  filterSessionsByTimeframe,
} from '@/utils/analytics';
import {
  addDays,
  formatDateLabel,
  formatDuration,
  formatHoursDecimal,
  formatTimeOfDay,
  getStartOfLocalDay,
} from '@/utils/date';

const TIMEFRAMES: Array<{ key: Timeframe; label: string }> = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

type DateFilter = 'all' | 'today' | '7d' | '30d';

const DATE_FILTERS: Array<{ key: DateFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
];

export default function AnalyticsAndHistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const accentTextColor = getContrastTextColor(colors.accent);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { sessions, subjects, settings, todayGoal, removeSession } = useApp();

  const [sectionTab, setSectionTab] = useState<'analytics' | 'history'>('analytics');
  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [selectedSubjectStat, setSelectedSubjectStat] = useState<SubjectStat | null>(null);

  // History state
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);

  const today = useMemo(() => computeTodayOverview(sessions), [sessions]);
  const weekly = useMemo(
    () => computeWeeklyAnalytics(sessions, settings.weekStartDay),
    [sessions, settings.weekStartDay]
  );
  const monthly = useMemo(() => computeMonthlyAnalytics(sessions), [sessions]);
  const yearly = useMemo(() => computeYearlyAnalytics(sessions), [sessions]);

  const timeframeSessions = useMemo(
    () => filterSessionsByTimeframe(sessions, timeframe, settings.weekStartDay),
    [sessions, timeframe, settings.weekStartDay]
  );

  const subjectStats = useMemo(
    () => computeSubjectStats(timeframeSessions, subjects),
    [timeframeSessions, subjects]
  );

  const studiedSubjects = useMemo(
    () => subjectStats.filter((s) => s.totalSeconds > 0),
    [subjectStats]
  );

  const allTimeSubjectStats = useMemo(
    () => computeSubjectStats(sessions, subjects),
    [sessions, subjects]
  );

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
        const subjectName = (s.subjectNameSnapshot ?? 'Untagged').toLowerCase();
        const titleStr = (s.title ?? '').toLowerCase();
        const typeStr = s.sessionType.replace('_', ' ').toLowerCase();
        const statusStr = s.status.toLowerCase();
        const dateStr = formatDateLabel(s.startTime).toLowerCase();
        if (
          !subjectName.includes(q) &&
          !titleStr.includes(q) &&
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

  const goalTarget = Math.max(60, todayGoal.targetSeconds);
  const goalRemaining = Math.max(0, goalTarget - today.totalFocusSeconds);
  const goalPct = Math.min(100, Math.round((today.totalFocusSeconds / goalTarget) * 100));
  const chartWidth = Math.min(width - 64, 480);

  const renderHistoryItem = ({ item }: { item: StudySession }) => {
    const isCompleted = item.status === 'completed';
    const isInterrupted = item.status === 'interrupted';
    const statusColor = isCompleted
      ? colors.success
      : isInterrupted
      ? colors.warning
      : colors.danger;

    const typeLabel =
      item.sessionType === 'focus'
        ? 'Focus'
        : item.sessionType === 'short_break'
        ? 'Short Break'
        : 'Long Break';

    const heading =
      item.title ||
      (item.sessionType === 'focus'
        ? item.subjectNameSnapshot ?? 'Untagged'
        : typeLabel);

    return (
      <Pressable
        onPress={() => setActiveSession(item)}
        style={({ pressed }) => [
          styles.sessionRow,
          {
            borderBottomColor: colors.border,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <View style={styles.sessionTop}>
          <Text
            style={[styles.sessionTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {heading}
          </Text>
          <Text style={[styles.statusLabel, { color: statusColor }]}>
            {isCompleted ? 'Completed' : isInterrupted ? 'Stopped' : 'Incomplete'}
          </Text>
        </View>
        <View style={styles.sessionBottom}>
          <Text style={[styles.sessionMeta, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.title && item.subjectNameSnapshot
              ? `${item.subjectNameSnapshot} · `
              : ''}
            {formatDateLabel(item.startTime)} · {formatTimeOfDay(item.startTime)} –{' '}
            {formatTimeOfDay(item.endTime)}
          </Text>
          <Text style={[styles.sessionDuration, { color: colors.textPrimary }]}>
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
        { backgroundColor: colors.background, paddingTop: insets.top + 8 },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Back to Focus"
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>
          Activity
        </Text>
      </View>

      {/* Merged Analytics / History Switcher */}
      <View style={[styles.topSegment, { backgroundColor: colors.card }]}>
        {(['analytics', 'history'] as const).map((tab) => {
          const active = sectionTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setSectionTab(tab)}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: active ? accentTextColor : colors.textSecondary,
                    fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                  },
                ]}
              >
                {tab === 'analytics' ? 'Analytics' : `History (${sessions.length})`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {sectionTab === 'analytics' ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Timeframe Switcher */}
          <View style={[styles.timeframeBar, { backgroundColor: colors.card }]}>
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.key;
              return (
                <Pressable
                  key={tf.key}
                  onPress={() => setTimeframe(tf.key)}
                  style={[
                    styles.tfBtn,
                    active && { backgroundColor: colors.elevatedCard },
                  ]}
                >
                  <Text
                    style={[
                      styles.tfText,
                      {
                        color: active ? colors.accent : colors.textSecondary,
                        fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                      },
                    ]}
                  >
                    {tf.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {timeframe === 'day' ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Today&apos;s overview
              </Text>
              <View style={styles.grid}>
                <View style={[styles.metricCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {today.totalFocusSeconds > 0
                      ? formatDuration(today.totalFocusSeconds)
                      : '0m'}
                  </Text>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                    Total focus time
                  </Text>
                </View>

                <View style={[styles.metricCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {today.completedFocusSessions}
                  </Text>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                    Completed sessions
                  </Text>
                </View>

                <View style={[styles.metricCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {today.averageSessionSeconds > 0
                      ? formatDuration(today.averageSessionSeconds)
                      : '0m'}
                  </Text>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                    Average session
                  </Text>
                </View>

                <View style={[styles.metricCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {today.totalBreakSeconds > 0
                      ? formatDuration(today.totalBreakSeconds)
                      : '0m'}
                  </Text>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                    Breaks
                  </Text>
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: colors.card, marginTop: 10 }]}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    Daily goal
                  </Text>
                  <Text style={[styles.cardBadge, { color: colors.accent }]}>
                    {goalPct}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.elevatedCard }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${goalPct}%`, backgroundColor: colors.accent },
                    ]}
                  />
                </View>
                <View style={styles.goalDetailsRow}>
                  <Text style={[styles.goalDetailText, { color: colors.textSecondary }]}>
                    Target: {formatDuration(goalTarget)}
                  </Text>
                  <Text style={[styles.goalDetailText, { color: colors.textSecondary }]}>
                    Remaining: {formatDuration(goalRemaining)}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {timeframe === 'week' ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Weekly focus
              </Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                <FocusBarChart buckets={weekly.buckets} width={chartWidth} />
                <View style={[styles.summaryStrip, { borderTopColor: colors.border }]}>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {formatHoursDecimal(weekly.totalFocusSeconds)}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Total weekly
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {weekly.mostProductiveDayLabel ?? '—'}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Best day
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {weekly.dailyAverageSeconds > 0
                        ? formatDuration(weekly.dailyAverageSeconds)
                        : '0m'}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Daily average
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {timeframe === 'month' ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Monthly focus
              </Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                <FocusBarChart buckets={monthly.buckets} width={chartWidth} />
                <View style={[styles.summaryStrip, { borderTopColor: colors.border }]}>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {formatHoursDecimal(monthly.totalFocusSeconds)}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Total month
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {monthly.completedSessions}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Sessions
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {monthly.consistencyPercent}%
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Consistency
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {timeframe === 'year' ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Yearly focus
              </Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                <FocusBarChart buckets={yearly.buckets} width={chartWidth} />
                <View style={[styles.summaryStrip, { borderTopColor: colors.border }]}>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {formatHoursDecimal(yearly.totalFocusSeconds)}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Total year
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {yearly.mostProductiveMonthLabel ?? '—'}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Top month
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {formatHoursDecimal(yearly.monthlyAverageSeconds)}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Monthly average
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {/* Subject Breakdown */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Subject breakdown
            </Text>
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              {studiedSubjects.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Complete a focus session to see subject analytics for this period.
                </Text>
              ) : (
                <View style={styles.subjectBarsList}>
                  {studiedSubjects.map((st, idx) => {
                    const allTime = allTimeSubjectStats.find(
                      (a) => a.name === st.name && a.subjectId === st.subjectId
                    );
                    const isLast = idx === studiedSubjects.length - 1;
                    return (
                      <Pressable
                        key={`${st.subjectId ?? st.name}`}
                        onPress={() => setSelectedSubjectStat(allTime ?? st)}
                        style={({ pressed }) => [
                          styles.subjectBarRow,
                          !isLast && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.border,
                            paddingBottom: 12,
                          },
                          { opacity: pressed ? 0.7 : 1 },
                        ]}
                      >
                        <View style={styles.subjectBarHeader}>
                          <Text
                            style={[styles.subjectName, { color: colors.textPrimary }]}
                            numberOfLines={1}
                          >
                            {st.name}
                          </Text>
                          <Text
                            style={[styles.subjectTime, { color: colors.textSecondary }]}
                          >
                            {formatDuration(st.totalSeconds)} ({st.percentage}%)
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.subjectTrack,
                            { backgroundColor: colors.elevatedCard },
                          ]}
                        >
                          <View
                            style={[
                              styles.subjectFill,
                              {
                                width: `${Math.max(3, st.percentage)}%`,
                                backgroundColor: colors.accent,
                              },
                            ]}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          <View style={{ height: 28 }} />
        </ScrollView>
      ) : (
        <View style={styles.historyContainer}>
          {/* Search Bar */}
          <View style={[styles.searchBox, { backgroundColor: colors.card }]}>
            <Search size={16} color={colors.textSecondary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search title, tag, status, or date"
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X size={16} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          {/* Date Filters (one single row) */}
          <View style={styles.dateFilterRow}>
            {DATE_FILTERS.map((df) => {
              const active = dateFilter === df.key;
              return (
                <Pressable
                  key={df.key}
                  onPress={() => setDateFilter(df.key)}
                  style={[
                    styles.dateFilterTab,
                    {
                      backgroundColor: active ? colors.accent : colors.card,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      {
                        color: active ? accentTextColor : colors.textSecondary,
                        fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {df.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Tag Chips (one horizontally scrolling row) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tagScroll}
            contentContainerStyle={styles.tagScrollContent}
          >
            <Pressable
              onPress={() => setSubjectFilter('all')}
              style={[
                styles.filterTab,
                {
                  backgroundColor:
                    subjectFilter === 'all' ? colors.accent : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  {
                    color: subjectFilter === 'all' ? accentTextColor : colors.textSecondary,
                    fontFamily:
                      subjectFilter === 'all' ? 'Inter_600SemiBold' : 'Inter_500Medium',
                  },
                ]}
              >
                All tags
              </Text>
            </Pressable>

            {subjects.map((subj) => {
              const active = subjectFilter === subj.id;
              return (
                <Pressable
                  key={subj.id}
                  onPress={() => setSubjectFilter(active ? 'all' : subj.id)}
                  style={[
                    styles.filterTab,
                    {
                      backgroundColor: active ? colors.accent : colors.card,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      {
                        color: active ? accentTextColor : colors.textSecondary,
                        fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {subj.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.countLabel, { color: colors.textSecondary }]}>
            {filteredSessions.length}{' '}
            {filteredSessions.length === 1 ? 'record' : 'records'}
          </Text>

          <FlatList
            data={filteredSessions}
            keyExtractor={(item) => item.id}
            renderItem={renderHistoryItem}
            style={[styles.historyList, { backgroundColor: colors.card }]}
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Clock size={28} color={colors.textSecondary} strokeWidth={1.5} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  {sessions.length === 0
                    ? 'No study sessions yet'
                    : 'No matching sessions'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  {sessions.length === 0
                    ? 'Start a focus session to record your study history.'
                    : 'Try adjusting your date, tag, or search filters.'}
                </Text>
                {sessions.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      setDateFilter('all');
                      setSubjectFilter('all');
                      setSearchQuery('');
                    }}
                    style={[styles.clearFiltersBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text style={[styles.clearFiltersText, { color: accentTextColor }]}>
                      Clear filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />
        </View>
      )}

      {/* Individual Subject Analytics Modal */}
      <Modal
        visible={selectedSubjectStat !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSubjectStat(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSelectedSubjectStat(null)}
        >
          <Pressable
            style={[styles.modalDialog, { backgroundColor: colors.card }]}
            onPress={(e) => e.stopPropagation()}
          >
            {selectedSubjectStat ? (
              <>
                <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                    {selectedSubjectStat.name}
                  </Text>
                  <Pressable
                    onPress={() => setSelectedSubjectStat(null)}
                    style={styles.closeBtn}
                  >
                    <X size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                      Total focused time
                    </Text>
                    <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                      {formatDuration(selectedSubjectStat.totalSeconds)}
                    </Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                      Completed sessions
                    </Text>
                    <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                      {selectedSubjectStat.completedSessions}
                    </Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                      Share of study time
                    </Text>
                    <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                      {selectedSubjectStat.percentage}%
                    </Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                      Last studied
                    </Text>
                    <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                      {selectedSubjectStat.lastStudiedAt
                        ? formatDateLabel(selectedSubjectStat.lastStudiedAt)
                        : 'Never'}
                    </Text>
                  </View>
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.3,
  },
  topSegment: {
    flexDirection: 'row',
    marginHorizontal: 20,
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  timeframeBar: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    marginBottom: 18,
  },
  tfBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tfText: {
    fontSize: 13,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48.4%',
    borderRadius: 12,
    padding: 14,
  },
  metricValue: {
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
  },
  card: {
    borderRadius: 12,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  cardBadge: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  goalDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  goalDetailText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  summaryStrip: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    marginTop: 10,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryVal: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  summaryLbl: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 3,
    textAlign: 'center',
  },
  subjectBarsList: {
    gap: 12,
  },
  subjectBarRow: {
    gap: 8,
  },
  subjectBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subjectName: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  subjectTime: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    fontVariant: ['tabular-nums'],
  },
  subjectTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  subjectFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 19,
  },
  historyContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    minHeight: 44,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 8,
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  dateFilterTab: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagScroll: {
    flexGrow: 0,
    marginBottom: 8,
  },
  tagScrollContent: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  filterTab: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabText: {
    fontSize: 13,
  },
  countLabel: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
    marginBottom: 8,
  },
  historyList: {
    flex: 1,
    borderRadius: 12,
    marginBottom: 20,
  },
  sessionRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sessionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  statusLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  sessionBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionMeta: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    flex: 1,
  },
  sessionDuration: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  clearFiltersBtn: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFiltersText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 18,
    gap: 12,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalLabel: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  modalValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
