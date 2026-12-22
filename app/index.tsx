import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassMenuModal } from '@/components/GlassMenuModal';
import { GlassTimerOrb } from '@/components/GlassTimerOrb';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/theme/ThemeContext';

export default function FocusHomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const {
    timer,
    remainingSeconds,
    selectedSubject,
    selectSubject,
    setSessionTitle,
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
      toValue: adjusting ? 0.2 : 1,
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

  const ringSize = Math.min(272, Math.max(224, Math.min(width - 72, height * 0.35)));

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

  const hintText =
    isBreak && isIdle
      ? timer.sessionType === 'long_break'
        ? 'Long break ready'
        : 'Short break ready'
      : 'Hold and drag to set time';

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
      {/* Top Header (empty left, 2-line hamburger right, no red dot) */}
      <Animated.View style={[styles.topHeader, { opacity: surroundOpacity }]}>
        <View />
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

      {/* Tag Selector & Optional Session Title (no excessive circle border pills) */}
      <Animated.View style={[styles.contextBlock, { opacity: surroundOpacity }]}>
        <Pressable
          onPress={() => setSubjectModalOpen(true)}
          style={({ pressed }) => [
            styles.tagTrigger,
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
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
          {!selectedSubject ? (
            <ChevronRight size={15} color={colors.textSecondary} />
          ) : null}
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

      {/* Center Single Ring Timer */}
      <View style={styles.heroCenter}>
        <GlassTimerOrb
          size={ringSize}
          progress={progress}
          remainingSeconds={remainingSeconds}
          canAdjust={isIdle && !isBreak}
          isIdle={isIdle}
          isAdjusting={isAdjusting}
          hintText={hintText}
          onAdjustingChange={handleAdjustingChange}
          onCommitMinutes={handleCommitMinutes}
        />
      </View>

      {/* Bottom Primary CTA (160x44px) */}
      <Animated.View style={[styles.bottomArea, { opacity: surroundOpacity }]}>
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
                  onPress={stopTimer}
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
                  onPress={resetTimer}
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
                onPress={skipBreak}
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
    height: 44,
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
    marginTop: 8,
    alignItems: 'flex-start',
    gap: 4,
  },
  tagTrigger: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  tagText: {
    fontSize: 15,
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
  bottomArea: {
    alignItems: 'center',
    minHeight: 96,
    justifyContent: 'flex-start',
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
