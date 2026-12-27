import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { BarChart3, Flag, Pause, Play, Settings, Square, Tag } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { DurationHoldControl } from '@/components/DurationHoldControl';
import { GlassSurface } from '@/components/GlassSurface';
import { GlassTimerOrb } from '@/components/GlassTimerOrb';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/ThemeContext';
import { formatStopwatchClock } from '@/utils/date';

// Fixed vertical slots so the dial never moves or resizes in any state
const TOP_BLANK_HEIGHT = 112;
const LAP_SLOT_HEIGHT = 112;
const SCROLLER_SLOT_HEIGHT = 56;
const CONTROLS_TOP_GAP = 12;
const CONTROLS_SLOT_HEIGHT = 64;
const DOTS_SLOT_HEIGHT = 36;
const LONG_PRESS_STOP_MS = 600;
const EDGE_GUARD_PX = 24;

export default function FocusHomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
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

  const [activePage, setActivePage] = useState<0 | 1>(0);
  const [labelSheetOpen, setLabelSheetOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [previewMinutes, setPreviewMinutes] = useState<number | null>(null);
  const [smoothProgress, setSmoothProgress] = useState(0);

  const pagerX = useRef(new Animated.Value(0)).current;
  const activePageRef = useRef<0 | 1>(0);
  activePageRef.current = activePage;
  const widthRef = useRef(width);
  widthRef.current = width;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const isAdjustingRef = useRef(false);
  isAdjustingRef.current = isAdjusting;

  const surroundOpacity = useRef(new Animated.Value(1)).current;
  const lapFadeAnim = useRef(new Animated.Value(0)).current;
  const lapTranslateAnim = useRef(new Animated.Value(6)).current;

  // Shared hold-to-stop progress for BOTH Focus Stop and Stopwatch Paused Stop
  const stopHoldProgress = useRef(new Animated.Value(0)).current;
  const stopHoldCompletedRef = useRef(false);

  const goToPage = useCallback(
    (page: 0 | 1) => {
      activePageRef.current = page;
      setActivePage(page);
      const targetX = page === 0 ? 0 : -widthRef.current;
      if (reduceMotionRef.current) {
        pagerX.setValue(targetX);
        return;
      }
      Animated.spring(pagerX, {
        toValue: targetX,
        tension: 220,
        friction: 26,
        useNativeDriver: true,
      }).start();
    },
    [pagerX]
  );

  // Re-sync pager position if viewport width changes (e.g. rotation)
  useEffect(() => {
    pagerX.setValue(activePageRef.current === 0 ? 0 : -width);
  }, [width, pagerX]);

  // Full-screen swipe pager (swipe anywhere including blank space, leaves system edge Back free)
  const pagerPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, g) => {
        if (isAdjustingRef.current) return false;
        const x0 = evt.nativeEvent.pageX;
        const w = widthRef.current;
        // Leave left/right edge free for Android system Back gesture
        if (x0 < EDGE_GUARD_PX || x0 > w - EDGE_GUARD_PX) return false;
        return Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.35;
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderMove: (_, g) => {
        const w = widthRef.current;
        const base = activePageRef.current === 0 ? 0 : -w;
        const nextX = Math.max(-w * 1.05, Math.min(w * 0.05, base + g.dx));
        pagerX.setValue(nextX);
      },
      onPanResponderRelease: (_, g) => {
        const w = widthRef.current;
        const threshold = w * 0.22;
        if (activePageRef.current === 0) {
          if (g.dx < -threshold || g.vx < -0.55) {
            goToPage(1);
          } else {
            goToPage(0);
          }
        } else {
          if (g.dx > threshold || g.vx > 0.55) {
            goToPage(0);
          } else {
            goToPage(1);
          }
        }
      },
      onPanResponderTerminate: () => {
        goToPage(activePageRef.current);
      },
    })
  ).current;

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
      duration: reduceMotion ? 0 : 250,
      useNativeDriver: true,
    }).start();
  }, [showScroller, scrollerOpacity, reduceMotion]);

  const laps = timer.laps ?? [];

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
      if (reduceMotion) {
        lapFadeAnim.setValue(1);
        lapTranslateAnim.setValue(0);
        return;
      }
      lapFadeAnim.setValue(0.35);
      lapTranslateAnim.setValue(6);
      Animated.parallel([
        Animated.timing(lapFadeAnim, {
          toValue: 1,
          duration: 200,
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
  }, [laps.length, isStopwatch, lapFadeAnim, lapTranslateAnim, reduceMotion]);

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
    isAdjustingRef.current = adjusting;
    setIsAdjusting(adjusting);
    if (!adjusting) setPreviewMinutes(null);
    Animated.timing(surroundOpacity, {
      toValue: adjusting ? 0.35 : 1,
      duration: reduceMotion ? 0 : 180,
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

  // Fixed ringSize guaranteed identical across all states
  const padTop = insets.top + 8;
  const padBottom = Math.max(16, insets.bottom + 8);
  const nonDialHeight =
    padTop +
    padBottom +
    TOP_BLANK_HEIGHT +
    LAP_SLOT_HEIGHT +
    SCROLLER_SLOT_HEIGHT +
    CONTROLS_TOP_GAP +
    CONTROLS_SLOT_HEIGHT +
    DOTS_SLOT_HEIGHT;

  const ringSize = useMemo(() => {
    const availForSvg = Math.max(176, height - nonDialHeight - 16);
    const maxByHeight = availForSvg - 24;
    const maxByWidth = width - 84;
    return Math.round(Math.min(258, Math.max(168, Math.min(maxByWidth, maxByHeight))));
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

  const modeLabel =
    ringMode === 'timer' && timer.sessionType === 'short_break'
      ? 'Short break'
      : ringMode === 'timer' && timer.sessionType === 'long_break'
      ? 'Long break'
      : '';

  const handlePrimaryPress = () => {
    if (isIdle) {
      void startTimer();
    } else if (isRunning) {
      void pauseTimer();
    } else {
      void resumeTimer();
    }
  };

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
        duration: reduceMotion ? 0 : 140,
        useNativeDriver: false,
      }).start();
      showToast('Hold Stop to end session');
    }
  };

  const stopFillWidth = stopHoldProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const labelButtonNode = (
    <AnimatedPressable
      disabled={!isIdle}
      onPress={() => setLabelSheetOpen(true)}
      accessibilityLabel={
        selectedSubject ? `Label: ${selectedSubject.name}` : 'Set label and title'
      }
      style={[
        styles.labelBtn,
        {
          backgroundColor: colors.cardSolid,
          borderColor: colors.border,
          shadowColor: colors.shadowColor,
          opacity: isIdle ? 1 : 0.4,
        },
      ]}
    >
      <Tag size={20} strokeWidth={1.9} color={colors.textPrimary} />
      {selectedSubject ? (
        <View
          style={[
            styles.labelColorDot,
            {
              backgroundColor: selectedSubject.color,
              borderColor: colors.cardSolid,
            },
          ]}
        />
      ) : null}
    </AnimatedPressable>
  );

  return (
    <View style={styles.root} {...pagerPan.panHandlers}>
      <Animated.View
        style={[
          styles.pagerTrack,
          {
            width: width * 2,
            transform: [{ translateX: pagerX }],
          },
        ]}
      >
        {/* PAGE 0: TIMER SCREEN */}
        <View
          style={[
            styles.page,
            {
              width,
              paddingTop: padTop,
              paddingBottom: padBottom,
            },
          ]}
        >
          {/* Blank top area (no hamburger, no tag/title card, no "Stopwatch" label) */}
          <Animated.View style={[styles.topBlank, { opacity: surroundOpacity }]}>
            {modeLabel ? (
              <Text style={[styles.modeIndicator, { color: colors.textSecondary }]}>
                {modeLabel}
              </Text>
            ) : null}
          </Animated.View>

          {/* Fixed Center Dial Slot */}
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

          {/* Narrow borderless lap list with soft fading top/bottom divider lines */}
          <View style={styles.lapSlot}>
            {isStopwatch && laps.length > 0 ? (
              <Animated.View
                style={[
                  styles.lapListWrap,
                  {
                    opacity: lapFadeAnim,
                    transform: [{ translateY: lapTranslateAnim }],
                  },
                ]}
              >
                <Svg width={236} height={1} style={styles.lapEdgeLine}>
                  <Defs>
                    <LinearGradient id="lapTopFade" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor={colors.textMuted} stopOpacity="0" />
                      <Stop offset="0.5" stopColor={colors.textMuted} stopOpacity="0.45" />
                      <Stop offset="1" stopColor={colors.textMuted} stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="236" height="1" fill="url(#lapTopFade)" />
                </Svg>

                <ScrollView
                  nestedScrollEnabled
                  bounces
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.lapScrollContent}
                >
                  {laps.map((lap) => {
                    const isFastest = lap.id === fastestLapId;
                    const isSlowest = lap.id === slowestLapId;
                    return (
                      <View key={lap.id} style={styles.lapRow}>
                        <View style={styles.lapLeft}>
                          <Text style={[styles.lapLabel, { color: colors.textSecondary }]}>
                            Lap {lap.lapNumber}
                          </Text>
                          {isFastest ? (
                            <Text style={[styles.lapTagText, { color: colors.success }]}>
                              Fastest
                            </Text>
                          ) : isSlowest ? (
                            <Text style={[styles.lapTagText, { color: colors.danger }]}>
                              Slowest
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.lapTime, { color: colors.textPrimary }]}>
                          {formatStopwatchClock(lap.splitMs)}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <Svg width={236} height={1} style={styles.lapEdgeLine}>
                  <Defs>
                    <LinearGradient id="lapBotFade" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor={colors.textMuted} stopOpacity="0" />
                      <Stop offset="0.5" stopColor={colors.textMuted} stopOpacity="0.45" />
                      <Stop offset="1" stopColor={colors.textMuted} stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="236" height="1" fill="url(#lapBotFade)" />
                </Svg>
              </Animated.View>
            ) : isBreak && isIdle ? (
              <AnimatedPressable
                onPress={() => void skipBreak()}
                style={styles.subtleAction}
              >
                <Text style={[styles.subtleActionText, { color: colors.textSecondary }]}>
                  Skip break
                </Text>
              </AnimatedPressable>
            ) : null}
          </View>

          {/* Horizontal Scroller Slot (takes gesture priority over pager) */}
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

          {/* Controls Slot: centered primary/dual buttons + Label icon button on RIGHT */}
          <Animated.View style={[styles.controlsSlot, { opacity: surroundOpacity }]}>
            <View style={styles.controlsBar}>
              <View style={styles.controlsSideSpacer} />

              <View style={styles.controlsCenter}>
                {isStopwatch ? (
                  isIdle ? (
                    <AnimatedPressable
                      onPress={handlePrimaryPress}
                      accessibilityLabel="Start stopwatch"
                      style={[
                        styles.primaryPill,
                        {
                          backgroundColor: colors.accent,
                          shadowColor: colors.shadowColor,
                        },
                      ]}
                    >
                      <Play size={18} strokeWidth={2} color={colors.accentText} />
                      <Text style={[styles.primaryPillText, { color: colors.accentText }]}>
                        Start
                      </Text>
                    </AnimatedPressable>
                  ) : isRunning ? (
                    <View style={styles.dualRow}>
                      <AnimatedPressable
                        onPress={handlePrimaryPress}
                        accessibilityLabel="Pause stopwatch"
                        style={[
                          styles.dualPrimaryPill,
                          {
                            backgroundColor: colors.accent,
                            shadowColor: colors.shadowColor,
                          },
                        ]}
                      >
                        <Pause size={17} strokeWidth={2} color={colors.accentText} />
                        <Text style={[styles.primaryPillText, { color: colors.accentText }]}>
                          Pause
                        </Text>
                      </AnimatedPressable>

                      <AnimatedPressable
                        onPress={() => void recordLap()}
                        accessibilityLabel="Record lap"
                        style={[
                          styles.dualSecondaryPill,
                          {
                            backgroundColor: colors.cardSolid,
                            borderColor: colors.border,
                            shadowColor: colors.shadowColor,
                          },
                        ]}
                      >
                        <Flag size={17} strokeWidth={1.9} color={colors.textPrimary} />
                        <Text style={[styles.secondaryPillText, { color: colors.textPrimary }]}>
                          Lap
                        </Text>
                      </AnimatedPressable>
                    </View>
                  ) : (
                    // Stopwatch Paused: Stop (left, hold-to-stop) + Resume (right)
                    <View style={styles.dualRow}>
                      <Pressable
                        onPressIn={handleStopPressIn}
                        onPressOut={handleStopPressOut}
                        accessibilityLabel="Hold to stop stopwatch"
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
                        <Square size={15} strokeWidth={2} color={colors.danger} />
                        <Text style={[styles.secondaryPillText, { color: colors.danger }]}>
                          Stop
                        </Text>
                      </Pressable>

                      <AnimatedPressable
                        onPress={handlePrimaryPress}
                        accessibilityLabel="Resume stopwatch"
                        style={[
                          styles.dualPrimaryPill,
                          {
                            backgroundColor: colors.accent,
                            shadowColor: colors.shadowColor,
                          },
                        ]}
                      >
                        <Play size={17} strokeWidth={2} color={colors.accentText} />
                        <Text style={[styles.primaryPillText, { color: colors.accentText }]}>
                          Resume
                        </Text>
                      </AnimatedPressable>
                    </View>
                  )
                ) : isIdle ? (
                  <AnimatedPressable
                    onPress={handlePrimaryPress}
                    accessibilityLabel={isBreak ? 'Start Break' : 'Start Focus'}
                    style={[
                      styles.primaryPill,
                      {
                        backgroundColor: colors.accent,
                        shadowColor: colors.shadowColor,
                      },
                    ]}
                  >
                    <Play size={18} strokeWidth={2} color={colors.accentText} />
                    <Text style={[styles.primaryPillText, { color: colors.accentText }]}>
                      {isBreak ? 'Start Break' : 'Start Focus'}
                    </Text>
                  </AnimatedPressable>
                ) : (
                  // Focus / Break Active: Pause/Resume + Stop (hold-to-stop)
                  <View style={styles.dualRow}>
                    <AnimatedPressable
                      onPress={handlePrimaryPress}
                      accessibilityLabel={isRunning ? 'Pause session' : 'Resume session'}
                      style={[
                        styles.dualPrimaryPill,
                        {
                          backgroundColor: colors.accent,
                          shadowColor: colors.shadowColor,
                        },
                      ]}
                    >
                      {isRunning ? (
                        <Pause size={17} strokeWidth={2} color={colors.accentText} />
                      ) : (
                        <Play size={17} strokeWidth={2} color={colors.accentText} />
                      )}
                      <Text style={[styles.primaryPillText, { color: colors.accentText }]}>
                        {isRunning ? 'Pause' : 'Resume'}
                      </Text>
                    </AnimatedPressable>

                    <Pressable
                      onPressIn={handleStopPressIn}
                      onPressOut={handleStopPressOut}
                      accessibilityLabel="Hold to stop session"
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
                      <Square size={15} strokeWidth={2} color={colors.danger} />
                      <Text style={[styles.secondaryPillText, { color: colors.danger }]}>
                        Stop
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={styles.controlsRight}>{labelButtonNode}</View>
            </View>
          </Animated.View>

          <View style={styles.dotsSpacer} />
        </View>

        {/* PAGE 1: DASHBOARD (Two large centered glass cards: Analysis & Settings) */}
        <View
          style={[
            styles.page,
            styles.dashboardPage,
            {
              width,
              paddingTop: padTop,
              paddingBottom: padBottom + DOTS_SLOT_HEIGHT,
            },
          ]}
        >
          <View style={styles.dashCardsWrap}>
            <AnimatedPressable
              scaleTo={0.97}
              onPress={() => router.push('/analytics')}
              accessibilityLabel="Open Analysis"
            >
              <GlassSurface style={styles.dashCard} contentStyle={styles.dashCardInner}>
                <View style={[styles.dashIconTile, { backgroundColor: colors.accentSoft }]}>
                  <BarChart3 size={28} strokeWidth={1.8} color={colors.accentOnBg} />
                </View>
                <View style={styles.dashTextWrap}>
                  <Text style={[styles.dashTitle, { color: colors.textPrimary }]}>
                    Analysis
                  </Text>
                  <Text style={[styles.dashSub, { color: colors.textSecondary }]}>
                    Trends, breakdowns & history
                  </Text>
                </View>
              </GlassSurface>
            </AnimatedPressable>

            <AnimatedPressable
              scaleTo={0.97}
              onPress={() => router.push('/settings')}
              accessibilityLabel="Open Settings"
            >
              <GlassSurface style={styles.dashCard} contentStyle={styles.dashCardInner}>
                <View style={[styles.dashIconTile, { backgroundColor: colors.successSoft }]}>
                  <Settings size={28} strokeWidth={1.8} color={colors.success} />
                </View>
                <View style={styles.dashTextWrap}>
                  <Text style={[styles.dashTitle, { color: colors.textPrimary }]}>
                    Settings
                  </Text>
                  <Text style={[styles.dashSub, { color: colors.textSecondary }]}>
                    Timer, tags, theme & data
                  </Text>
                </View>
              </GlassSurface>
            </AnimatedPressable>
          </View>
        </View>
      </Animated.View>

      {/* Small tappable page dots fixed near bottom */}
      <View
        pointerEvents="box-none"
        style={[styles.dotsBar, { bottom: padBottom }]}
      >
        {([0, 1] as const).map((idx) => {
          const active = activePage === idx;
          return (
            <Pressable
              key={idx}
              onPress={() => goToPage(idx)}
              hitSlop={12}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={idx === 0 ? 'Timer page' : 'Dashboard page'}
              style={styles.dotTouch}
            >
              <View
                style={[
                  styles.pageDot,
                  {
                    width: active ? 20 : 7,
                    backgroundColor: active ? colors.accentOnBg : colors.textMuted,
                    opacity: active ? 1 : 0.45,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      {/* Label Sheet: session title on top, scrollable tag list below, NO title, NO X button */}
      <SubjectPickerModal
        visible={labelSheetOpen}
        selectedSubjectId={timer.subjectId}
        onSelect={selectSubject}
        titleValue={timer.title ?? ''}
        onChangeTitle={setSessionTitle}
        showTitleInput
        onClose={() => setLabelSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  pagerTrack: {
    flex: 1,
    flexDirection: 'row',
  },
  page: {
    flex: 1,
    paddingHorizontal: 18,
  },
  topBlank: {
    height: TOP_BLANK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 12,
  },
  modeIndicator: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  heroArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapSlot: {
    height: LAP_SLOT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  lapListWrap: {
    width: 236,
    height: LAP_SLOT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapEdgeLine: {
    width: 236,
    height: 1,
  },
  lapScrollContent: {
    width: 236,
    paddingVertical: 4,
  },
  lapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    paddingHorizontal: 6,
  },
  lapLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lapLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  lapTagText: {
    fontSize: 11,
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
    justifyContent: 'center',
    width: '100%',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  controlsSideSpacer: {
    width: 52,
  },
  controlsCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRight: {
    width: 52,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  labelBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    position: 'relative',
  },
  labelColorDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
  },
  primaryPill: {
    minWidth: 162,
    height: 52,
    paddingHorizontal: 24,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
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
    gap: 8,
  },
  dualPrimaryPill: {
    minWidth: 108,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  dualSecondaryPill: {
    minWidth: 96,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 25,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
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
    fontSize: 14,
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
  dotsSpacer: {
    height: DOTS_SLOT_HEIGHT,
  },
  dotsBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: DOTS_SLOT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dotTouch: {
    height: 36,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageDot: {
    height: 7,
    borderRadius: 3.5,
  },
  dashboardPage: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  dashCardsWrap: {
    width: '100%',
    maxWidth: 340,
    gap: 18,
  },
  dashCard: {
    borderRadius: 24,
  },
  dashCardInner: {
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  dashIconTile: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashTextWrap: {
    flex: 1,
    gap: 4,
  },
  dashTitle: {
    fontSize: 21,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  dashSub: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
});
