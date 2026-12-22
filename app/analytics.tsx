import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Sparkles, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusBarChart } from '@/components/AnalyticsCharts';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { SubjectStat, Timeframe } from '@/types';
import {
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  computeYearlyAnalytics,
  filterSessionsByTimeframe,
  generateProductivityInsights,
} from '@/utils/analytics';
import {
  formatDateLabel,
  formatDuration,
  formatHoursDecimal,
} from '@/utils/date';

const TIMEFRAMES: Array<{ key: Timeframe; label: string }> = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

export default function AnalyticsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { sessions, subjects, settings, todayGoal } = useApp();

  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [selectedSubjectStat, setSelectedSubjectStat] = useState<SubjectStat | null>(null);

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

  const insights = useMemo(
    () => generateProductivityInsights(sessions, subjects, settings.weekStartDay),
    [sessions, subjects, settings.weekStartDay]
  );

  const goalTarget = Math.max(60, todayGoal.targetSeconds);
  const goalRemaining = Math.max(0, goalTarget - today.totalFocusSeconds);
  const goalPct = Math.min(100, Math.round((today.totalFocusSeconds / goalTarget) * 100));

  const chartWidth = Math.min(width - 64, 480);

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={[styles.headerRow, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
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
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>
          Analytics
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Timeframe Switcher */}
        <View
          style={[
            styles.segmentBar,
            {
              backgroundColor: colors.secondaryBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf.key;
            return (
              <Pressable
                key={tf.key}
                onPress={() => setTimeframe(tf.key)}
                style={[
                  styles.segmentPill,
                  active && {
                    backgroundColor: colors.elevatedCard,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: active ? colors.textPrimary : colors.textSecondary,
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

        {/* Day / Today's Overview */}
        {timeframe === 'day' ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              Today&apos;s Overview
            </Text>
            <View style={styles.grid}>
              <View
                style={[
                  styles.metricCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {today.totalFocusSeconds > 0
                    ? formatDuration(today.totalFocusSeconds)
                    : '0m'}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Total focus time
                </Text>
              </View>

              <View
                style={[
                  styles.metricCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {today.completedFocusSessions}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Completed sessions
                </Text>
              </View>

              <View
                style={[
                  styles.metricCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {today.averageSessionSeconds > 0
                    ? formatDuration(today.averageSessionSeconds)
                    : '0m'}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Avg session
                </Text>
              </View>

              <View
                style={[
                  styles.metricCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {today.totalBreakSeconds > 0
                    ? formatDuration(today.totalBreakSeconds)
                    : '0m'}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Total breaks
                </Text>
              </View>
            </View>

            {/* Daily Goal Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border, marginTop: 10 },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                  Daily Goal Progress
                </Text>
                <Text
                  style={[
                    styles.cardBadge,
                    { color: goalPct >= 100 ? colors.success : colors.accent },
                  ]}
                >
                  {goalPct}%
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: colors.elevatedCard }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${goalPct}%`,
                      backgroundColor: goalPct >= 100 ? colors.success : colors.accent,
                    },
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

        {/* Weekly Analytics */}
        {timeframe === 'week' ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              Weekly Focus
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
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
                    Daily avg
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}

        {/* Monthly Analytics */}
        {timeframe === 'month' ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              Monthly Focus
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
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
                    Consistency ({monthly.activeDays}/{monthly.daysElapsed}d)
                  </Text>
                </View>
              </View>
              <View style={[styles.comparisonRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.comparisonText, { color: colors.textSecondary }]}>
                  vs. previous month:{' '}
                  <Text style={{ color: colors.textPrimary, fontFamily: 'Inter_500Medium' }}>
                    {monthly.comparisonPercent === null
                      ? 'No prior month data'
                      : `${monthly.comparisonPercent >= 0 ? '+' : ''}${
                          monthly.comparisonPercent
                        }%`}
                  </Text>
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Yearly Analytics */}
        {timeframe === 'year' ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              Yearly Focus
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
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
                    Monthly avg
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}

        {/* Subject Analytics */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Subject Breakdown
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {studiedSubjects.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Complete a focus session to see subject analytics for this period.
              </Text>
            ) : (
              <>
                <View style={styles.subjectHighlights}>
                  <View style={styles.highlightItem}>
                    <Text style={[styles.highlightLabel, { color: colors.textMuted }]}>
                      Most studied
                    </Text>
                    <Text
                      style={[styles.highlightValue, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {studiedSubjects[0].name}
                    </Text>
                  </View>
                  <View style={styles.highlightItem}>
                    <Text style={[styles.highlightLabel, { color: colors.textMuted }]}>
                      Least studied
                    </Text>
                    <Text
                      style={[styles.highlightValue, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {studiedSubjects[studiedSubjects.length - 1].name}
                    </Text>
                  </View>
                </View>

                <View style={styles.subjectBarsList}>
                  {studiedSubjects.map((st) => {
                    const allTime = allTimeSubjectStats.find(
                      (a) => a.name === st.name && a.subjectId === st.subjectId
                    );
                    return (
                      <Pressable
                        key={`${st.subjectId ?? st.name}`}
                        onPress={() => setSelectedSubjectStat(allTime ?? st)}
                        style={({ pressed }) => [
                          styles.subjectBarRow,
                          { opacity: pressed ? 0.75 : 1 },
                        ]}
                      >
                        <View style={styles.subjectBarHeader}>
                          <View style={styles.subjectNameWrap}>
                            <View
                              style={[styles.dot, { backgroundColor: st.color }]}
                            />
                            <Text
                              style={[styles.subjectName, { color: colors.textPrimary }]}
                              numberOfLines={1}
                            >
                              {st.name}
                            </Text>
                          </View>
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
                                backgroundColor: st.color,
                              },
                            ]}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        </View>

        {/* Productivity Insights */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Productivity Insights
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {insights.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Not enough session data yet. Complete at least two focus sessions to
                unlock data-driven insights.
              </Text>
            ) : (
              <View style={styles.insightsList}>
                {insights.map((ins) => (
                  <View key={ins.id} style={styles.insightRow}>
                    <Sparkles size={14} color={colors.accent} />
                    <Text style={[styles.insightText, { color: colors.textPrimary }]}>
                      {ins.text}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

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
            style={[
              styles.modalDialog,
              { backgroundColor: colors.elevatedCard, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {selectedSubjectStat ? (
              <>
                <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                  <View style={styles.subjectNameWrap}>
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: selectedSubjectStat.color },
                      ]}
                    />
                    <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                      {selectedSubjectStat.name}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSelectedSubjectStat(null)}
                    style={[styles.closeBtn, { backgroundColor: colors.card }]}
                  >
                    <X size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                      Total focused time (all time)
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
                      Share of total study time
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 4,
    marginBottom: 18,
  },
  segmentPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 7,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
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
    borderWidth: 1,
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
    borderWidth: 1,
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
    borderTopWidth: 1,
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
  comparisonRow: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 12,
    alignItems: 'center',
  },
  comparisonText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  subjectHighlights: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  highlightItem: {
    flex: 1,
  },
  highlightLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginBottom: 2,
  },
  highlightValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  subjectBarsList: {
    gap: 12,
  },
  subjectBarRow: {
    gap: 6,
  },
  subjectBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subjectNameWrap: {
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
  subjectName: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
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
  insightsList: {
    gap: 10,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  insightText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    flex: 1,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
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
