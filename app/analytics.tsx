import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  LayoutChangeEvent,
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
import { CircularProgress } from '@/components/CircularProgress';
import { DateRangeModal } from '@/components/DateRangeModal';
import { GlassSheet } from '@/components/GlassSheet';
import { SessionDetailModal } from '@/components/SessionDetailModal';
import { useApp } from '@/context/AppContext';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';
import { ChartBucket, ChartType, StudySession, SubjectStat, Timeframe } from '@/types';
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
  getLocalDateKey,
  getStartOfLocalDay,
} from '@/utils/date';

const TIMEFRAMES: Array<{ key: Timeframe; label: string }> = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'custom', label: 'Custom' },
];

const CHART_TYPES: Array<{ key: ChartType; label: string }> = [
  { key: 'bar', label: 'Bar' },
  { key: 'line', label: 'Line' },
  { key: 'heatmap', label: 'Heatmap' },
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
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { sessions, subjects, settings, todayGoal, removeSession, updateAppSettings } =
    useApp();

  const [sectionTab, setSectionTab] = useState<'analytics' | 'history'>('analytics');
  const [tabBarWidth, setTabBarWidth] = useState(width - 40);
  const tabIndicatorX = useRef(new Animated.Value(0)).current;

  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customRange, setCustomRange] = useState<{ startMs: number; endMs: number }>(() => {
    const todayStart = getStartOfLocalDay(Date.now());
    return {
      startMs: getStartOfLocalDay(addDays(todayStart, -6)),
      endMs: todayStart + 86399999,
    };
  });
  const [selectedSubjectStat, setSelectedSubjectStat] = useState<SubjectStat | null>(null);

  // History state
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);

  const chartType: ChartType = settings.chartType ?? 'bar';

  useEffect(() => {
    const targetX = sectionTab === 'analytics' ? 0 : tabBarWidth / 2;
    if (reduceMotion) {
      tabIndicatorX.setValue(targetX);
      return;
    }
    Animated.spring(tabIndicatorX, {
      toValue: targetX,
      tension: 260,
      friction: 24,
      useNativeDriver: true,
    }).start();
  }, [sectionTab, tabBarWidth, tabIndicatorX, reduceMotion]);

  const today = useMemo(() => computeTodayOverview(sessions), [sessions]);
  const weekly = useMemo(
    () => computeWeeklyAnalytics(sessions, settings.weekStartDay),
    [sessions, settings.weekStartDay]
  );
  const monthly = useMemo(() => computeMonthlyAnalytics(sessions), [sessions]);
  const yearly = useMemo(() => computeYearlyAnalytics(sessions), [sessions]);

  const customAnalytics = useMemo(() => {
    const startDay = getStartOfLocalDay(customRange.startMs);
    const endDay = getStartOfLocalDay(customRange.endMs);
    const dayCount = Math.max(1, Math.min(90, Math.round((endDay - startDay) / 86400000) + 1));
    const buckets: ChartBucket[] = [];
    let totalFocusSeconds = 0;
    let totalSessions = 0;

    for (let i = 0; i < dayCount; i++) {
      const ds = getStartOfLocalDay(addDays(startDay, i));
      const de = ds + 86399999;
      const dayFocus = sessions.filter(
        (s) => s.sessionType === 'focus' && s.startTime >= ds && s.startTime <= de
      );
      const sec = dayFocus.reduce((acc, s) => acc + s.durationSeconds, 0);
      totalFocusSeconds += sec;
      totalSessions += dayFocus.length;
      const d = new Date(ds);
      const showLbl =
        dayCount <= 10 || i === 0 || i === dayCount - 1 || i % Math.ceil(dayCount / 6) === 0;
      buckets.push({
        label: showLbl ? `${d.getMonth() + 1}/${d.getDate()}` : '',
        dateKey: getLocalDateKey(ds),
        focusSeconds: sec,
        sessionsCount: dayFocus.length,
      });
    }

    return {
      buckets,
      totalFocusSeconds,
      totalSessions,
      dailyAverageSeconds: Math.round(totalFocusSeconds / dayCount),
    };
  }, [sessions, customRange]);

  const timeframeSessions = useMemo(() => {
    if (timeframe === 'custom') {
      return sessions.filter(
        (s) => s.startTime >= customRange.startMs && s.startTime <= customRange.endMs
      );
    }
    return filterSessionsByTimeframe(sessions, timeframe, settings.weekStartDay);
  }, [sessions, timeframe, customRange, settings.weekStartDay]);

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
        const statusStr = s.status === 'completed' ? 'completed' : 'stopped';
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
  const goalRatio = Math.min(1, today.totalFocusSeconds / goalTarget);
  const goalPct = Math.round(goalRatio * 100);
  const avgTarget = Math.max(60, settings.focusDurationMinutes * 60);
  const avgRatio = Math.min(1, today.averageSessionSeconds / avgTarget);
  const sessionsRatio = Math.min(1, today.completedFocusSessions / 4);
  const breaksRatio = Math.min(
    1,
    today.totalBreakSeconds / Math.max(1800, today.totalFocusSeconds * 0.25)
  );
  const chartWidth = Math.min(width - 72, 480);

  const cardSurface = {
    backgroundColor: colors.card,
    borderColor: colors.glassBorder,
    shadowColor: colors.shadowColor,
  };

  const renderChartSwitcher = () => (
    <View style={styles.chartTypeRow}>
      {CHART_TYPES.map((ct) => {
        const active = chartType === ct.key;
        return (
          <Pressable
            key={ct.key}
            onPress={() => void updateAppSettings({ chartType: ct.key })}
            style={[
              styles.chartTypeBtn,
              {
                backgroundColor: active ? colors.accentSoft : 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.chartTypeText,
                {
                  color: active ? colors.accentOnBg : colors.textSecondary,
                  fontFamily: active ? 'Inter_700Bold' : 'Inter_500Medium',
                },
              ]}
            >
              {ct.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const renderHistoryItem = ({ item }: { item: StudySession }) => {
    const isCompleted = item.status === 'completed';
    const statusColor = isCompleted ? colors.success : colors.warning;
    const statusBg = isCompleted ? colors.successSoft : colors.warningSoft;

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

    const tagColor = item.subjectColorSnapshot ?? colors.accentOnBg;

    return (
      <Pressable
        onPress={() => setActiveSession(item)}
        style={({ pressed }) => [
          styles.sessionRow,
          {
            borderBottomColor: colors.divider,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
        <View style={styles.sessionTop}>
          <View style={styles.sessionTitleWrap}>
            <View style={[styles.tagDot, { backgroundColor: tagColor }]} />
            <Text
              style={[styles.sessionTitle, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {heading}
            </Text>
          </View>
          <View style={[styles.statusChip, { backgroundColor: statusBg }]}>
            <Text style={[styles.statusLabel, { color: statusColor }]}>
              {isCompleted ? 'Completed' : 'Stopped'}
            </Text>
          </View>
        </View>
        <View style={styles.sessionBottom}>
          <Text
            style={[styles.sessionMeta, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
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
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Back to Focus"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.glassBorder,
              shadowColor: colors.shadowColor,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <ArrowLeft size={20} strokeWidth={1.9} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>
          Activity
        </Text>
      </View>

      {/* Modern text tabs with animated sliding underline indicator */}
      <View
        style={[styles.textTabsWrap, { borderBottomColor: colors.divider }]}
        onLayout={(e: LayoutChangeEvent) => setTabBarWidth(e.nativeEvent.layout.width)}
      >
        {(['analytics', 'history'] as const).map((tab) => {
          const active = sectionTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setSectionTab(tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={styles.textTabBtn}
            >
              <Text
                style={[
                  styles.textTabLabel,
                  {
                    color: active ? colors.textPrimary : colors.textSecondary,
                    fontFamily: active ? 'Inter_700Bold' : 'Inter_500Medium',
                  },
                ]}
              >
                {tab === 'analytics' ? 'Analytics' : `History (${sessions.length})`}
              </Text>
            </Pressable>
          );
        })}
        <Animated.View
          style={[
            styles.tabUnderline,
            {
              width: Math.max(40, tabBarWidth / 2 - 24),
              left: 12,
              backgroundColor: colors.accentOnBg,
              transform: [{ translateX: tabIndicatorX }],
            },
          ]}
        />
      </View>

      {sectionTab === 'analytics' ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(32, insets.bottom + 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Timeframe Switcher (includes Custom) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.timeframeRow}
          >
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.key;
              return (
                <Pressable
                  key={tf.key}
                  onPress={() => {
                    if (tf.key === 'custom') {
                      setTimeframe('custom');
                      setCustomModalOpen(true);
                    } else {
                      setTimeframe(tf.key);
                    }
                  }}
                  style={[
                    styles.tfPill,
                    {
                      backgroundColor: active ? colors.accent : colors.card,
                      borderColor: active ? colors.accent : colors.glassBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tfText,
                      {
                        color: active ? colors.accentText : colors.textSecondary,
                        fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                      },
                    ]}
                  >
                    {tf.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {timeframe === 'day' ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Today&apos;s overview
              </Text>
              <View style={styles.grid}>
                <View style={[styles.metricCard, cardSurface]}>
                  <CircularProgress
                    size={54}
                    strokeWidth={5}
                    progress={goalRatio}
                    trackColor={colors.elevatedCard}
                    progressColor={colors.accentOnBg}
                  >
                    <Text style={[styles.ringPct, { color: colors.textPrimary }]}>
                      {goalPct}%
                    </Text>
                  </CircularProgress>
                  <View style={styles.metricTextWrap}>
                    <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                      {today.totalFocusSeconds > 0
                        ? formatDuration(today.totalFocusSeconds)
                        : '0m'}
                    </Text>
                    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                      Focus time
                    </Text>
                  </View>
                </View>

                <View style={[styles.metricCard, cardSurface]}>
                  <CircularProgress
                    size={54}
                    strokeWidth={5}
                    progress={sessionsRatio}
                    trackColor={colors.elevatedCard}
                    progressColor={colors.success}
                  >
                    <Text style={[styles.ringPct, { color: colors.textPrimary }]}>
                      {today.completedFocusSessions}
                    </Text>
                  </CircularProgress>
                  <View style={styles.metricTextWrap}>
                    <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                      {today.completedFocusSessions}
                    </Text>
                    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                      Completed
                    </Text>
                  </View>
                </View>

                <View style={[styles.metricCard, cardSurface]}>
                  <CircularProgress
                    size={54}
                    strokeWidth={5}
                    progress={avgRatio}
                    trackColor={colors.elevatedCard}
                    progressColor={colors.accentOnBg}
                  >
                    <Text style={[styles.ringPct, { color: colors.textPrimary }]}>
                      {Math.round(avgRatio * 100)}%
                    </Text>
                  </CircularProgress>
                  <View style={styles.metricTextWrap}>
                    <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                      {today.averageSessionSeconds > 0
                        ? formatDuration(today.averageSessionSeconds)
                        : '0m'}
                    </Text>
                    <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                      Avg session
                    </Text>
                  </View>
                </View>

                <View style={[styles.metricCard, cardSurface]}>
                  <CircularProgress
                    size={54}
                    strokeWidth={5}
                    progress={breaksRatio}
                    trackColor={colors.elevatedCard}
                    progressColor={colors.warning}
                  >
                    <Text style={[styles.ringPct, { color: colors.textPrimary }]}>
                      {Math.round(breaksRatio * 100)}%
                    </Text>
                  </CircularProgress>
                  <View style={styles.metricTextWrap}>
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
              </View>

              <View style={[styles.card, cardSurface, { marginTop: 12 }]}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    Daily goal
                  </Text>
                  <Text style={[styles.cardBadge, { color: colors.accentOnBg }]}>
                    {goalPct}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.elevatedCard }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${goalPct}%`, backgroundColor: colors.accentOnBg },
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
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 0 }]}>
                  Weekly focus
                </Text>
                {renderChartSwitcher()}
              </View>
              <View style={[styles.card, cardSurface]}>
                <FocusBarChart
                  buckets={weekly.buckets}
                  chartType={chartType}
                  width={chartWidth}
                />
                <View style={[styles.summaryStrip, { borderTopColor: colors.divider }]}>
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
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 0 }]}>
                  Monthly focus
                </Text>
                {renderChartSwitcher()}
              </View>
              <View style={[styles.card, cardSurface]}>
                <FocusBarChart
                  buckets={monthly.buckets}
                  chartType={chartType}
                  width={chartWidth}
                />
                <View style={[styles.summaryStrip, { borderTopColor: colors.divider }]}>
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
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 0 }]}>
                  Yearly focus
                </Text>
                {renderChartSwitcher()}
              </View>
              <View style={[styles.card, cardSurface]}>
                <FocusBarChart
                  buckets={yearly.buckets}
                  chartType={chartType}
                  width={chartWidth}
                />
                <View style={[styles.summaryStrip, { borderTopColor: colors.divider }]}>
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

          {timeframe === 'custom' ? (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Pressable onPress={() => setCustomModalOpen(true)}>
                  <Text style={[styles.sectionTitle, { color: colors.accentOnBg, marginBottom: 0 }]}>
                    {formatDateLabel(customRange.startMs)} – {formatDateLabel(customRange.endMs)}
                  </Text>
                </Pressable>
                {renderChartSwitcher()}
              </View>
              <View style={[styles.card, cardSurface]}>
                <FocusBarChart
                  buckets={customAnalytics.buckets}
                  chartType={chartType}
                  width={chartWidth}
                />
                <View style={[styles.summaryStrip, { borderTopColor: colors.divider }]}>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {formatHoursDecimal(customAnalytics.totalFocusSeconds)}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Total range
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {customAnalytics.totalSessions}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>
                      Sessions
                    </Text>
                  </View>
                  <View style={styles.summaryCol}>
                    <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>
                      {customAnalytics.dailyAverageSeconds > 0
                        ? formatDuration(customAnalytics.dailyAverageSeconds)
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

          {/* Tag Breakdown with real tag colors */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Subject breakdown
            </Text>
            <View style={[styles.card, cardSurface]}>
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
                    const barColor = st.color || colors.accentOnBg;
                    return (
                      <Pressable
                        key={`${st.subjectId ?? st.name}`}
                        onPress={() => setSelectedSubjectStat(allTime ?? st)}
                        style={({ pressed }) => [
                          styles.subjectBarRow,
                          !isLast && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.divider,
                            paddingBottom: 12,
                          },
                          { opacity: pressed ? 0.7 : 1 },
                        ]}
                      >
                        <View style={styles.subjectBarHeader}>
                          <View style={styles.subjectNameWrap}>
                            <View
                              style={[styles.tagDot, { backgroundColor: barColor }]}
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
                                width: `${Math.max(4, st.percentage)}%`,
                                backgroundColor: barColor,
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
        </ScrollView>
      ) : (
        <View style={styles.historyContainer}>
          {/* Search Bar */}
          <View style={[styles.searchBox, cardSurface]}>
            <Search size={18} strokeWidth={1.8} color={colors.textSecondary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search title, tag, status, or date"
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X size={18} strokeWidth={1.8} color={colors.textSecondary} />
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
                      borderColor: active ? colors.accent : colors.glassBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      {
                        color: active ? colors.accentText : colors.textSecondary,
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
                  borderColor:
                    subjectFilter === 'all' ? colors.accent : colors.glassBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  {
                    color: subjectFilter === 'all' ? colors.accentText : colors.textSecondary,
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
                      borderColor: active ? colors.accent : colors.glassBorder,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.chipDot,
                      { backgroundColor: active ? colors.accentText : subj.color },
                    ]}
                  />
                  <Text
                    style={[
                      styles.filterTabText,
                      {
                        color: active ? colors.accentText : colors.textSecondary,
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
            style={[styles.historyList, cardSurface]}
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Clock size={30} color={colors.textSecondary} strokeWidth={1.6} />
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
                    <Text style={[styles.clearFiltersText, { color: colors.accentText }]}>
                      Clear filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />
        </View>
      )}

      <DateRangeModal
        visible={customModalOpen}
        startMs={customRange.startMs}
        endMs={customRange.endMs}
        onApply={(s, e) => setCustomRange({ startMs: s, endMs: e })}
        onClose={() => setCustomModalOpen(false)}
      />

      {/* Glass Subject Analytics Sheet */}
      <GlassSheet
        visible={selectedSubjectStat !== null}
        onClose={() => setSelectedSubjectStat(null)}
        variant="dialog"
        showHandle
        contentStyle={styles.modalContent}
      >
        {selectedSubjectStat ? (
          <>
            <View style={styles.modalHeader}>
              <View
                style={[
                  styles.modalTagDot,
                  { backgroundColor: selectedSubjectStat.color || colors.accentOnBg },
                ]}
              />
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {selectedSubjectStat.name}
              </Text>
            </View>

            <View
              style={[
                styles.modalInfoCard,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255,255,255,0.05)'
                    : 'rgba(20,25,31,0.04)',
                },
              ]}
            >
              <View style={styles.modalRow}>
                <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                  Total focused time
                </Text>
                <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                  {formatDuration(selectedSubjectStat.totalSeconds)}
                </Text>
              </View>
              <View style={[styles.modalDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.modalRow}>
                <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                  Completed sessions
                </Text>
                <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                  {selectedSubjectStat.completedSessions}
                </Text>
              </View>
              <View style={[styles.modalDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.modalRow}>
                <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>
                  Share of study time
                </Text>
                <Text style={[styles.modalValue, { color: colors.textPrimary }]}>
                  {selectedSubjectStat.percentage}%
                </Text>
              </View>
              <View style={[styles.modalDivider, { backgroundColor: colors.divider }]} />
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
      </GlassSheet>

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
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  screenTitle: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
  },
  textTabsWrap: {
    flexDirection: 'row',
    marginHorizontal: 20,
    borderBottomWidth: 1,
    marginBottom: 16,
    position: 'relative',
  },
  textTabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textTabLabel: {
    fontSize: 15,
  },
  tabUnderline: {
    position: 'absolute',
    bottom: -1,
    height: 2.5,
    borderRadius: 1.25,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  timeframeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 18,
  },
  tfPill: {
    minHeight: 40,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tfText: {
    fontSize: 13,
  },
  section: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 12,
  },
  chartTypeRow: {
    flexDirection: 'row',
    gap: 4,
  },
  chartTypeBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartTypeText: {
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  ringPct: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
  },
  metricTextWrap: {
    flex: 1,
    gap: 2,
  },
  metricValue: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  cardBadge: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  goalDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  goalDetailText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  summaryStrip: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    marginTop: 12,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryVal: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
  },
  summaryLbl: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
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
    gap: 10,
  },
  subjectNameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tagDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  subjectName: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  subjectTime: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
  },
  subjectTrack: {
    height: 7,
    borderRadius: 3.5,
    overflow: 'hidden',
  },
  subjectFill: {
    height: '100%',
    borderRadius: 3.5,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
  },
  historyContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 16,
    marginBottom: 12,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 10,
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  dateFilterTab: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 22,
    borderWidth: 1,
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
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterTabText: {
    fontSize: 13,
  },
  countLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
    marginBottom: 8,
  },
  historyList: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 20,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  sessionRow: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sessionTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusLabel: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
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
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 20,
  },
  clearFiltersBtn: {
    marginTop: 10,
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFiltersText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTagDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    flex: 1,
  },
  modalInfoCard: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  modalRow: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalDivider: {
    height: StyleSheet.hairlineWidth,
  },
  modalLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  modalValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
});
