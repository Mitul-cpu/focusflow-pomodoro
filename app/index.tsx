import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ChevronDown, Flag, Pause, Play, Square } from 'lucide-react-native';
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
const HEADER_HEIGHT = 48;
const CONTEXT_TOP_GAP = 8;
const CONTEXT_HEIGHT = 97; // 48 tag row + 1 divider + 48 title input
const LAP_TOP_GAP = 8;
const LAP_SLOT_HEIGHT = 112;
const SCROLLER_SLOT_HEIGHT = 56;
const CONTROLS_TOP_GAP = 12;
const CONTROLS_SLOT_HEIGHT = 64;
const LONG_PRESS_STOP_MS = 600;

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
    showToast,
  } = useApp();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState<number | null>(null);
  const [smoothProgress, setSmoothProgress] = useState(0);

  const surroundOpacity = useRef(new Animated.Value(1)).current;
  const lapFadeAnim = useRef(new Animated.Value(0)).current;
  const lapTranslateAnim = useRef(new Animated.Value(6)).current;
  const stopHoldProgress = useRef(new Animated.Value(0)).current;
  const stopHoldCompletedRef = useRef(false);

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

  // Identify fastest (green) & slowest (red) splits when at least 2 distinct laps exist
  const { fastestLapId, slowestLapId } = useMemo(() => {
    if (laps.length < 2) return { fastestLapId: null, slowestLapId: null };
    let minLap = laps[0];
    let maxLap = laps[0];
    for (const lap of laps) {
      if (lap.splitMs < minLap.splitMs) minLap = lap;
      if (lap.splitMs > maxLap.splitMs) maxLap = lap;
    }
    if (minLap.splitMs === maxLap.splitMs) {
      return { fastestLapId: null, slowestLapId: null };
    }
    return { fastestLapId: minLap.id, slowestLapId: maxLap.id };
  }, [laps]);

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
      toValue: adjusting ? 0.35 : 1,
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
  const padTop = insets.top + 8;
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
    const maxByHeight = availForSvg - 24; // subtract svg padding (12 * 2)
    const maxByWidth = width - 84;
    return Math.round(Math.min(256, Math.max(156, Math.min(maxByWidth, maxByHeight))));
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

  // No "Stopwatch" label per spec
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

  // Focus Stop button requires long press (600ms) with smooth progress fill
  const handleStopPressIn = () => {
    stopHoldCompletedRef.current = false;
    stopHoldProgress.setValue(0);
    Animated.timing(stopHoldProgress, {
      toValue: 1,
      duration: LONG_PRESS_STOP_MS,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        stopHoldCompletedRef.current = true;
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
        stopHoldProgress.setValue(0);
        void stopTimer();
      }
    });
  };

  const handleStopPressOut = () => {
    if (!stopHoldCompletedRef.current) {
      stopHoldProgress.stopAnimation();
      Animated.timing(stopHoldProgress, {
        toValue: 0,
        duration: 140,
        useNativeDriver: false,
      }).start();
      showToast('Hold Stop to end session');
    }
  };

  const stopFillWidth = stopHoldProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: padTop,
          paddingBottom: padBottom,
        },
      ]}
    >
      {/* 1. Fixed Header Slot (48px) */}
      <Animated.View style={[styles.topHeader, { opacity: surroundOpacity }]}>
        <Text style={[styles.modeIndicator, { color: colors.textSecondary }]}>
          {modeLabel}
        </Text>
        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityLabel="Open menu"
          style={({ pressed }) => [
            styles.hamburgerBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.glassBorder,
              shadowColor: colors.shadowColor,
              opacity: pressed ? 0.72 : 1,
            },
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

      {/* 2. Single Card for Tag & Title (97px fixed) */}
      <Animated.View
        style={[
          styles.contextCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.glassBorder,
            shadowColor: colors.shadowColor,
            opacity: surroundOpacity,
          },
        ]}
      >
        <Pressable
          disabled={!isIdle}
          onPress={() => setSubjectModalOpen(true)}
          accessibilityLabel={
            selectedSubject ? `Tag ${selectedSubject.name}` : 'Select a tag'
          }
          style={({ pressed }) => [
            styles.tagRow,
            {
              opacity: subjectModalOpen ? 0 : !isIdle ? 0.55 : pressed ? 0.65 : 1,
            },
          ]}
        >
          <View style={styles.tagRowLeft}>
            <View
              style={[
                styles.tagColorDot,
                {
                  backgroundColor: selectedSubject
                    ? selectedSubject.color
                    : colors.textMuted,
                },
              ]}
            />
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
          </View>
          <ChevronDown size={18} strokeWidth={1.8} color={colors.textSecondary} />
        </Pressable>

        <View style={[styles.cardDivider, { backgroundColor: colors.divider }]} />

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
          laps={ringMode === 'stopwatch' ? laps : []}
        />
      </View>

      {/* 4. Fixed Lap List Slot (112px, solid card, dark text & dividers in light mode) */}
      <View style={styles.lapSlot}>
        {isStopwatch && laps.length > 0 ? (
          <Animated.View
            style={[
              styles.lapCard,
              {
                backgroundColor: colors.cardSolid,
                borderColor: colors.border,
                shadowColor: colors.shadowColor,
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
              {laps.map((lap, idx) => {
                const isFastest = lap.id === fastestLapId;
                const isSlowest = lap.id === slowestLapId;
                return (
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
                    <View style={styles.lapLeft}>
                      <Text style={[styles.lapLabel, { color: colors.textPrimary }]}>
                        Lap {lap.lapNumber}
                      </Text>
                      {isFastest ? (
                        <View
                          style={[
                            styles.lapBadge,
                            { backgroundColor: colors.successSoft },
                          ]}
                        >
                          <Text style={[styles.lapBadgeText, { color: colors.success }]}>
                            Fastest
                          </Text>
                        </View>
                      ) : isSlowest ? (
                        <View
                          style={[
                            styles.lapBadge,
                            { backgroundColor: colors.dangerSoft },
                          ]}
                        >
                          <Text style={[styles.lapBadgeText, { color: colors.danger }]}>
                            Slowest
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.lapTime, { color: colors.textPrimary }]}>
                      {formatStopwatchClock(lap.splitMs)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </Animated.View>
        ) : isBreak && isIdle ? (
          <Pressable
            onPress={() => void skipBreak()}
            style={({ pressed }) => [
              styles.subtleAction,
              { opacity: pressed ? 0.65 : 1 },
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

      {/* 6. Fixed Controls Slot (64px) — Icon + Text Pill Buttons in BOTH modes */}
      <Animated.View style={[styles.controlsSlot, { opacity: surroundOpacity }]}>
        {isStopwatch ? (
          isIdle ? (
            <Pressable
              onPress={handlePrimaryPress}
              accessibilityLabel="Start stopwatch"
              style={({ pressed }) => [
                styles.primaryPill,
                {
                  backgroundColor: colors.accent,
                  shadowColor: colors.shadowColor,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <Play size={18} strokeWidth={2} color={accentTextColor} />
              <Text style={[styles.primaryPillText, { color: accentTextColor }]}>
                Start
              </Text>
            </Pressable>
          ) : isRunning ? (
            // Stopwatch Running: Pause (left) + Lap (flag icon, right)
            <View style={styles.dualRow}>
              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel="Pause stopwatch"
                style={({ pressed }) => [
                  styles.dualPrimaryPill,
                  {
                    backgroundColor: colors.accent,
                    shadowColor: colors.shadowColor,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Pause size={18} strokeWidth={2} color={accentTextColor} />
                <Text style={[styles.primaryPillText, { color: accentTextColor }]}>
                  Pause
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void recordLap()}
                accessibilityLabel="Record lap"
                style={({ pressed }) => [
                  styles.dualSecondaryPill,
                  {
                    backgroundColor: colors.cardSolid,
                    borderColor: colors.border,
                    shadowColor: colors.shadowColor,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Flag size={18} strokeWidth={1.9} color={colors.textPrimary} />
                <Text style={[styles.secondaryPillText, { color: colors.textPrimary }]}>
                  Lap
                </Text>
              </Pressable>
            </View>
          ) : (
            // Stopwatch Paused: Stop (left) + Resume (right)
            <View style={styles.dualRow}>
              <Pressable
                onPress={() => void stopTimer()}
                accessibilityLabel="Stop stopwatch"
                style={({ pressed }) => [
                  styles.dualSecondaryPill,
                  {
                    backgroundColor: colors.cardSolid,
                    borderColor: colors.border,
                    shadowColor: colors.shadowColor,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Square size={16} strokeWidth={2} color={colors.danger} />
                <Text style={[styles.secondaryPillText, { color: colors.danger }]}>
                  Stop
                </Text>
              </Pressable>

              <Pressable
                onPress={handlePrimaryPress}
                accessibilityLabel="Resume stopwatch"
                style={({ pressed }) => [
                  styles.dualPrimaryPill,
                  {
                    backgroundColor: colors.accent,
                    shadowColor: colors.shadowColor,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Play size={18} strokeWidth={2} color={accentTextColor} />
                <Text style={[styles.primaryPillText, { color: accentTextColor }]}>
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
              styles.primaryPill,
              {
                backgroundColor: colors.accent,
                shadowColor: colors.shadowColor,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Play size={18} strokeWidth={2} color={accentTextColor} />
            <Text style={[styles.primaryPillText, { color: accentTextColor }]}>
              {isBreak ? 'Start Break' : 'Start Focus'}
            </Text>
          </Pressable>
        ) : (
          // Focus / Break Active: Pause/Resume + Stop (long press with fill progress)
          <View style={styles.dualRow}>
            <Pressable
              onPress={handlePrimaryPress}
              accessibilityLabel={isRunning ? 'Pause session' : 'Resume session'}
              style={({ pressed }) => [
                styles.dualPrimaryPill,
                {
                  backgroundColor: colors.accent,
                  shadowColor: colors.shadowColor,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              {isRunning ? (
                <Pause size={18} strokeWidth={2} color={accentTextColor} />
              ) : (
                <Play size={18} strokeWidth={2} color={accentTextColor} />
              )}
              <Text style={[styles.primaryPillText, { color: accentTextColor }]}>
                {isRunning ? 'Pause' : 'Resume'}
              </Text>
            </Pressable>

            <Pressable
              onPressIn={handleStopPressIn}
              onPressOut={handleStopPressOut}
              accessibilityLabel="Hold to stop session"
              accessibilityHint="Long press to end the current focus session"
              style={({ pressed }) => [
                styles.dualSecondaryPill,
                styles.stopHoldPill,
                {
                  backgroundColor: colors.cardSolid,
                  borderColor: colors.border,
                  shadowColor: colors.shadowColor,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.stopFill,
                  {
                    width: stopFillWidth,
                    backgroundColor: colors.dangerSoft,
                  },
                ]}
              />
              <Square size={16} strokeWidth={2} color={colors.danger} />
              <Text style={[styles.secondaryPillText, { color: colors.danger }]}>
                Stop
              </Text>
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
    paddingHorizontal: 20,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: HEADER_HEIGHT,
  },
  modeIndicator: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  hamburgerBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  hamburgerLines: {
    width: 18,
    gap: 5,
    alignItems: 'flex-end',
  },
  hamburgerLineTop: {
    width: 18,
    height: 1.8,
    borderRadius: 1,
  },
  hamburgerLineBottom: {
    width: 12,
    height: 1.8,
    borderRadius: 1,
  },
  contextCard: {
    marginTop: CONTEXT_TOP_GAP,
    height: CONTEXT_HEIGHT,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  tagRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tagRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tagColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tagText: {
    fontSize: 15,
    flexShrink: 1,
  },
  cardDivider: {
    height: 1,
    width: '100%',
  },
  titleInput: {
    height: 48,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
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
    width: '100%',
  },
  lapCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 320,
    height: LAP_SLOT_HEIGHT,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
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
  lapLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lapLabel: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  lapBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  lapBadgeText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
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
  primaryPill: {
    minWidth: 176,
    height: 52,
    paddingHorizontal: 26,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  primaryPillText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  dualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  dualPrimaryPill: {
    minWidth: 136,
    height: 52,
    paddingHorizontal: 22,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  dualSecondaryPill: {
    minWidth: 124,
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  stopHoldPill: {
    overflow: 'hidden',
    position: 'relative',
  },
  stopFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  secondaryPillText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  subtleAction: {
    minHeight: 48,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleActionText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
