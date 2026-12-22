import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ChevronDown,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircularProgress } from '@/components/CircularProgress';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { hexToRgba } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { SessionType } from '@/types';
import { computeDailyStreak, computeTodayOverview } from '@/utils/analytics';
import { formatDuration, formatTimerClock } from '@/utils/date';

const MODE_TABS: Array<{ key: SessionType; label: string }> = [
  { key: 'focus', label: 'Focus' },
  { key: 'short_break', label: 'Short Break' },
  { key: 'long_break', label: 'Long Break' },
];

export default function FocusScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {
    sessions,
    timer,
    remainingSeconds,
    selectedSubject,
    todayGoal,
    goalJustReached,
    dismissGoalCelebration,
    setSessionMode,
    selectSubject,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    skipBreak,
  } = useApp();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);

  const todayStats = useMemo(() => computeTodayOverview(sessions), [sessions]);
  const streak = useMemo(() => computeDailyStreak(sessions), [sessions]);

  const progress = useMemo(() => {
    if (timer.totalDurationSeconds <= 0) return 0;
    return 1 - remainingSeconds / timer.totalDurationSeconds;
  }, [remainingSeconds, timer.totalDurationSeconds]);

  const ringSize = Math.min(272, Math.max(210, Math.min(width - 72, height * 0.34)));

  const ringColor =
    timer.sessionType === 'focus'
      ? selectedSubject?.color ?? colors.accent
      : colors.success;

  const sessionLabel =
    timer.sessionType === 'focus'
      ? 'Focus Session'
      : timer.sessionType === 'short_break'
      ? 'Short Break'
      : 'Long Break';

  const goalTarget = Math.max(60, todayGoal.targetSeconds);
  const goalPct = Math.min(
    100,
    Math.round((todayStats.totalFocusSeconds / goalTarget) * 100)
  );
  const goalReached = todayStats.totalFocusSeconds >= goalTarget;

  const isIdle = timer.status === 'idle';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isBreak = timer.sessionType !== 'focus';

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Mode Switcher */}
        <View
          style={[
            styles.modeBar,
            {
              backgroundColor: colors.secondaryBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {MODE_TABS.map((tab) => {
            const active = timer.sessionType === tab.key;
            const disabled = !isIdle && !active;
            return (
              <Pressable
                key={tab.key}
                disabled={disabled}
                onPress={() => setSessionMode(tab.key)}
                style={({ pressed }) => [
                  styles.modePill,
                  active && {
                    backgroundColor: colors.elevatedCard,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                  { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    {
                      color: active ? colors.textPrimary : colors.textSecondary,
                      fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Subject Selector */}
        <Pressable
          onPress={() => setSubjectModalOpen(true)}
          style={({ pressed }) => [
            styles.subjectPill,
            {
              backgroundColor: selectedSubject
                ? hexToRgba(selectedSubject.color, 0.1)
                : colors.card,
              borderColor: selectedSubject
                ? hexToRgba(selectedSubject.color, 0.35)
                : colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.subjectDot,
              { backgroundColor: selectedSubject?.color ?? colors.textMuted },
            ]}
          />
          <Text
            style={[styles.subjectText, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {selectedSubject ? selectedSubject.name : 'Select study subject'}
          </Text>
          <ChevronDown size={15} color={colors.textSecondary} />
        </Pressable>

        {/* Subtle Daily Goal Reached Banner */}
        {goalJustReached ? (
          <Pressable
            onPress={dismissGoalCelebration}
            style={[
              styles.goalBanner,
              {
                backgroundColor: colors.successSoft,
                borderColor: hexToRgba(colors.success, 0.4),
              },
            ]}
          >
            <CheckCircle2 size={15} color={colors.success} />
            <Text style={[styles.goalBannerText, { color: colors.success }]}>
              Daily study target reached
            </Text>
          </Pressable>
        ) : null}

        {/* Centerpiece Timer */}
        <View style={styles.timerSection}>
          <CircularProgress
            size={ringSize}
            strokeWidth={4}
            progress={progress}
            trackColor={colors.border}
            progressColor={ringColor}
          >
            <Text style={[styles.sessionTypeLabel, { color: colors.textSecondary }]}>
              {sessionLabel}
            </Text>
            <Text
              style={[
                styles.clockText,
                {
                  color: colors.textPrimary,
                  fontSize: ringSize < 235 ? 48 : 56,
                },
              ]}
            >
              {formatTimerClock(remainingSeconds)}
            </Text>
            <Text style={[styles.stateSubLabel, { color: colors.textMuted }]}>
              {isRunning ? 'In progress' : isPaused ? 'Paused' : 'Ready'}
            </Text>
          </CircularProgress>
        </View>

        {/* Controls */}
        <View style={styles.controlsSection}>
          {isIdle ? (
            <Pressable
              onPress={startTimer}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: ringColor,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Play size={18} color="#0B0D10" fill="#0B0D10" />
              <Text style={styles.primaryButtonText}>
                {isBreak ? 'Start Break' : 'Start Focus'}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.activeControlsRow}>
              <Pressable
                onPress={isRunning ? pauseTimer : resumeTimer}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: ringColor,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                {isRunning ? (
                  <Pause size={18} color="#0B0D10" fill="#0B0D10" />
                ) : (
                  <Play size={18} color="#0B0D10" fill="#0B0D10" />
                )}
                <Text style={styles.primaryButtonText}>
                  {isRunning ? 'Pause' : 'Resume'}
                </Text>
              </Pressable>

              <Pressable
                onPress={stopTimer}
                accessibilityLabel="Stop session"
                style={({ pressed }) => [
                  styles.secondaryIconButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Square size={17} color={colors.danger} />
              </Pressable>

              <Pressable
                onPress={resetTimer}
                accessibilityLabel="Reset timer"
                style={({ pressed }) => [
                  styles.secondaryIconButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <RotateCcw size={17} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}

          {isBreak ? (
            <Pressable
              onPress={skipBreak}
              style={({ pressed }) => [
                styles.skipBreakButton,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <SkipForward size={14} color={colors.textSecondary} />
              <Text style={[styles.skipBreakText, { color: colors.textSecondary }]}>
                Skip break
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Today's Stats Strip */}
        <View
          style={[
            styles.statsCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
              {todayStats.completedFocusSessions}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Sessions
            </Text>
          </View>

          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
              {todayStats.totalFocusSeconds > 0
                ? formatDuration(todayStats.totalFocusSeconds)
                : '0m'}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Focused today
            </Text>
          </View>

          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

          <View style={styles.statItem}>
            <View style={styles.streakRow}>
              <Flame
                size={15}
                color={streak > 0 ? colors.warning : colors.textMuted}
              />
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                {streak}d
              </Text>
            </View>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Streak
            </Text>
          </View>
        </View>

        {/* Daily Goal Progress */}
        <View
          style={[
            styles.goalCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.goalHeader}>
            <Text style={[styles.goalTitle, { color: colors.textSecondary }]}>
              Daily Study Goal
            </Text>
            <Text
              style={[
                styles.goalMeta,
                { color: goalReached ? colors.success : colors.textPrimary },
              ]}
            >
              {formatDuration(todayStats.totalFocusSeconds)} /{' '}
              {formatDuration(goalTarget)} ({goalPct}%)
            </Text>
          </View>
          <View
            style={[styles.goalTrack, { backgroundColor: colors.elevatedCard }]}
          >
            <View
              style={[
                styles.goalFill,
                {
                  width: `${goalPct}%`,
                  backgroundColor: goalReached ? colors.success : colors.accent,
                },
              ]}
            />
          </View>
        </View>
      </ScrollView>

      <SubjectPickerModal
        visible={subjectModalOpen}
        selectedSubjectId={timer.subjectId}
        onSelect={selectSubject}
        onClose={() => setSubjectModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeBar: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 4,
    width: '100%',
    maxWidth: 380,
  },
  modePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeText: {
    fontSize: 13,
  },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 16,
    maxWidth: '85%',
  },
  subjectDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subjectText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  goalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
  },
  goalBannerText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  timerSection: {
    marginVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTypeLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  clockText: {
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  stateSubLabel: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 6,
  },
  controlsSection: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  activeControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 156,
  },
  primaryButtonText: {
    color: '#0B0D10',
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  secondaryIconButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBreakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  skipBreakText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  goalTitle: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  goalMeta: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
  },
  goalTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 3,
  },
});
