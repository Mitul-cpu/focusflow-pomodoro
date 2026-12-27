import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  clearAllData,
  createSubject,
  DEFAULT_SETTINGS,
  deleteSessionById,
  deleteSubject,
  getActiveTimerState,
  getAllSessions,
  getAllSubjects,
  getDailyGoalForDate,
  getSavedColors,
  getSettings,
  insertSessionIfNotExists,
  restoreDatabaseBackup,
  saveActiveTimerState,
  saveSavedColors,
  saveSettings,
  updateSubject,
  upsertDailyGoal,
} from '@/db/database';
import { DEFAULT_SAVED_COLORS } from '@/theme/colors';
import { ThemeProvider } from '@/theme/ThemeContext';
import {
  ActiveTimerState,
  AppSettings,
  BackupPayload,
  DailyGoal,
  SessionType,
  StudySession,
  Subject,
} from '@/types';
import { generateId, getLocalDateKey } from '@/utils/date';
import { ToastAction } from '@/components/Toast';
import {
  cancelAllTimerNotifications,
  scheduleTimerNotification,
  setupNotificationsAsync,
  triggerForegroundCompletionFeedback,
} from '@/utils/notifications';

interface AppContextValue {
  isReady: boolean;
  subjects: Subject[];
  sessions: StudySession[];
  settings: AppSettings;
  todayGoal: DailyGoal;
  savedColors: string[];
  timer: ActiveTimerState;
  remainingSeconds: number;
  stopwatchElapsedMs: number;
  selectedSubject: Subject | null;
  goalJustReached: boolean;
  toastMessage: string | null;
  toastAction: ToastAction | null;
  showToast: (
    message: string,
    options?: { durationMs?: number; action?: ToastAction | null }
  ) => void;
  dismissToast: () => void;
  dismissGoalCelebration: () => void;

  // Timer controls
  setSessionMode: (mode: SessionType) => void;
  selectSubject: (subjectId: string | null) => void;
  setSessionTitle: (title: string) => void;
  startTimer: () => Promise<void>;
  pauseTimer: () => Promise<void>;
  resumeTimer: () => Promise<void>;
  stopTimer: () => Promise<void>;
  resetTimer: () => Promise<void>;
  skipBreak: () => Promise<void>;
  recordLap: () => Promise<void>;

  // CRUD & Settings
  addSubject: (name: string, color: string) => Promise<Subject>;
  editSubject: (id: string, name: string, color: string) => Promise<void>;
  removeSubject: (id: string) => Promise<void>;
  removeSession: (id: string) => Promise<void>;
  updateAppSettings: (partial: Partial<AppSettings>) => Promise<void>;
  updateTodayGoal: (targetSeconds: number) => Promise<void>;
  addSavedColor: (color: string) => Promise<boolean>;
  removeSavedColor: (color: string) => Promise<void>;
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
  wipeAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function getDurationForMode(mode: SessionType, settings: AppSettings): number {
  if (mode === 'stopwatch') return 0;
  if (mode === 'focus') return settings.focusDurationMinutes * 60;
  if (mode === 'short_break') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

function createIdleTimer(
  mode: SessionType,
  subjectId: string | null,
  settings: AppSettings,
  completedFocusCountInCycle = 0
): ActiveTimerState {
  return {
    sessionId: generateId('sess'),
    sessionType: mode,
    subjectId,
    status: 'idle',
    totalDurationSeconds: getDurationForMode(mode, settings),
    startedAtMs: null,
    endTimeMs: null,
    pausedRemainingMs: null,
    elapsedBeforePauseMs: 0,
    laps: [],
    completedFocusCountInCycle,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [todayGoal, setTodayGoal] = useState<DailyGoal>({
    id: `goal_${getLocalDateKey(Date.now())}`,
    date: getLocalDateKey(Date.now()),
    targetSeconds: DEFAULT_SETTINGS.dailyGoalSeconds,
  });
  const [savedColors, setSavedColors] = useState<string[]>([...DEFAULT_SAVED_COLORS]);
  const [timer, setTimer] = useState<ActiveTimerState>(() =>
    createIdleTimer('focus', null, DEFAULT_SETTINGS)
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    DEFAULT_SETTINGS.focusDurationMinutes * 60
  );
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState<number>(0);
  const [goalJustReached, setGoalJustReached] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(null);
    setToastAction(null);
  }, []);

  const showToast = useCallback(
    (
      message: string,
      options?: { durationMs?: number; action?: ToastAction | null }
    ) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToastMessage(message);
      setToastAction(options?.action ?? null);
      const duration = options?.durationMs ?? 2000;
      toastTimerRef.current = setTimeout(() => {
        setToastMessage(null);
        setToastAction(null);
      }, duration);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const timerRef = useRef(timer);
  timerRef.current = timer;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const subjectsRef = useRef(subjects);
  subjectsRef.current = subjects;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const todayGoalRef = useRef(todayGoal);
  todayGoalRef.current = todayGoal;
  const savedColorsRef = useRef(savedColors);
  savedColorsRef.current = savedColors;

  const completingIdsRef = useRef<Set<string>>(new Set());

  const computeRemainingSeconds = useCallback((t: ActiveTimerState): number => {
    if (t.status === 'running' && t.endTimeMs !== null) {
      return Math.max(0, Math.ceil((t.endTimeMs - Date.now()) / 1000));
    }
    if (t.status === 'paused' && t.pausedRemainingMs !== null) {
      return Math.max(0, Math.ceil(t.pausedRemainingMs / 1000));
    }
    return t.totalDurationSeconds;
  }, []);

  const handleTimerCompleted = useCallback(
    async (completedTimer: ActiveTimerState, fromBackgroundRestore = false) => {
      if (completingIdsRef.current.has(completedTimer.sessionId)) {
        return;
      }
      completingIdsRef.current.add(completedTimer.sessionId);

      const currentSettings = settingsRef.current;
      const subject =
        completedTimer.subjectId
          ? subjectsRef.current.find((s) => s.id === completedTimer.subjectId) ?? null
          : null;

      const startTime =
        completedTimer.startedAtMs ??
        Date.now() - completedTimer.totalDurationSeconds * 1000;
      const endTime = completedTimer.endTimeMs ?? Date.now();

      const newSession: StudySession = {
        id: completedTimer.sessionId,
        subjectId: subject?.id ?? completedTimer.subjectId,
        subjectNameSnapshot: subject?.name ?? null,
        subjectColorSnapshot: subject?.color ?? null,
        title: completedTimer.title?.trim() || null,
        startTime,
        endTime,
        durationSeconds: completedTimer.totalDurationSeconds,
        sessionType: completedTimer.sessionType,
        status: 'completed',
      };

      const inserted = await insertSessionIfNotExists(newSession);
      if (inserted) {
        // Check if daily goal was just reached
        if (completedTimer.sessionType === 'focus') {
          const todayKey = getLocalDateKey(Date.now());
          const prevTodayFocus = sessionsRef.current
            .filter(
              (s) =>
                s.sessionType === 'focus' &&
                s.status === 'completed' &&
                getLocalDateKey(s.startTime) === todayKey
            )
            .reduce((acc, s) => acc + s.durationSeconds, 0);
          const target = todayGoalRef.current.targetSeconds;
          if (prevTodayFocus < target && prevTodayFocus + newSession.durationSeconds >= target) {
            setGoalJustReached(true);
          }
        }
        setSessions((prev) => [newSession, ...prev]);
      }

      if (!fromBackgroundRestore) {
        await cancelAllTimerNotifications();
        await triggerForegroundCompletionFeedback({
          sound: currentSettings.completionSound,
          vibration: currentSettings.vibration,
          notifications: currentSettings.timerNotifications,
          sessionType: completedTimer.sessionType,
          subjectName: subject?.name ?? null,
        });
      }

      if (inserted) {
        const msg =
          completedTimer.sessionType === 'focus'
            ? subject?.name
              ? `${subject.name} session completed`
              : 'Focus session completed'
            : completedTimer.sessionType === 'short_break'
            ? 'Short break finished'
            : 'Long break finished';
        showToast(msg);
      }

      // Transition to next mode
      let nextMode: SessionType = 'focus';
      let nextCycleCount = completedTimer.completedFocusCountInCycle;
      let shouldAutoStart = false;

      if (completedTimer.sessionType === 'focus') {
        nextCycleCount += 1;
        const isLongBreak =
          nextCycleCount % Math.max(1, currentSettings.longBreakInterval) === 0;
        nextMode = isLongBreak ? 'long_break' : 'short_break';
        shouldAutoStart = currentSettings.autoStartBreaks && !fromBackgroundRestore;
      } else {
        nextMode = 'focus';
        shouldAutoStart = currentSettings.autoStartFocus && !fromBackgroundRestore;
      }

      const nextSubjectId =
        completedTimer.subjectId ?? currentSettings.defaultSubjectId ?? null;
      const nextDuration = getDurationForMode(nextMode, currentSettings);
      const now = Date.now();

      const nextTimer: ActiveTimerState = shouldAutoStart
        ? {
            sessionId: generateId('sess'),
            sessionType: nextMode,
            subjectId: nextSubjectId,
            status: 'running',
            totalDurationSeconds: nextDuration,
            startedAtMs: now,
            endTimeMs: now + nextDuration * 1000,
            pausedRemainingMs: null,
            completedFocusCountInCycle: nextCycleCount,
          }
        : createIdleTimer(nextMode, nextSubjectId, currentSettings, nextCycleCount);

      setTimer(nextTimer);
      setRemainingSeconds(nextDuration);
      await saveActiveTimerState(shouldAutoStart ? nextTimer : null);

      if (shouldAutoStart && currentSettings.timerNotifications && nextTimer.endTimeMs) {
        const nextSubj = nextSubjectId
          ? subjectsRef.current.find((s) => s.id === nextSubjectId) ?? null
          : null;
        await scheduleTimerNotification(
          nextTimer.endTimeMs,
          nextMode,
          nextSubj?.name ?? null,
          currentSettings.completionSound
        );
      }
    },
    []
  );

  // Initial load from SQLite
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await setupNotificationsAsync();
        const [
          loadedSubjects,
          loadedSessions,
          loadedSettings,
          loadedActiveTimer,
          loadedSavedColors,
        ] = await Promise.all([
          getAllSubjects(),
          getAllSessions(),
          getSettings(),
          getActiveTimerState(),
          getSavedColors(),
        ]);

        const todayKey = getLocalDateKey(Date.now());
        const loadedGoal = await getDailyGoalForDate(
          todayKey,
          loadedSettings.dailyGoalSeconds
        );

        if (!mounted) return;

        // Ensure defaultSubjectId is valid (null if none selected)
        const fallbackSubjectId =
          loadedSettings.defaultSubjectId &&
          loadedSubjects.some((s) => s.id === loadedSettings.defaultSubjectId)
            ? loadedSettings.defaultSubjectId
            : null;

        setSubjects(loadedSubjects);
        setSessions(loadedSessions);
        setSettings(loadedSettings);
        setTodayGoal(loadedGoal);
        setSavedColors(loadedSavedColors);

        if (loadedActiveTimer) {
          if (loadedActiveTimer.sessionType === 'stopwatch') {
            setTimer(loadedActiveTimer);
            if (loadedActiveTimer.status === 'running' && loadedActiveTimer.startedAtMs !== null) {
              setStopwatchElapsedMs(
                (loadedActiveTimer.elapsedBeforePauseMs ?? 0) +
                  Math.max(0, Date.now() - loadedActiveTimer.startedAtMs)
              );
            } else {
              setStopwatchElapsedMs(loadedActiveTimer.elapsedBeforePauseMs ?? 0);
            }
          } else if (
            loadedActiveTimer.status === 'running' &&
            loadedActiveTimer.endTimeMs !== null
          ) {
            if (loadedActiveTimer.endTimeMs <= Date.now()) {
              // Completed while app was closed
              settingsRef.current = loadedSettings;
              subjectsRef.current = loadedSubjects;
              sessionsRef.current = loadedSessions;
              todayGoalRef.current = loadedGoal;
              await handleTimerCompleted(loadedActiveTimer, true);
            } else {
              setTimer(loadedActiveTimer);
              setRemainingSeconds(
                Math.max(0, Math.ceil((loadedActiveTimer.endTimeMs - Date.now()) / 1000))
              );
            }
          } else {
            setTimer(loadedActiveTimer);
            setRemainingSeconds(computeRemainingSeconds(loadedActiveTimer));
          }
        } else {
          const idle = createIdleTimer('focus', fallbackSubjectId, loadedSettings);
          setTimer(idle);
          setRemainingSeconds(idle.totalDurationSeconds);
        }
      } finally {
        if (mounted) setIsReady(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [computeRemainingSeconds, handleTimerCompleted]);

  // Timestamp-based ticker (countdown & stopwatch)
  useEffect(() => {
    if (timer.status !== 'running') {
      return;
    }

    if (timer.sessionType === 'stopwatch') {
      const tickStopwatch = () => {
        const current = timerRef.current;
        if (
          current.status !== 'running' ||
          current.sessionType !== 'stopwatch' ||
          current.startedAtMs === null
        ) {
          return;
        }
        const elapsed =
          (current.elapsedBeforePauseMs ?? 0) + Math.max(0, Date.now() - current.startedAtMs);
        setStopwatchElapsedMs(elapsed);
      };
      tickStopwatch();
      const swInterval = setInterval(tickStopwatch, 80);
      return () => clearInterval(swInterval);
    }

    if (timer.endTimeMs === null) return;

    const tick = () => {
      const current = timerRef.current;
      if (current.status !== 'running' || current.endTimeMs === null) return;
      const msLeft = current.endTimeMs - Date.now();
      if (msLeft <= 0) {
        setRemainingSeconds(0);
        void handleTimerCompleted(current, false);
      } else {
        setRemainingSeconds(Math.ceil(msLeft / 1000));
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [timer.status, timer.sessionType, timer.endTimeMs, timer.startedAtMs, handleTimerCompleted]);

  // AppState foreground/background sync
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        const current = timerRef.current;
        if (current.status === 'running') {
          if (current.sessionType === 'stopwatch' && current.startedAtMs !== null) {
            setStopwatchElapsedMs(
              (current.elapsedBeforePauseMs ?? 0) +
                Math.max(0, Date.now() - current.startedAtMs)
            );
          } else if (current.endTimeMs !== null) {
            const msLeft = current.endTimeMs - Date.now();
            if (msLeft <= 0) {
              setRemainingSeconds(0);
              void handleTimerCompleted(current, false);
            } else {
              setRemainingSeconds(Math.ceil(msLeft / 1000));
            }
          }
        }
      }
    });
    return () => subscription.remove();
  }, [handleTimerCompleted]);

  const setSessionMode = useCallback(
    (mode: SessionType) => {
      if (timerRef.current.status !== 'idle') return;
      const next = createIdleTimer(
        mode,
        timerRef.current.subjectId,
        settingsRef.current,
        timerRef.current.completedFocusCountInCycle
      );
      next.title = timerRef.current.title ?? null;
      timerRef.current = next;
      setTimer(next);
      setRemainingSeconds(next.totalDurationSeconds);
      setStopwatchElapsedMs(0);
    },
    []
  );

  const selectSubject = useCallback((subjectId: string | null) => {
    setTimer((prev) => {
      const updated = { ...prev, subjectId };
      if (prev.status !== 'idle') {
        void saveActiveTimerState(updated);
      }
      return updated;
    });
  }, []);

  const setSessionTitle = useCallback((title: string) => {
    setTimer((prev) => {
      const updated = { ...prev, title };
      if (prev.status !== 'idle') {
        void saveActiveTimerState(updated);
      }
      return updated;
    });
  }, []);

  const startTimer = useCallback(async () => {
    const current = timerRef.current;
    if (current.status === 'running') return;
    const now = Date.now();

    if (current.sessionType === 'stopwatch') {
      const next: ActiveTimerState = {
        ...current,
        sessionId: generateId('sess'),
        status: 'running',
        totalDurationSeconds: 0,
        startedAtMs: now,
        endTimeMs: null,
        pausedRemainingMs: null,
        elapsedBeforePauseMs: 0,
        laps: [],
      };
      setTimer(next);
      setStopwatchElapsedMs(0);
      await saveActiveTimerState(next);
      return;
    }

    const durationSec = getDurationForMode(current.sessionType, settingsRef.current);
    const next: ActiveTimerState = {
      ...current,
      sessionId: generateId('sess'),
      status: 'running',
      totalDurationSeconds: durationSec,
      startedAtMs: now,
      endTimeMs: now + durationSec * 1000,
      pausedRemainingMs: null,
    };
    setTimer(next);
    setRemainingSeconds(durationSec);
    await saveActiveTimerState(next);

    if (settingsRef.current.timerNotifications && next.endTimeMs) {
      await cancelAllTimerNotifications();
      const subj = next.subjectId
        ? subjectsRef.current.find((s) => s.id === next.subjectId) ?? null
        : null;
      await scheduleTimerNotification(
        next.endTimeMs,
        next.sessionType,
        subj?.name ?? null,
        settingsRef.current.completionSound
      );
    }
  }, []);

  const pauseTimer = useCallback(async () => {
    const current = timerRef.current;
    if (current.status !== 'running') return;

    if (current.sessionType === 'stopwatch' && current.startedAtMs !== null) {
      const totalElapsed =
        (current.elapsedBeforePauseMs ?? 0) + Math.max(0, Date.now() - current.startedAtMs);
      const next: ActiveTimerState = {
        ...current,
        status: 'paused',
        startedAtMs: null,
        elapsedBeforePauseMs: totalElapsed,
      };
      setTimer(next);
      setStopwatchElapsedMs(totalElapsed);
      await saveActiveTimerState(next);
      return;
    }

    if (current.endTimeMs === null) return;
    const remainingMs = Math.max(0, current.endTimeMs - Date.now());
    const next: ActiveTimerState = {
      ...current,
      status: 'paused',
      endTimeMs: null,
      pausedRemainingMs: remainingMs,
    };
    setTimer(next);
    setRemainingSeconds(Math.ceil(remainingMs / 1000));
    await saveActiveTimerState(next);
    await cancelAllTimerNotifications();
  }, []);

  const resumeTimer = useCallback(async () => {
    const current = timerRef.current;
    if (current.status !== 'paused') return;
    const now = Date.now();

    if (current.sessionType === 'stopwatch') {
      const next: ActiveTimerState = {
        ...current,
        status: 'running',
        startedAtMs: now,
      };
      setTimer(next);
      await saveActiveTimerState(next);
      return;
    }

    if (current.pausedRemainingMs === null) return;
    const next: ActiveTimerState = {
      ...current,
      status: 'running',
      endTimeMs: now + current.pausedRemainingMs,
      pausedRemainingMs: null,
    };
    setTimer(next);
    setRemainingSeconds(Math.ceil((next.endTimeMs! - now) / 1000));
    await saveActiveTimerState(next);

    if (settingsRef.current.timerNotifications && next.endTimeMs) {
      await cancelAllTimerNotifications();
      const subj = next.subjectId
        ? subjectsRef.current.find((s) => s.id === next.subjectId) ?? null
        : null;
      await scheduleTimerNotification(
        next.endTimeMs,
        next.sessionType,
        subj?.name ?? null,
        settingsRef.current.completionSound
      );
    }
  }, []);

  const recordLap = useCallback(async () => {
    const current = timerRef.current;
    if (current.sessionType !== 'stopwatch' || current.status !== 'running' || current.startedAtMs === null) {
      return;
    }
    const elapsedMs =
      (current.elapsedBeforePauseMs ?? 0) + Math.max(0, Date.now() - current.startedAtMs);
    const prevLaps = current.laps ?? [];
    const prevElapsed = prevLaps.length > 0 ? prevLaps[0].elapsedMs : 0;
    const lap = {
      id: generateId('lap'),
      lapNumber: prevLaps.length + 1,
      elapsedMs,
      splitMs: Math.max(0, elapsedMs - prevElapsed),
    };
    const next: ActiveTimerState = {
      ...current,
      laps: [lap, ...prevLaps],
    };
    setTimer(next);
    await saveActiveTimerState(next);
  }, []);

  const stopTimer = useCallback(async () => {
    const current = timerRef.current;
    if (current.status === 'idle') return;
    await cancelAllTimerNotifications();

    if (current.sessionType === 'stopwatch') {
      const totalElapsedMs =
        current.status === 'running' && current.startedAtMs !== null
          ? (current.elapsedBeforePauseMs ?? 0) + Math.max(0, Date.now() - current.startedAtMs)
          : current.elapsedBeforePauseMs ?? 0;
      const elapsedSeconds = Math.round(totalElapsedMs / 1000);
      if (elapsedSeconds >= 10) {
        const subj = current.subjectId
          ? subjectsRef.current.find((s) => s.id === current.subjectId) ?? null
          : null;
        const now = Date.now();
        const swSession: StudySession = {
          id: current.sessionId,
          subjectId: subj?.id ?? current.subjectId,
          subjectNameSnapshot: subj?.name ?? null,
          subjectColorSnapshot: subj?.color ?? null,
          title: current.title?.trim() || null,
          startTime: now - totalElapsedMs,
          endTime: now,
          durationSeconds: elapsedSeconds,
          sessionType: 'focus',
          status: 'completed',
        };
        const inserted = await insertSessionIfNotExists(swSession);
        if (inserted) {
          setSessions((prev) => [swSession, ...prev]);
          showToast('Stopwatch stopped and saved');
        }
      } else {
        showToast('Stopwatch stopped');
      }

      const idle = createIdleTimer(
        'stopwatch',
        current.subjectId,
        settingsRef.current,
        current.completedFocusCountInCycle
      );
      timerRef.current = idle;
      setTimer(idle);
      setRemainingSeconds(0);
      setStopwatchElapsedMs(0);
      await saveActiveTimerState(null);
      return;
    }

    const remainingMs =
      current.status === 'running' && current.endTimeMs !== null
        ? Math.max(0, current.endTimeMs - Date.now())
        : current.pausedRemainingMs ?? current.totalDurationSeconds * 1000;

    const elapsedSeconds = Math.max(
      0,
      Math.round(current.totalDurationSeconds - remainingMs / 1000)
    );

    // Record as interrupted (never as completed) if meaningful elapsed time (>= 10s)
    if (elapsedSeconds >= 10 && current.startedAtMs !== null) {
      const subj = current.subjectId
        ? subjectsRef.current.find((s) => s.id === current.subjectId) ?? null
        : null;
      const interruptedSession: StudySession = {
        id: current.sessionId,
        subjectId: subj?.id ?? current.subjectId,
        subjectNameSnapshot: subj?.name ?? null,
        subjectColorSnapshot: subj?.color ?? null,
        title: current.title?.trim() || null,
        startTime: current.startedAtMs,
        endTime: Date.now(),
        durationSeconds: elapsedSeconds,
        sessionType: current.sessionType,
        status: 'interrupted',
      };
      const inserted = await insertSessionIfNotExists(interruptedSession);
      if (inserted) {
        setSessions((prev) => [interruptedSession, ...prev]);
        showToast('Session stopped and saved');
      }
    } else {
      showToast('Session stopped');
    }

    const idle = createIdleTimer(
      current.sessionType,
      current.subjectId,
      settingsRef.current,
      current.completedFocusCountInCycle
    );
    timerRef.current = idle;
    setTimer(idle);
    setRemainingSeconds(idle.totalDurationSeconds);
    setStopwatchElapsedMs(0);
    await saveActiveTimerState(null);
  }, [showToast]);

  const resetTimer = useCallback(async () => {
    const current = timerRef.current;
    await cancelAllTimerNotifications();

    // If resetting a stopwatch with >= 10s elapsed, log it as a completed focus session
    if (current.sessionType === 'stopwatch') {
      const totalElapsedMs =
        current.status === 'running' && current.startedAtMs !== null
          ? (current.elapsedBeforePauseMs ?? 0) + Math.max(0, Date.now() - current.startedAtMs)
          : current.elapsedBeforePauseMs ?? 0;
      const elapsedSeconds = Math.round(totalElapsedMs / 1000);
      if (elapsedSeconds >= 10) {
        const subj = current.subjectId
          ? subjectsRef.current.find((s) => s.id === current.subjectId) ?? null
          : null;
        const now = Date.now();
        const swSession: StudySession = {
          id: current.sessionId,
          subjectId: subj?.id ?? current.subjectId,
          subjectNameSnapshot: subj?.name ?? null,
          subjectColorSnapshot: subj?.color ?? null,
          title: current.title?.trim() || null,
          startTime: now - totalElapsedMs,
          endTime: now,
          durationSeconds: elapsedSeconds,
          sessionType: 'focus',
          status: 'completed',
        };
        const inserted = await insertSessionIfNotExists(swSession);
        if (inserted) {
          setSessions((prev) => [swSession, ...prev]);
          showToast('Stopwatch session saved');
        }
      } else if (totalElapsedMs > 0) {
        showToast('Stopwatch reset');
      }
    }

    const idle = createIdleTimer(
      current.sessionType,
      current.subjectId,
      settingsRef.current,
      current.completedFocusCountInCycle
    );
    setTimer(idle);
    setRemainingSeconds(idle.totalDurationSeconds);
    setStopwatchElapsedMs(0);
    await saveActiveTimerState(null);
  }, [showToast]);

  const skipBreak = useCallback(async () => {
    const current = timerRef.current;
    if (current.sessionType === 'focus' || current.sessionType === 'stopwatch') return;
    await cancelAllTimerNotifications();
    const idle = createIdleTimer(
      'focus',
      current.subjectId,
      settingsRef.current,
      current.completedFocusCountInCycle
    );
    setTimer(idle);
    setRemainingSeconds(idle.totalDurationSeconds);
    await saveActiveTimerState(null);
    showToast('Break skipped');
  }, [showToast]);

  // --- CRUD ---

  const addSubject = useCallback(
    async (name: string, color: string): Promise<Subject> => {
      const created = await createSubject(name, color);
      setSubjects((prev) => [...prev, created]);
      showToast(`Tag "${created.name}" created`);
      return created;
    },
    [showToast]
  );

  const editSubject = useCallback(
    async (id: string, name: string, color: string) => {
      await updateSubject(id, name, color);
      const trimmed = name.trim().replace(/\s+/g, ' ');
      setSubjects((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name: trimmed, color } : s))
      );
      setSessions((prev) =>
        prev.map((sess) =>
          sess.subjectId === id
            ? { ...sess, subjectNameSnapshot: trimmed, subjectColorSnapshot: color }
            : sess
        )
      );
      showToast(`Tag "${trimmed}" updated`);
    },
    [showToast]
  );

  const removeSubject = useCallback(
    async (id: string) => {
      const target = subjectsRef.current.find((s) => s.id === id);
      const wasActive = timerRef.current.subjectId === id;
      await deleteSubject(id);
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      if (wasActive) {
        setTimer((t) => ({ ...t, subjectId: null }));
      }
      showToast(target ? `Tag "${target.name}" deleted` : 'Tag deleted', {
        durationMs: 5000,
        action: target
          ? {
              label: 'Undo',
              onPress: () => {
                void createSubject(target.name, target.color)
                  .then((restored) => {
                    setSubjects((prev) => [...prev, restored]);
                    if (wasActive) {
                      setTimer((t) => ({ ...t, subjectId: restored.id }));
                    }
                  })
                  .catch(() => {});
              },
            }
          : null,
      });
    },
    [showToast]
  );

  const removeSession = useCallback(
    async (id: string) => {
      const target = sessionsRef.current.find((s) => s.id === id) ?? null;
      await deleteSessionById(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      showToast('Session deleted', {
        durationMs: 5000,
        action: target
          ? {
              label: 'Undo',
              onPress: () => {
                void insertSessionIfNotExists(target)
                  .then((inserted) => {
                    if (inserted) {
                      setSessions((prev) =>
                        [target, ...prev].sort((a, b) => b.startTime - a.startTime)
                      );
                    }
                  })
                  .catch(() => {});
              },
            }
          : null,
      });
    },
    [showToast]
  );

  const updateAppSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const updated: AppSettings = { ...settingsRef.current, ...partial };
    settingsRef.current = updated;
    setSettings(updated);
    await saveSettings(updated);

    if (partial.dailyGoalSeconds !== undefined) {
      const todayKey = getLocalDateKey(Date.now());
      const goal = await upsertDailyGoal(todayKey, partial.dailyGoalSeconds);
      setTodayGoal(goal);
    }

    // If timer is idle and duration changed, update displayed duration atomically
    if (timerRef.current.status === 'idle') {
      const newDuration = getDurationForMode(timerRef.current.sessionType, updated);
      const nextTimer = { ...timerRef.current, totalDurationSeconds: newDuration };
      timerRef.current = nextTimer;
      setTimer(nextTimer);
      setRemainingSeconds(newDuration);
    }
  }, []);

  const updateTodayGoal = useCallback(async (targetSeconds: number) => {
    const todayKey = getLocalDateKey(Date.now());
    const goal = await upsertDailyGoal(todayKey, targetSeconds);
    setTodayGoal(goal);
    const updated = { ...settingsRef.current, dailyGoalSeconds: targetSeconds };
    setSettings(updated);
    await saveSettings(updated);
  }, []);

  const addSavedColor = useCallback(
    async (color: string): Promise<boolean> => {
      const upper = color.trim().toUpperCase();
      if (savedColorsRef.current.some((c) => c.toUpperCase() === upper)) {
        showToast('Color already saved');
        return false;
      }
      const next = [...savedColorsRef.current, upper];
      setSavedColors(next);
      await saveSavedColors(next);
      showToast('Color saved');
      return true;
    },
    [showToast]
  );

  const removeSavedColor = useCallback(
    async (color: string) => {
      const upper = color.trim().toUpperCase();
      const next = savedColorsRef.current.filter((c) => c.toUpperCase() !== upper);
      setSavedColors(next);
      await saveSavedColors(next);
      showToast('Color removed');
    },
    [showToast]
  );

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      await cancelAllTimerNotifications();
      await restoreDatabaseBackup(payload);
      const [loadedSubjects, loadedSessions, loadedSettings] = await Promise.all([
        getAllSubjects(),
        getAllSessions(),
        getSettings(),
      ]);
      const todayKey = getLocalDateKey(Date.now());
      const loadedGoal = await getDailyGoalForDate(
        todayKey,
        loadedSettings.dailyGoalSeconds
      );
      setSubjects(loadedSubjects);
      setSessions(loadedSessions);
      setSettings(loadedSettings);
      setTodayGoal(loadedGoal);
      const idle = createIdleTimer('focus', null, loadedSettings);
      setTimer(idle);
      setRemainingSeconds(idle.totalDurationSeconds);
      await saveActiveTimerState(null);
      showToast('Backup restored');
    },
    [showToast]
  );

  const wipeAllData = useCallback(async () => {
    await cancelAllTimerNotifications();
    await clearAllData();
    setSessions([]);
    const todayKey = getLocalDateKey(Date.now());
    const goal = await getDailyGoalForDate(todayKey, settingsRef.current.dailyGoalSeconds);
    setTodayGoal(goal);
    const idle = createIdleTimer(
      'focus',
      timerRef.current.subjectId,
      settingsRef.current,
      0
    );
    setTimer(idle);
    setRemainingSeconds(idle.totalDurationSeconds);
    showToast('All session data cleared');
  }, [showToast]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === timer.subjectId) ?? null,
    [subjects, timer.subjectId]
  );

  const dismissGoalCelebration = useCallback(() => setGoalJustReached(false), []);

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      subjects,
      sessions,
      settings,
      todayGoal,
      savedColors,
      timer,
      remainingSeconds,
      stopwatchElapsedMs,
      selectedSubject,
      goalJustReached,
      toastMessage,
      toastAction,
      showToast,
      dismissToast,
      dismissGoalCelebration,
      setSessionMode,
      selectSubject,
      setSessionTitle,
      startTimer,
      pauseTimer,
      resumeTimer,
      stopTimer,
      resetTimer,
      skipBreak,
      recordLap,
      addSubject,
      editSubject,
      removeSubject,
      removeSession,
      updateAppSettings,
      updateTodayGoal,
      addSavedColor,
      removeSavedColor,
      restoreFromBackup,
      wipeAllData,
    }),
    [
      isReady,
      subjects,
      sessions,
      settings,
      todayGoal,
      savedColors,
      timer,
      remainingSeconds,
      stopwatchElapsedMs,
      selectedSubject,
      goalJustReached,
      toastMessage,
      toastAction,
      showToast,
      dismissToast,
      dismissGoalCelebration,
      setSessionMode,
      selectSubject,
      setSessionTitle,
      startTimer,
      pauseTimer,
      resumeTimer,
      stopTimer,
      resetTimer,
      skipBreak,
      recordLap,
      addSubject,
      editSubject,
      removeSubject,
      removeSession,
      updateAppSettings,
      updateTodayGoal,
      addSavedColor,
      removeSavedColor,
      restoreFromBackup,
      wipeAllData,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <ThemeProvider themeMode={settings.themeMode} accentColor={settings.accentColor}>
        {children}
      </ThemeProvider>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
