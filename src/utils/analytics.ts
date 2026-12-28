import {
  ChartBucket,
  ProductivityInsight,
  StudySession,
  Subject,
  SubjectStat,
  Timeframe,
  WeekStartDay,
} from '@/types';
import {
  addDays,
  formatDuration,
  formatHoursDecimal,
  getEndOfLocalDay,
  getLocalDateKey,
  getMonthName,
  getStartOfLocalDay,
  getStartOfLocalMonth,
  getStartOfLocalWeek,
  getStartOfLocalYear,
  getWeekdayName,
} from '@/utils/date';

export interface TodayOverview {
  totalFocusSeconds: number;
  completedFocusSessions: number;
  averageSessionSeconds: number;
  totalBreakSeconds: number;
}

export interface WeeklyAnalytics {
  buckets: ChartBucket[];
  totalFocusSeconds: number;
  mostProductiveDayLabel: string | null;
  dailyAverageSeconds: number;
}

export interface MonthlyAnalytics {
  buckets: ChartBucket[];
  totalFocusSeconds: number;
  completedSessions: number;
  consistencyPercent: number;
  activeDays: number;
  daysElapsed: number;
  previousMonthFocusSeconds: number;
  comparisonPercent: number | null;
}

export interface YearlyAnalytics {
  buckets: ChartBucket[];
  totalFocusSeconds: number;
  mostProductiveMonthLabel: string | null;
  monthlyAverageSeconds: number;
}

function isCompletedFocus(s: StudySession): boolean {
  return s.sessionType === 'focus' && s.status === 'completed';
}

function isFocusedSession(s: StudySession): boolean {
  return (
    s.sessionType === 'focus' &&
    (s.status === 'completed' || s.status === 'interrupted') &&
    s.durationSeconds > 0
  );
}

function isBreak(s: StudySession): boolean {
  return (s.sessionType === 'short_break' || s.sessionType === 'long_break') && s.status === 'completed';
}

export function computeTodayOverview(sessions: StudySession[], nowMs = Date.now()): TodayOverview {
  const start = getStartOfLocalDay(nowMs);
  const end = getEndOfLocalDay(nowMs);
  const todaySessions = sessions.filter((s) => s.startTime >= start && s.startTime <= end);

  const focused = todaySessions.filter(isFocusedSession);
  const completedFocus = todaySessions.filter(isCompletedFocus);
  const totalFocusSeconds = focused.reduce((acc, s) => acc + s.durationSeconds, 0);
  const completedFocusSessions = completedFocus.length;
  const averageSessionSeconds =
    focused.length > 0 ? Math.round(totalFocusSeconds / focused.length) : 0;
  const totalBreakSeconds = todaySessions
    .filter(isBreak)
    .reduce((acc, s) => acc + s.durationSeconds, 0);

  return {
    totalFocusSeconds,
    completedFocusSessions,
    averageSessionSeconds,
    totalBreakSeconds,
  };
}

export function computeDailyStreak(sessions: StudySession[], nowMs = Date.now()): number {
  const focusDays = new Set<string>();
  for (const s of sessions) {
    if (isFocusedSession(s)) {
      focusDays.add(getLocalDateKey(s.startTime));
    }
  }
  if (focusDays.size === 0) return 0;

  const todayKey = getLocalDateKey(nowMs);
  const yesterdayKey = getLocalDateKey(addDays(nowMs, -1));

  let cursorMs: number;
  if (focusDays.has(todayKey)) {
    cursorMs = getStartOfLocalDay(nowMs);
  } else if (focusDays.has(yesterdayKey)) {
    cursorMs = getStartOfLocalDay(addDays(nowMs, -1));
  } else {
    return 0;
  }

  let streak = 0;
  while (focusDays.has(getLocalDateKey(cursorMs))) {
    streak += 1;
    cursorMs = addDays(cursorMs, -1);
  }
  return streak;
}

export function computeWeeklyAnalytics(
  sessions: StudySession[],
  weekStartDay: WeekStartDay,
  nowMs = Date.now()
): WeeklyAnalytics {
  const weekStart = getStartOfLocalWeek(nowMs, weekStartDay);
  const buckets: ChartBucket[] = [];

  for (let i = 0; i < 7; i++) {
    const dayStart = addDays(weekStart, i);
    const dayEnd = getEndOfLocalDay(dayStart);
    const dayKey = getLocalDateKey(dayStart);
    const dayFocus = sessions.filter(
      (s) => isFocusedSession(s) && s.startTime >= dayStart && s.startTime <= dayEnd
    );
    const focusSeconds = dayFocus.reduce((acc, s) => acc + s.durationSeconds, 0);
    buckets.push({
      label: getWeekdayName(dayStart, true).slice(0, 3),
      dateKey: dayKey,
      focusSeconds,
      sessionsCount: dayFocus.length,
    });
  }

  const totalFocusSeconds = buckets.reduce((acc, b) => acc + b.focusSeconds, 0);

  let bestBucket: ChartBucket | null = null;
  for (const b of buckets) {
    if (b.focusSeconds > 0 && (!bestBucket || b.focusSeconds > bestBucket.focusSeconds)) {
      bestBucket = b;
    }
  }

  // Average over days elapsed in the current week (at least 1)
  const todayStart = getStartOfLocalDay(nowMs);
  const daysElapsed = Math.max(
    1,
    Math.min(7, Math.floor((todayStart - weekStart) / (24 * 3600 * 1000)) + 1)
  );

  return {
    buckets,
    totalFocusSeconds,
    mostProductiveDayLabel: bestBucket
      ? getWeekdayName(new Date(`${bestBucket.dateKey}T12:00:00`).getTime(), false)
      : null,
    dailyAverageSeconds: Math.round(totalFocusSeconds / daysElapsed),
  };
}

export function computeMonthlyAnalytics(
  sessions: StudySession[],
  nowMs = Date.now()
): MonthlyAnalytics {
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthStart = getStartOfLocalMonth(nowMs);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysElapsed = now.getDate();

  const buckets: ChartBucket[] = [];
  let completedSessions = 0;
  let activeDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStart = new Date(year, month, day, 0, 0, 0, 0).getTime();
    const dayEnd = new Date(year, month, day, 23, 59, 59, 999).getTime();
    const dayFocus = sessions.filter(
      (s) => isFocusedSession(s) && s.startTime >= dayStart && s.startTime <= dayEnd
    );
    const focusSeconds = dayFocus.reduce((acc, s) => acc + s.durationSeconds, 0);
    completedSessions += dayFocus.length;
    if (dayFocus.length > 0 && day <= daysElapsed) {
      activeDays += 1;
    }
    const isEdgeOrStep =
      day === 1 ||
      day === daysInMonth ||
      (day % 5 === 0 && daysInMonth - day >= 2);
    buckets.push({
      label: isEdgeOrStep ? String(day) : '',
      dateKey: getLocalDateKey(dayStart),
      focusSeconds,
      sessionsCount: dayFocus.length,
    });
  }

  const totalFocusSeconds = buckets.reduce((acc, b) => acc + b.focusSeconds, 0);
  const consistencyPercent =
    daysElapsed > 0 ? Math.round((activeDays / daysElapsed) * 100) : 0;

  // Previous month comparison
  const prevMonthStart = new Date(year, month - 1, 1, 0, 0, 0, 0).getTime();
  const prevMonthEnd = monthStart - 1;
  const prevMonthFocus = sessions
    .filter((s) => isFocusedSession(s) && s.startTime >= prevMonthStart && s.startTime <= prevMonthEnd)
    .reduce((acc, s) => acc + s.durationSeconds, 0);

  const comparisonPercent =
    prevMonthFocus > 0
      ? Math.round(((totalFocusSeconds - prevMonthFocus) / prevMonthFocus) * 100)
      : null;

  return {
    buckets,
    totalFocusSeconds,
    completedSessions,
    consistencyPercent,
    activeDays,
    daysElapsed,
    previousMonthFocusSeconds: prevMonthFocus,
    comparisonPercent,
  };
}

export function computeYearlyAnalytics(
  sessions: StudySession[],
  nowMs = Date.now()
): YearlyAnalytics {
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const buckets: ChartBucket[] = [];

  for (let m = 0; m < 12; m++) {
    const mStart = new Date(year, m, 1, 0, 0, 0, 0).getTime();
    const mEnd = new Date(year, m + 1, 0, 23, 59, 59, 999).getTime();
    const mFocus = sessions.filter(
      (s) => isFocusedSession(s) && s.startTime >= mStart && s.startTime <= mEnd
    );
    const focusSeconds = mFocus.reduce((acc, s) => acc + s.durationSeconds, 0);
    buckets.push({
      label: getMonthName(m, true).slice(0, 3),
      dateKey: `${year}-${String(m + 1).padStart(2, '0')}`,
      focusSeconds,
      sessionsCount: mFocus.length,
    });
  }

  const totalFocusSeconds = buckets.reduce((acc, b) => acc + b.focusSeconds, 0);
  let best: ChartBucket | null = null;
  for (const b of buckets) {
    if (b.focusSeconds > 0 && (!best || b.focusSeconds > best.focusSeconds)) {
      best = b;
    }
  }

  const monthsElapsed = now.getMonth() + 1;
  return {
    buckets,
    totalFocusSeconds,
    mostProductiveMonthLabel: best ? best.label : null,
    monthlyAverageSeconds: Math.round(totalFocusSeconds / Math.max(1, monthsElapsed)),
  };
}

export function filterSessionsByTimeframe(
  sessions: StudySession[],
  timeframe: Timeframe,
  weekStartDay: WeekStartDay,
  nowMs = Date.now()
): StudySession[] {
  let start = 0;
  if (timeframe === 'day') {
    start = getStartOfLocalDay(nowMs);
  } else if (timeframe === 'week') {
    start = getStartOfLocalWeek(nowMs, weekStartDay);
  } else if (timeframe === 'month') {
    start = getStartOfLocalMonth(nowMs);
  } else {
    start = getStartOfLocalYear(nowMs);
  }
  return sessions.filter((s) => s.startTime >= start && s.startTime <= nowMs);
}

export function computeSubjectStats(
  sessions: StudySession[],
  subjects: Subject[]
): SubjectStat[] {
  const subjectMap = new Map<string, Subject>();
  for (const subj of subjects) {
    subjectMap.set(subj.id, subj);
  }

  const statsMap = new Map<
    string,
    {
      subjectId: string | null;
      name: string;
      color: string;
      totalSeconds: number;
      completedSessions: number;
      lastStudiedAt: number | null;
    }
  >();

  // Include all active subjects so user can inspect any subject
  for (const subj of subjects) {
    statsMap.set(subj.id, {
      subjectId: subj.id,
      name: subj.name,
      color: subj.color,
      totalSeconds: 0,
      completedSessions: 0,
      lastStudiedAt: null,
    });
  }

  let grandTotalSeconds = 0;
  for (const s of sessions) {
    if (!isFocusedSession(s)) continue;
    grandTotalSeconds += s.durationSeconds;

    const key = s.subjectId ?? `untagged:${s.subjectNameSnapshot ?? 'Untagged'}`;
    const liveSubj = s.subjectId ? subjectMap.get(s.subjectId) : undefined;
    const existing = statsMap.get(key) ?? {
      subjectId: s.subjectId,
      name: liveSubj?.name ?? s.subjectNameSnapshot ?? 'Untagged',
      color: liveSubj?.color ?? s.subjectColorSnapshot ?? '#9299A5',
      totalSeconds: 0,
      completedSessions: 0,
      lastStudiedAt: null,
    };

    existing.totalSeconds += s.durationSeconds;
    existing.completedSessions += 1;
    if (!existing.lastStudiedAt || s.endTime > existing.lastStudiedAt) {
      existing.lastStudiedAt = s.endTime;
    }
    statsMap.set(key, existing);
  }

  const list: SubjectStat[] = Array.from(statsMap.values()).map((item) => ({
    ...item,
    percentage:
      grandTotalSeconds > 0 ? Math.round((item.totalSeconds / grandTotalSeconds) * 100) : 0,
  }));

  list.sort((a, b) => b.totalSeconds - a.totalSeconds);
  return list;
}

export function generateProductivityInsights(
  sessions: StudySession[],
  subjects: Subject[],
  weekStartDay: WeekStartDay,
  nowMs = Date.now()
): ProductivityInsight[] {
  const completedFocus = sessions.filter(isCompletedFocus);
  if (completedFocus.length < 2) {
    // Do not fabricate insights when there is insufficient data
    return [];
  }

  const insights: ProductivityInsight[] = [];
  const weekly = computeWeeklyAnalytics(sessions, weekStartDay, nowMs);

  if (weekly.mostProductiveDayLabel && weekly.totalFocusSeconds > 0) {
    insights.push({
      id: 'productive_day',
      text: `Your most productive day this week was ${weekly.mostProductiveDayLabel}.`,
    });
  }

  if (weekly.totalFocusSeconds >= 60) {
    insights.push({
      id: 'weekly_total',
      text: `You focused for ${formatHoursDecimal(weekly.totalFocusSeconds)} this week.`,
    });
  }

  const subjectStats = computeSubjectStats(completedFocus, subjects).filter(
    (st) => st.totalSeconds > 0
  );
  if (subjectStats.length > 0 && subjectStats[0].percentage > 0) {
    insights.push({
      id: 'top_subject',
      text: `${subjectStats[0].name} accounted for ${subjectStats[0].percentage}% of your study time.`,
    });
  }

  const avgSeconds = Math.round(
    completedFocus.reduce((acc, s) => acc + s.durationSeconds, 0) / completedFocus.length
  );
  if (avgSeconds >= 60) {
    insights.push({
      id: 'avg_session',
      text: `Your average focus session was ${formatDuration(avgSeconds)}.`,
    });
  }

  return insights;
}
