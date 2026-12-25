import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Pause, Play, Square } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DurationHoldControl } from '@/components/DurationHoldControl';
import { GlassMenuModal } from '@/components/GlassMenuModal';
import { GlassTimerOrb } from '@/components/GlassTimerOrb';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { getContrastTextColor } from '@/theme/colors';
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
  const lapFadeAnim = useRef(new Animated.Value(0)).current;
  const lapTranslateAnim = useRef(new Animated.Value(8)).current;

  const laps = timer.laps ?? [];

  useEffect(() => {
    if (timer.sessionType === 'stopwatch' && laps.length > 0) {
      lapFadeAnim.setValue(0.35);
      lapTranslateAnim.setValue(6);
      Animated.parallel([
        Animated.timing(lapFadeAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(lapTranslateAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 220,
          friction: 20,
        }),
      ]).start();
    }
  }, [laps.length, timer.sessionType, lapFadeAnim, lapTranslateAnim]);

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

  const accentTextColor = getContrastTextColor(colors.accent);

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

      {/* Tag Selector & Session Title (locked while session is active/paused) */}
      <Animated.View style={[styles.contextBlock, { opacity: surroundOpacity }]}>
        <Pressable
          disabled={!isIdle}
          onPress={() => setSubjectModalOpen(true)}
          accessibilityLabel={
            selectedSubject ? `Tag ${selectedSubject.name}` : 'Select a tag'
          }
          style={({ pressed }) => [
            styles.tagTrigger,
            { opacity: !isIdle ? 0.55 : pressed ? 0.65 : 1 },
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
        </Pressable>

        <TextInput
          value={timer.title ?? ''}
          editable={isIdle}
          onChangeText={setSessionTitle}
          placeholder="Session title"
          placeholderTextColor={colors.textMuted}
          maxLength={60}
          style={[
            styles.titleInput,
            {
              color: colors.textPrimary,
              borderBottomColor: colors.border,
              opacity: isIdle ? 1 : 0.55,
            },
          ]}
        />
      </Animated.View>

      {/* Center Ring Indicator */}
      <View style={styles.heroCenter}>
        <GlassTimerOrb
          size={ringSize}
          mode={ringMode}
          progress={isAdjusting ? 0 : progress}
          remainingSeconds={liveRemainingSeconds}
          stopwatchElapsedMs={liveStopwatchMs}
          laps={laps}
        />

        {/* Scrollable Lap List (visible in Dark, Light, and System modes) */}
        {isStopwatch && laps.length > 0 ? (
          <Animated.View
            style={[
              styles.lapStrip,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: lapFadeAnim,
                transform: [{ translateY: lapTranslateAnim }],
              },
            ]}
          >
            <ScrollView
              nestedScrollEnabled
              bounces
              showsVerticalScrollIndicator
              contentContainerStyle={styles.lapListContent}
            >
              {laps.map((lap, idx) => (
                <View
                  key={lap.id}
                  style={[
                    styles.lapRow,
                    idx < laps.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.border,
                    },
                  ]}
                >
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
          </Animated.View>
        ) : null}
      </View>

      {/* Bottom Area: Minimal Red Scale Indicator | ABOVE Start Button */}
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
                accessibilityLabel={primaryLabel}
                style={({ pressed }) => [
                  styles.stopwatchPrimaryBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
                  {primaryLabel}
                </Text>
              </Pressable>

              {isRunning ? (
                <Pressable
                  onPress={() => void recordLap()}
                  accessibilityLabel="Record lap"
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
                  accessibilityLabel="Save and reset stopwatch"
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
          ) : isIdle ? (
            <>
              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel={primaryLabel}
                style={({ pressed }) => [
                  styles.primaryCta,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
                  {primaryLabel}
                </Text>
              </Pressable>

              {isBreak ? (
                <Pressable
                  onPress={() => void skipBreak()}
                  style={({ pressed }) => [
                    styles.subtleAction,
                    { opacity: pressed ? 0.6 : 1, marginTop: 8 },
                  ]}
                >
                  <Text style={[styles.subtleActionText, { color: colors.textSecondary }]}>
                    Skip break
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <View style={styles.activeIconRow}>
              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel={isRunning ? 'Pause session' : 'Resume session'}
                style={({ pressed }) => [
                  styles.iconControlPrimary,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                {isRunning ? (
                  <Pause size={22} color={accentTextColor} fill={accentTextColor} />
                ) : (
                  <Play size={22} color={accentTextColor} fill={accentTextColor} />
                )}
              </Pressable>

              <Pressable
                onPress={() => void stopTimer()}
                accessibilityLabel="Stop session"
                style={({ pressed }) => [
                  styles.iconControlSecondary,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Square size={19} color={colors.danger} fill={colors.danger} />
              </Pressable>
            </View>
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
    marginTop: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    width: 220,
    maxHeight: 112,
    overflow: 'hidden',
  },
  lapListContent: {
    paddingVertical: 4,
  },
  lapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
    gap: 8,
  },
  lapLabel: {
    fontSize: 13,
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
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  activeIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  iconControlPrimary: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconControlSecondary: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopwatchControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stopwatchPrimaryBtn: {
    width: 136,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopwatchSecondaryBtn: {
    width: 100,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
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
