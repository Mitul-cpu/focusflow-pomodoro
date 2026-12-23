import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DurationHoldControl } from '@/components/DurationHoldControl';
import { GlassMenuModal } from '@/components/GlassMenuModal';
import { GlassTimerOrb } from '@/components/GlassTimerOrb';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { formatStopwatchClock } from '@/utils/date';

export default function FocusHomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {
    timer,
    settings,
    remainingSeconds,
    stopwatchElapsedMs,
    selectedSubject,
    selectSubject,
    setSessionMode,
    setSessionTitle,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    skipBreak,
    recordLap,
    updateAppSettings,
  } = useApp();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState<number | null>(null);

  const surroundOpacity = useRef(new Animated.Value(1)).current;

  const handleAdjustingChange = (adjusting: boolean) => {
    setIsAdjusting(adjusting);
    if (!adjusting) {
      setPreviewMinutes(null);
    }
    Animated.timing(surroundOpacity, {
      toValue: adjusting ? 0.25 : 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  const handleCommitMinutes = async (minutes: number) => {
    setPreviewMinutes(null);
    if (minutes === 0) {
      setSessionMode('stopwatch');
      return;
    }
    if (timer.sessionType === 'stopwatch') {
      setSessionMode('focus');
    }
    await updateAppSettings({ focusDurationMinutes: minutes });
  };

  const progress = useMemo(() => {
    if (timer.sessionType === 'stopwatch' || timer.totalDurationSeconds <= 0) {
      return 0;
    }
    return 1 - remainingSeconds / timer.totalDurationSeconds;
  }, [timer.sessionType, remainingSeconds, timer.totalDurationSeconds]);

  const ringSize = Math.min(264, Math.max(216, Math.min(width - 80, height * 0.33)));

  const isIdle = timer.status === 'idle';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isStopwatch = timer.sessionType === 'stopwatch';
  const isBreak = timer.sessionType === 'short_break' || timer.sessionType === 'long_break';

  const selectedDurationMinutes = isStopwatch ? 0 : settings.focusDurationMinutes;

  const ringMode: 'timer' | 'stopwatch' =
    isAdjusting && previewMinutes !== null
      ? previewMinutes === 0
        ? 'stopwatch'
        : 'timer'
      : isStopwatch
      ? 'stopwatch'
      : 'timer';

  const liveRemainingSeconds =
    isAdjusting && previewMinutes !== null && previewMinutes > 0
      ? previewMinutes * 60
      : remainingSeconds;

  const liveStopwatchMs =
    isAdjusting && previewMinutes === 0 ? 0 : stopwatchElapsedMs;

  const modeLabel =
    ringMode === 'stopwatch'
      ? 'Stopwatch'
      : timer.sessionType === 'short_break'
      ? 'Short break'
      : timer.sessionType === 'long_break'
      ? 'Long break'
      : '';

  const primaryLabel = isIdle
    ? isStopwatch
      ? 'Start'
      : isBreak
      ? 'Start Break'
      : 'Start Focus'
    : isRunning
    ? 'Pause'
    : 'Resume';

  const handlePrimaryPress = () => {
    if (isIdle) {
      void startTimer();
    } else if (isRunning) {
      void pauseTimer();
    } else {
      void resumeTimer();
    }
  };

  const laps = timer.laps ?? [];

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(28, insets.bottom + 20),
        },
      ]}
    >
      {/* Top Bar: Subtle mode indicator on left, clean 2-line hamburger on right */}
      <Animated.View style={[styles.topHeader, { opacity: surroundOpacity }]}>
        <Text style={[styles.modeIndicator, { color: colors.textSecondary }]}>
          {modeLabel}
        </Text>
        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityLabel="Open menu"
          style={({ pressed }) => [
            styles.hamburgerBtn,
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <View style={styles.hamburgerLines}>
            <View
              style={[styles.hamburgerLineTop, { backgroundColor: colors.textPrimary }]}
            />
            <View
              style={[styles.hamburgerLineBottom, { backgroundColor: colors.textPrimary }]}
            />
          </View>
        </Pressable>
      </Animated.View>

      {/* Tag Selector & Optional Session Title */}
      <Animated.View style={[styles.contextBlock, { opacity: surroundOpacity }]}>
        <Pressable
          onPress={() => setSubjectModalOpen(true)}
          style={({ pressed }) => [
            styles.tagTrigger,
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
          {selectedSubject ? (
            <View
              style={[styles.tagColorDot, { backgroundColor: selectedSubject.color }]}
            />
          ) : null}
          <Text
            style={[
              styles.tagText,
              {
                color: selectedSubject ? colors.textPrimary : colors.textSecondary,
                fontFamily: selectedSubject ? 'Inter_600SemiBold' : 'Inter_500Medium',
              },
            ]}
            numberOfLines={1}
          >
            {selectedSubject ? selectedSubject.name : 'Select a tag'}
          </Text>
          <ChevronRight
            size={15}
            color={selectedSubject ? colors.textPrimary : colors.textSecondary}
          />
        </Pressable>

        <TextInput
          value={timer.title ?? ''}
          onChangeText={setSessionTitle}
          placeholder="Session title (optional)"
          placeholderTextColor={colors.textMuted}
          maxLength={60}
          style={[
            styles.titleInput,
            {
              color: colors.textPrimary,
              borderBottomColor: colors.border,
            },
          ]}
        />
      </Animated.View>

      {/* Center Ring Indicator (clearly visible while adjusting, updates live) */}
      <View style={styles.heroCenter}>
        <GlassTimerOrb
          size={ringSize}
          mode={ringMode}
          progress={isAdjusting ? 0 : progress}
          remainingSeconds={liveRemainingSeconds}
          stopwatchElapsedMs={liveStopwatchMs}
          laps={laps}
        />

        {/* Minimal Compact Lap Strip (Stopwatch mode when splits exist) */}
        {isStopwatch && laps.length > 0 ? (
          <View style={[styles.lapStrip, { backgroundColor: colors.card }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.lapListContent}
            >
              {laps.slice(0, 2).map((lap) => (
                <View key={lap.id} style={styles.lapRow}>
                  <Text style={[styles.lapLabel, { color: colors.textSecondary }]}>
                    Lap {lap.lapNumber}
                  </Text>
                  <Text style={[styles.lapDot, { color: colors.textMuted }]}>
                    •
                  </Text>
                  <Text style={[styles.lapTime, { color: colors.textPrimary }]}>
                    {formatStopwatchClock(lap.splitMs)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>

      {/* Bottom Area: Hold 1s Trigger + Ambient Scroller ABOVE Start Button */}
      <View style={styles.bottomArea}>
        {isIdle && !isBreak ? (
          <DurationHoldControl
            selectedMinutes={selectedDurationMinutes}
            enabled={isIdle && !isBreak}
            onAdjustingChange={handleAdjustingChange}
            onPreviewMinutes={setPreviewMinutes}
            onCommitMinutes={handleCommitMinutes}
          />
        ) : null}

        <Animated.View style={[styles.controlsWrap, { opacity: surroundOpacity }]}>
          {isStopwatch ? (
            <View style={styles.stopwatchControlsRow}>
              <Pressable
                onPress={handlePrimaryPress}
                style={({ pressed }) => [
                  styles.stopwatchPrimaryBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={styles.primaryCtaText}>{primaryLabel}</Text>
              </Pressable>

              {isRunning ? (
                <Pressable
                  onPress={() => void recordLap()}
                  style={({ pressed }) => [
                    styles.stopwatchSecondaryBtn,
                    {
                      backgroundColor: colors.card,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
                    Lap
                  </Text>
                </Pressable>
              ) : isPaused ? (
                <Pressable
                  onPress={() => void resetTimer()}
                  style={({ pressed }) => [
                    styles.stopwatchSecondaryBtn,
                    {
                      backgroundColor: colors.card,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
                    Reset
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              <Pressable
                onPress={handlePrimaryPress}
                style={({ pressed }) => [
                  styles.primaryCta,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={styles.primaryCtaText}>{primaryLabel}</Text>
              </Pressable>

              {!isIdle || isBreak ? (
                <View style={styles.activeSecondaryRow}>
                  {!isIdle ? (
                    <>
                      <Pressable
                        onPress={() => void stopTimer()}
                        style={({ pressed }) => [
                          styles.subtleAction,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Text style={[styles.subtleActionText, { color: colors.textSecondary }]}>
                          Stop
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void resetTimer()}
                        style={({ pressed }) => [
                          styles.subtleAction,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Text style={[styles.subtleActionText, { color: colors.textSecondary }]}>
                          Reset
                        </Text>
                      </Pressable>
                    </>
                  ) : null}
                  {isBreak ? (
                    <Pressable
                      onPress={() => void skipBreak()}
                      style={({ pressed }) => [
                        styles.subtleAction,
                        { opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={[styles.subtleActionText, { color: colors.textSecondary }]}>
                        Skip break
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </>
          )}
        </Animated.View>
      </View>

      <SubjectPickerModal
        visible={subjectModalOpen}
        selectedSubjectId={timer.subjectId}
        onSelect={selectSubject}
        onClose={() => setSubjectModalOpen(false)}
      />

      <GlassMenuModal
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigate={(route) => router.push(route)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 22,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  modeIndicator: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  hamburgerBtn: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 4,
  },
  hamburgerLines: {
    width: 20,
    gap: 6,
    alignItems: 'flex-end',
  },
  hamburgerLineTop: {
    width: 20,
    height: 1.5,
    borderRadius: 1,
  },
  hamburgerLineBottom: {
    width: 14,
    height: 1.5,
    borderRadius: 1,
  },
  contextBlock: {
    marginTop: 4,
    alignItems: 'flex-start',
    gap: 2,
  },
  tagTrigger: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 8,
    maxWidth: '100%',
  },
  tagColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 15,
    flexShrink: 1,
  },
  titleInput: {
    width: '100%',
    minHeight: 44,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapStrip: {
    marginTop: 12,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 62,
  },
  lapListContent: {
    gap: 4,
    alignItems: 'center',
  },
  lapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lapLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  lapDot: {
    fontSize: 12,
  },
  lapTime: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  bottomArea: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  controlsWrap: {
    alignItems: 'center',
    width: '100%',
  },
  primaryCta: {
    width: 160,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    color: '#0F2A27',
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  stopwatchControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stopwatchPrimaryBtn: {
    width: 136,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopwatchSecondaryBtn: {
    width: 100,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  activeSecondaryRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  subtleAction: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleActionText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
});
