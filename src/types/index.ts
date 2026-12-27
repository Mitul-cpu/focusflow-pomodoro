export type SessionType = 'focus' | 'short_break' | 'long_break' | 'stopwatch';

export interface StopwatchLap {
  id: string;
  lapNumber: number;
  elapsedMs: number;
  splitMs: number;
}

export type SessionStatus = 'completed' | 'interrupted' | 'incomplete';

export type ThemeMode = 'dark' | 'light' | 'system';

export type WeekStartDay = 'monday' | 'sunday';

export type Timeframe = 'day' | 'week' | 'month' | 'year' | 'custom';

export type ChartType = 'bar' | 'line' | 'heatmap';

export interface Subject {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface StudySession {
  id: string;
  subjectId: string | null;
  subjectNameSnapshot: string | null;
  subjectColorSnapshot: string | null;
  title?: string | null;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  sessionType: SessionType;
  status: SessionStatus;
}

export interface DailyGoal {
  id: string;
  date: string; // YYYY-MM-DD in local timezone
  targetSeconds: number;
}

export interface AppSettings {
  themeMode: ThemeMode;
  accentColor: string;
  chartType: ChartType;
  focusDurationMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  completionSound: boolean;
  vibration: boolean;
  timerNotifications: boolean;
  dailyGoalSeconds: number;
  defaultSubjectId: string | null;
  weekStartDay: WeekStartDay;
}

export interface ActiveTimerState {
  sessionId: string;
  sessionType: SessionType;
  subjectId: string | null;
  title?: string | null;
  status: 'idle' | 'running' | 'paused';
  totalDurationSeconds: number;
  startedAtMs: number | null;
  endTimeMs: number | null;
  pausedRemainingMs: number | null;
  elapsedBeforePauseMs?: number;
  laps?: StopwatchLap[];
  completedFocusCountInCycle: number;
}

export interface SubjectStat {
  subjectId: string | null;
  name: string;
  color: string;
  totalSeconds: number;
  completedSessions: number;
  lastStudiedAt: number | null;
  percentage: number;
}

export interface ChartBucket {
  label: string;
  dateKey: string;
  focusSeconds: number;
  sessionsCount: number;
}

export interface ProductivityInsight {
  id: string;
  text: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  subjects: Subject[];
  sessions: StudySession[];
  settings: Partial<AppSettings>;
  dailyGoals: DailyGoal[];
}
