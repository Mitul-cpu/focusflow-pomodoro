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

// Strictly fixed vertical slot heights so the dial never moves or resizes in any state
const HEADER_HEIGHT = 44;
const CONTEXT_TOP_GAP = 4;
const CONTEXT_HEIGHT = 92; // 44 tag row + 4 gap + 44 title input
const LAP_TOP_GAP = 8;
const LAP_SLOT_HEIGHT = 104;
const SCROLLER_SLOT_HEIGHT = 56;
const CONTROLS_TOP_GAP = 10;
const CONTROLS_SLOT_HEIGHT = 62;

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
    skipBreak,
    recordLap,
    updateAppSettings,
  } = useApp();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState<number | null>(null);
  const [smoothProgress, setSmoothProgress] = useState(0);

  const surroundOpacity = useRef(new Animated.Value(1)).current;
  const lapFadeAnim = useRef(new Animated.Value(0)).current;
  const lapTranslateAnim = useRef(new Animated.Value(6)).current;

  const isIdle = timer.status === 'idle';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isStopwatch = timer.sessionType === 'stopwatch';
  const isBreak = timer.sessionType === 'short_break' || timer.sessionType === 'long_break';
  const showScroller = isIdle && !isBreak;

  const scrollerOpacity = useRef(new Animated.Value(showScroller ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(scrollerOpacity, {
      toValue: showScroller ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [showScroller, scrollerOpacity]);

  const laps = timer.laps ?? [];

  useEffect(() => {
    if (isStopwatch && laps.length > 0) {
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
  }, [laps.length, isStopwatch, lapFadeAnim, lapTranslateAnim]);

  // Smooth continuous ring progress while focus/break timer is running or paused
  useEffect(() => {
    if (isStopwatch || timer.totalDurationSeconds <= 0) {
      setSmoothProgress(0);
      return;
    }

    const totalMs = timer.totalDurationSeconds * 1000;

    if (timer.status === 'idle') {
      setSmoothProgress(0);
      return;
    }

    if (timer.status === 'paused') {
      const remMs = timer.pausedRemainingMs ?? totalMs;
      setSmoothProgress(Math.max(0, Math.min(1, 1 - remMs / totalMs)));
      return;
    }

    if (timer.status === 'running' && timer.endTimeMs !== null) {
      const endMs = timer.endTimeMs;
      const update = () => {
        const remMs = Math.max(0, endMs - Date.now());
        setSmoothProgress(Math.max(0, Math.min(1, 1 - remMs / totalMs)));
      };
      update();
      const id = setInterval(update, 64);
      return () => clearInterval(id);
    }
  }, [
    isStopwatch,
    timer.status,
    timer.endTimeMs,
    timer.pausedRemainingMs,
    timer.totalDurationSeconds,
  ]);

  const handleAdjustingChange = (adjusting: boolean) => {
    setIsAdjusting(adjusting);
    if (!adjusting) {
      setPreviewMinutes(null);
    }
    Animated.timing(surroundOpacity, {
      toValue: adjusting ? 0.32 : 1,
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

  // Fixed ringSize guaranteed to fit inside the fixed-chrome viewport without shifting
  const padTop = insets.top + 10;
  const padBottom = Math.max(20, insets.bottom + 12);
  const nonDialHeight =
    padTop +
    padBottom +
    HEADER_HEIGHT +
    CONTEXT_TOP_GAP +
    CONTEXT_HEIGHT +
    LAP_TOP_GAP +
    LAP_SLOT_HEIGHT +
    SCROLLER_SLOT_HEIGHT +
    CONTROLS_TOP_GAP +
    CONTROLS_SLOT_HEIGHT;

  const ringSize = useMemo(() => {
    const availForSvg = Math.max(168, height - nonDialHeight - 16);
    const maxByHeight = availForSvg - 20; // subtract svg padding (10 * 2)
    const maxByWidth = width - 84;
    return Math.round(Math.min(256, Math.max(160, Math.min(maxByWidth, maxByHeight))));
  }, [height, width, nonDialHeight]);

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

  // Removed "Stopwatch" label at top left per spec
  const modeLabel =
    ringMode === 'timer' && timer.sessionType === 'short_break'
      ? 'Short break'
      : ringMode === 'timer' && timer.sessionType === 'long_break'
      ? 'Long break'
      : '';

  const accentTextColor = getContrastTextColor(colors.accent);

  const handlePrimaryPress = () => {
    if (isIdle) {
      void startTimer();
    } else if (isRunning) {
      void pauseTimer();
    } else {
      void resumeTimer();
    }
  };

  const hideTagLabel = subjectModalOpen;

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: padTop,
          paddingBottom: padBottom,
        },
      ]}
    >
      {/* 1. Fixed Header Slot (44px) */}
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

      {/* 2. Fixed Tag & Session Title Slot (92px) */}
      <Animated.View style={[styles.contextBlock, { opacity: surroundOpacity }]}>
        <Pressable
          disabled={!isIdle}
          onPress={() => setSubjectModalOpen(true)}
          accessibilityLabel={
            selectedSubject ? `Tag ${selectedSubject.name}` : 'Select a tag'
          }
          style={({ pressed }) => [
            styles.tagTrigger,
            {
              opacity: hideTagLabel ? 0 : !isIdle ? 0.55 : pressed ? 0.65 : 1,
            },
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

      {/* 3. Fixed Center Dial Slot (flex: 1, never changes box dimensions) */}
      <View style={styles.heroArea}>
        <GlassTimerOrb
          size={ringSize}
          mode={ringMode}
          progress={isAdjusting ? 0 : smoothProgress}
          remainingSeconds={liveRemainingSeconds}
          stopwatchElapsedMs={liveStopwatchMs}
          showSeconds={ringMode === 'timer' && !isAdjusting && (isRunning || isPaused)}
        />
      </View>

      {/* 4. Fixed Lap List Slot (104px, always reserved; laps scroll inside without pushing siblings) */}
      <View style={styles.lapSlot}>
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
        ) : isBreak && isIdle ? (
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

      {/* 5. Fixed Horizontal Scroller Slot (56px, always reserved; fades out/in over 250ms) */}
      <Animated.View
        pointerEvents={showScroller ? 'auto' : 'none'}
        style={[styles.scrollerSlot, { opacity: scrollerOpacity }]}
      >
        <DurationHoldControl
          selectedMinutes={selectedDurationMinutes}
          enabled={showScroller}
          onAdjustingChange={handleAdjustingChange}
          onPreviewMinutes={setPreviewMinutes}
          onCommitMinutes={handleCommitMinutes}
        />
      </Animated.View>

      {/* 6. Fixed Controls Slot (62px) */}
      <Animated.View style={[styles.controlsSlot, { opacity: surroundOpacity }]}>
        {isStopwatch ? (
          isIdle ? (
            <Pressable
              onPress={handlePrimaryPress}
              accessibilityLabel="Start stopwatch"
              style={({ pressed }) => [
                styles.primaryCta,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
                Start
              </Text>
            </Pressable>
          ) : isRunning ? (
            // Stopwatch Running: Pause (left) + Lap (right)
            <View style={styles.stopwatchControlsRow}>
              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel="Pause stopwatch"
                style={({ pressed }) => [
                  styles.stopwatchBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
                  Pause
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void recordLap()}
                accessibilityLabel="Record lap"
                style={({ pressed }) => [
                  styles.stopwatchBtnSecondary,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
                  Lap
                </Text>
              </Pressable>
            </View>
          ) : (
            // Stopwatch Paused: Stop (left) + Resume (right)
            <View style={styles.stopwatchControlsRow}>
              <Pressable
                onPress={() => void stopTimer()}
                accessibilityLabel="Stop stopwatch"
                style={({ pressed }) => [
                  styles.stopwatchBtnSecondary,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.danger }]}>
                  Stop
                </Text>
              </Pressable>

              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel="Resume stopwatch"
                style={({ pressed }) => [
                  styles.stopwatchBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
                  Resume
                </Text>
              </Pressable>
            </View>
          )
        ) : isIdle ? (
          <Pressable
            onPress={handlePrimaryPress}
            accessibilityLabel={isBreak ? 'Start Break' : 'Start Focus'}
            style={({ pressed }) => [
              styles.primaryCta,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.primaryCtaText, { color: accentTextColor }]}>
              {isBreak ? 'Start Break' : 'Start Focus'}
            </Text>
          </Pressable>
        ) : (
          // Focus / Break Active: Pause/Resume + Stop icon buttons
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
    height: HEADER_HEIGHT,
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
    marginTop: CONTEXT_TOP_GAP,
    height: CONTEXT_HEIGHT,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  tagTrigger: {
    height: 44,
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
    height: 44,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  heroArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapSlot: {
    marginTop: LAP_TOP_GAP,
    height: LAP_SLOT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapStrip: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    width: 232,
    height: LAP_SLOT_HEIGHT,
    overflow: 'hidden',
  },
  lapListContent: {
    paddingVertical: 4,
  },
  lapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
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
  scrollerSlot: {
    height: SCROLLER_SLOT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsSlot: {
    marginTop: CONTROLS_TOP_GAP,
    height: CONTROLS_SLOT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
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
  stopwatchBtn: {
    width: 128,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopwatchBtnSecondary: {
    width: 112,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  subtleAction: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleActionText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
});
