import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmbientBackground } from '@/components/AmbientBackground';
import { GlassMenuModal } from '@/components/GlassMenuModal';
import { GlassTimerOrb } from '@/components/GlassTimerOrb';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';

export default function FocusHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {
    timer,
    remainingSeconds,
    selectedSubject,
    goalJustReached,
    selectSubject,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    skipBreak,
    updateAppSettings,
  } = useApp();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);

  const surroundOpacity = useRef(new Animated.Value(1)).current;

  const handleAdjustingChange = (adjusting: boolean) => {
    setIsAdjusting(adjusting);
    Animated.timing(surroundOpacity, {
      toValue: adjusting ? 0.18 : 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  const handleCommitMinutes = async (minutes: number) => {
    if (timer.sessionType === 'focus') {
      await updateAppSettings({ focusDurationMinutes: minutes });
    } else if (timer.sessionType === 'short_break') {
      await updateAppSettings({ shortBreakMinutes: minutes });
    } else {
      await updateAppSettings({ longBreakMinutes: minutes });
    }
  };

  const progress = useMemo(() => {
    if (timer.totalDurationSeconds <= 0) return 0;
    return 1 - remainingSeconds / timer.totalDurationSeconds;
  }, [remainingSeconds, timer.totalDurationSeconds]);

  const orbSize = Math.min(296, Math.max(236, Math.min(width - 64, height * 0.37)));

  const isIdle = timer.status === 'idle';
  const isRunning = timer.status === 'running';
  const isBreak = timer.sessionType !== 'focus';

  const primaryLabel = isIdle
    ? isBreak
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
    <AmbientBackground>
      <View
        style={[
          styles.screen,
          {
            paddingTop: insets.top + 12,
            paddingBottom: Math.max(28, insets.bottom + 20),
          },
        ]}
      >
        {/* Top Peripheral Header Bar (Left empty, Right 2-line hamburger) */}
        <Animated.View style={[styles.topHeader, { opacity: surroundOpacity }]}>
          <View />
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityLabel="Open menu"
            style={({ pressed }) => [
              styles.hamburgerBtn,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
            ) : null}
            <View style={styles.hamburgerLines}>
              <View style={styles.hamburgerLineTop} />
              <View style={styles.hamburgerLineBottom} />
            </View>
            {goalJustReached || !isIdle ? <View style={styles.notifDot} /> : null}
          </Pressable>
        </Animated.View>

        {/* Upper-Left Context Row (Tag Pill) */}
        <Animated.View style={[styles.contextRow, { opacity: surroundOpacity }]}>
          <Pressable
            onPress={() => setSubjectModalOpen(true)}
            style={({ pressed }) => [
              styles.tagPill,
              { opacity: pressed ? 0.78 : 1 },
            ]}
          >
            {Platform.OS !== 'web' ? (
              <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
            ) : null}
            <View
              style={[
                styles.mintDot,
                { backgroundColor: selectedSubject?.color ?? '#4EE1B5' },
              ]}
            />
            <Text style={styles.tagMutedLabel}>Choose a Tag &gt;</Text>
            <Text style={styles.tagActiveText} numberOfLines={1}>
              {selectedSubject ? selectedSubject.name : 'GS1'}
            </Text>
          </Pressable>
        </Animated.View>

        {/* Center Hero Focal Point (Frosted Glass Orb + Press-and-Hold Scroller) */}
        <View style={styles.heroCenter}>
          <GlassTimerOrb
            size={orbSize}
            progress={progress}
            remainingSeconds={remainingSeconds}
            canAdjust={isIdle}
            isAdjusting={isAdjusting}
            onAdjustingChange={handleAdjustingChange}
            onCommitMinutes={handleCommitMinutes}
            ringColor={isBreak ? '#4CB0C4' : '#4EE1B5'}
          />
        </View>

        {/* Bottom-Anchored Primary Action (Single-CTA at rest) */}
        <Animated.View style={[styles.bottomArea, { opacity: surroundOpacity }]}>
          <Pressable
            onPress={handlePrimaryPress}
            style={({ pressed }) => [
              styles.primaryCta,
              {
                transform: [{ scale: pressed ? 0.98 : 1 }],
                opacity: pressed ? 0.92 : 1,
              },
            ]}
          >
            <View style={styles.ctaSpecular} pointerEvents="none" />
            <Text style={styles.primaryCtaText}>{primaryLabel}</Text>
          </Pressable>

          {!isIdle ? (
            <View style={styles.activeSecondaryRow}>
              <Pressable
                onPress={stopTimer}
                style={({ pressed }) => [
                  styles.subtleGlassBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={styles.subtleGlassBtnText}>Stop</Text>
              </Pressable>

              <Pressable
                onPress={resetTimer}
                style={({ pressed }) => [
                  styles.subtleGlassBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={styles.subtleGlassBtnText}>Reset</Text>
              </Pressable>

              {isBreak ? (
                <Pressable
                  onPress={skipBreak}
                  style={({ pressed }) => [
                    styles.subtleGlassBtn,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={styles.subtleGlassBtnText}>Skip Break</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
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
    </AmbientBackground>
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
  hamburgerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerLines: {
    width: 16,
    gap: 5,
    alignItems: 'flex-end',
  },
  hamburgerLineTop: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  hamburgerLineBottom: {
    width: 12,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF5C5C',
  },
  contextRow: {
    marginTop: 10,
    alignItems: 'flex-start',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
    maxWidth: '88%',
  },
  mintDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowColor: '#4EE1B5',
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  tagMutedLabel: {
    color: 'rgba(255, 255, 255, 0.56)',
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  tagActiveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomArea: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  primaryCta: {
    width: '100%',
    maxWidth: 320,
    height: 56,
    borderRadius: 9999,
    backgroundColor: 'rgba(244, 250, 249, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ctaSpecular: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 9999,
  },
  primaryCtaText: {
    color: '#0F2E2B',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.2,
  },
  activeSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  subtleGlassBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  subtleGlassBtnText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
});
