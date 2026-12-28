import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Minus,
  Palette,
  Plus,
  Tag,
  Target,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ColorPicker } from '@/components/ColorPicker';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RollingNumber } from '@/components/RollingNumber';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { SwipeableTagRow } from '@/components/SwipeableTagRow';
import { ToggleButton } from '@/components/ToggleButton';
import { useApp } from '@/context/AppContext';
import { buildSessionsCsv, exportDatabaseBackup, normalizeTagName } from '@/db/database';
import { DEFAULT_SAVED_COLORS } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { BackupPayload, Subject, ThemeMode, WeekStartDay } from '@/types';
import {
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  computeYearlyAnalytics,
} from '@/utils/analytics';
import { formatDuration, formatMinutesHHMM } from '@/utils/date';

type SettingsSection =
  | 'menu'
  | 'appearance'
  | 'timer'
  | 'notifications'
  | 'tags'
  | 'preferences'
  | 'data';

const SECTION_TITLES: Record<SettingsSection, string> = {
  menu: 'Settings',
  appearance: 'Appearance',
  timer: 'Timer',
  notifications: 'Notifications',
  tags: 'Study tags',
  preferences: 'Study preferences',
  data: 'Data management',
};

const THEME_MODES: Array<{ key: ThemeMode; label: string }> = [
  { key: 'dark', label: 'Dark' },
  { key: 'light', label: 'Light' },
  { key: 'system', label: 'System' },
];

function HoldRepeatButton({
  disabled,
  onStep,
  accessibilityLabel,
  children,
  style,
}: {
  disabled: boolean;
  onStep: () => boolean | void;
  accessibilityLabel: string;
  children: React.ReactNode;
  style: object;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepCountRef = useRef(0);
  const activeRef = useRef(false);
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const stopRepeat = () => {
    activeRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    stepCountRef.current = 0;
  };

  useEffect(() => {
    if (disabled) stopRepeat();
  }, [disabled]);

  useEffect(() => stopRepeat, []);

  const fireStep = () => {
    if (!activeRef.current || disabledRef.current) {
      stopRepeat();
      return;
    }
    const canContinue = onStepRef.current();
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    if (canContinue === false) {
      stopRepeat();
      return;
    }
    stepCountRef.current += 1;
    const nextDelay =
      stepCountRef.current === 1
        ? 380
        : stepCountRef.current < 5
        ? 135
        : stepCountRef.current < 10
        ? 85
        : 55;
    timerRef.current = setTimeout(fireStep, nextDelay);
  };

  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => {
        stopRepeat();
        activeRef.current = true;
        fireStep();
      }}
      onPressOut={stopRepeat}
      onResponderTerminate={stopRepeat}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        style,
        { opacity: disabled ? 0.35 : pressed ? 0.72 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    settings,
    subjects,
    sessions,
    todayGoal,
    addSubject,
    editSubject,
    removeSubject,
    updateAppSettings,
    updateTodayGoal,
    restoreFromBackup,
    wipeAllData,
    showToast,
  } = useApp();

  const [section, setSection] = useState<SettingsSection>('menu');
  const [defaultSubjectModalOpen, setDefaultSubjectModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [accentPickerOpen, setAccentPickerOpen] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);

  // Tag management state
  const [tagFormMode, setTagFormMode] = useState<'none' | 'create' | 'edit'>('none');
  const [editingTag, setEditingTag] = useState<Subject | null>(null);
  const [tagNameInput, setTagNameInput] = useState('');
  const [tagColorInput, setTagColorInput] = useState(DEFAULT_SAVED_COLORS[1]);
  const [tagError, setTagError] = useState<string | null>(null);

  // Direction tracker for RollingNumber animation
  const [stepDir, setStepDir] = useState<1 | -1>(1);

  // Mutable ref prevents stale closures during rapid hold-to-repeat stepping
  const timerValsRef = useRef({
    focus: settings.focusDurationMinutes,
    shortBreak: settings.shortBreakMinutes,
    longBreak: settings.longBreakMinutes,
    interval: settings.longBreakInterval,
    dailyGoal: todayGoal.targetSeconds,
  });
  useEffect(() => {
    timerValsRef.current = {
      focus: settings.focusDurationMinutes,
      shortBreak: settings.shortBreakMinutes,
      longBreak: settings.longBreakMinutes,
      interval: settings.longBreakInterval,
      dailyGoal: todayGoal.targetSeconds,
    };
  }, [
    settings.focusDurationMinutes,
    settings.shortBreakMinutes,
    settings.longBreakMinutes,
    settings.longBreakInterval,
    todayGoal.targetSeconds,
  ]);

  // Compute total focused seconds per tag for the Study tags list
  const totalSecondsByTag = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      if (s.sessionType !== 'focus' || !s.subjectId) continue;
      map.set(s.subjectId, (map.get(s.subjectId) ?? 0) + s.durationSeconds);
    }
    return map;
  }, [sessions]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tagFormMode !== 'none') {
        setTagFormMode('none');
        return true;
      }
      if (section !== 'menu') {
        setSection('menu');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [section, tagFormMode]);

  const handleBack = () => {
    if (tagFormMode !== 'none') {
      setTagFormMode('none');
      return;
    }
    if (section !== 'menu') {
      setSection('menu');
      return;
    }
    router.back();
  };

  const defaultSubject = subjects.find((s) => s.id === settings.defaultSubjectId);

  const cardSurface = {
    backgroundColor: colors.card,
    borderColor: colors.glassBorder,
    shadowColor: colors.shadowColor,
  };

  const shareTextFile = async (
    filename: string,
    content: string,
    mimeType: string
  ) => {
    if (Platform.OS === 'web') {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
      return;
    }

    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    file.write(content);

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(file.uri, { mimeType });
    } else {
      showToast(`Saved to ${file.uri}`);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = buildSessionsCsv(sessions);
      await shareTextFile(`focusflow-history-${Date.now()}.csv`, csv, 'text/csv');
    } catch {
      Alert.alert('Export failed', 'Could not export study history.');
    }
  };

  const handleExportAnalytics = async () => {
    try {
      const analyticsPayload = {
        exportedAt: new Date().toISOString(),
        today: computeTodayOverview(sessions),
        weekly: computeWeeklyAnalytics(sessions, settings.weekStartDay),
        monthly: computeMonthlyAnalytics(sessions),
        yearly: computeYearlyAnalytics(sessions),
        subjects: computeSubjectStats(sessions, subjects),
      };
      await shareTextFile(
        `focusflow-analytics-${Date.now()}.json`,
        JSON.stringify(analyticsPayload, null, 2),
        'application/json'
      );
    } catch {
      Alert.alert('Export failed', 'Could not export analytics data.');
    }
  };

  const handleBackupDatabase = async () => {
    try {
      const backup = await exportDatabaseBackup();
      await shareTextFile(
        `focusflow-backup-${Date.now()}.json`,
        JSON.stringify(backup, null, 2),
        'application/json'
      );
    } catch {
      Alert.alert('Backup failed', 'Could not create database backup.');
    }
  };

  const handlePickRestore = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const file = new File(asset.uri);
      const raw = await file.text();
      const parsed = JSON.parse(raw) as BackupPayload;
      if (
        !parsed ||
        parsed.version !== 1 ||
        !Array.isArray(parsed.subjects) ||
        !Array.isArray(parsed.sessions)
      ) {
        Alert.alert('Invalid backup', 'The selected file is not a valid FocusFlow backup.');
        return;
      }
      setPendingRestore(parsed);
    } catch {
      Alert.alert('Restore failed', 'Could not read the backup file.');
    }
  };

  const handleSaveTag = async () => {
    const trimmed = tagNameInput.trim().replace(/\s+/g, ' ');
    const norm = normalizeTagName(trimmed);
    if (!norm) return;

    const dup = subjects.some(
      (s) =>
        normalizeTagName(s.name) === norm &&
        (tagFormMode === 'create' || s.id !== editingTag?.id)
    );
    if (dup) {
      setTagError('A tag with this name already exists.');
      return;
    }

    try {
      setTagError(null);
      if (tagFormMode === 'create') {
        await addSubject(trimmed, tagColorInput);
      } else if (tagFormMode === 'edit' && editingTag) {
        await editSubject(editingTag.id, trimmed, tagColorInput);
      }
      setTagFormMode('none');
    } catch (e) {
      setTagError(e instanceof Error ? e.message : 'Could not save tag.');
    }
  };

  const StepperRow = ({
    label,
    valueLabel,
    onDecrement,
    onIncrement,
    canDecrement,
    canIncrement,
    last = false,
  }: {
    label: string;
    valueLabel: string;
    onDecrement: () => boolean | void;
    onIncrement: () => boolean | void;
    canDecrement: boolean;
    canIncrement: boolean;
    last?: boolean;
  }) => (
    <View
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View style={styles.stepper}>
        <HoldRepeatButton
          disabled={!canDecrement}
          onStep={() => {
            setStepDir(-1);
            return onDecrement();
          }}
          accessibilityLabel={`Decrease ${label}`}
          style={styles.stepTouch}
        >
          <View style={[styles.stepBtnVisual, { backgroundColor: colors.elevatedCard }]}>
            <Minus size={18} strokeWidth={2} color={colors.textPrimary} />
          </View>
        </HoldRepeatButton>

        <View style={styles.stepValWrap}>
          <RollingNumber
            value={valueLabel}
            direction={stepDir}
            style={[styles.stepVal, { color: colors.textPrimary }]}
          />
        </View>

        <HoldRepeatButton
          disabled={!canIncrement}
          onStep={() => {
            setStepDir(1);
            return onIncrement();
          }}
          accessibilityLabel={`Increase ${label}`}
          style={styles.stepTouch}
        >
          <View style={[styles.stepBtnVisual, { backgroundColor: colors.elevatedCard }]}>
            <Plus size={18} strokeWidth={2} color={colors.textPrimary} />
          </View>
        </HoldRepeatButton>
      </View>
    </View>
  );

  // Whole row is tappable to switch toggle
  const ToggleRow = ({
    label,
    value,
    onValueChange,
    disabled = false,
    last = false,
  }: {
    label: string;
    value: boolean;
    onValueChange: (val: boolean) => void;
    disabled?: boolean;
    last?: boolean;
  }) => (
    <Pressable
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={({ pressed }) => [
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
        },
        { opacity: disabled ? 0.5 : pressed ? 0.78 : 1 },
      ]}
    >
      <Text
        style={[
          styles.rowLabel,
          { color: disabled ? colors.textMuted : colors.textPrimary },
        ]}
      >
        {label}
      </Text>
      <ToggleButton
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        accessibilityLabel={label}
      />
    </Pressable>
  );

  const MenuRow = ({
    icon,
    tint,
    label,
    subtitle,
    onPress,
    last = false,
  }: {
    icon: React.ReactNode;
    tint: string;
    label: string;
    subtitle: string;
    onPress: () => void;
    last?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuRow,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.divider,
        },
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: tint }]}>{icon}</View>
      <View style={styles.menuRowText}>
        <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          accessibilityLabel="Back"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.glassBorder,
              shadowColor: colors.shadowColor,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <ArrowLeft size={20} strokeWidth={1.9} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {tagFormMode === 'create'
            ? 'New tag'
            : tagFormMode === 'edit'
            ? 'Edit tag'
            : SECTION_TITLES[section]}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {section === 'menu' ? (
          <>
            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
              General
            </Text>
            <View style={[styles.card, cardSurface]}>
              <MenuRow
                icon={<Palette size={19} strokeWidth={1.8} color={colors.accentOnBg} />}
                tint={colors.accentSoft}
                label="Appearance"
                subtitle={`Theme: ${settings.themeMode}`}
                onPress={() => setSection('appearance')}
              />
              <MenuRow
                icon={<Timer size={19} strokeWidth={1.8} color={colors.success} />}
                tint={colors.successSoft}
                label="Timer"
                subtitle={`${formatMinutesHHMM(settings.focusDurationMinutes)} focus · ${formatMinutesHHMM(settings.shortBreakMinutes)} break`}
                onPress={() => setSection('timer')}
              />
              <MenuRow
                icon={<Bell size={19} strokeWidth={1.8} color={colors.warning} />}
                tint={colors.warningSoft}
                label="Notifications"
                subtitle="Sound, vibration, and timer alerts"
                onPress={() => setSection('notifications')}
                last
              />
            </View>

            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
              Study
            </Text>
            <View style={[styles.card, cardSurface]}>
              <MenuRow
                icon={<Tag size={19} strokeWidth={1.8} color={colors.accentOnBg} />}
                tint={colors.accentSoft}
                label="Study tags"
                subtitle={`${subjects.length} ${subjects.length === 1 ? 'tag' : 'tags'}`}
                onPress={() => setSection('tags')}
              />
              <MenuRow
                icon={<Target size={19} strokeWidth={1.8} color={colors.success} />}
                tint={colors.successSoft}
                label="Study preferences"
                subtitle={`Daily goal: ${formatDuration(todayGoal.targetSeconds)}`}
                onPress={() => setSection('preferences')}
                last
              />
            </View>

            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
              Data
            </Text>
            <View style={[styles.card, cardSurface]}>
              <MenuRow
                icon={<Database size={19} strokeWidth={1.8} color={colors.danger} />}
                tint={colors.dangerSoft}
                label="Data management"
                subtitle="Export CSV, analytics, backup & reset"
                onPress={() => setSection('data')}
                last
              />
            </View>
          </>
        ) : null}

        {section === 'appearance' ? (
          <View style={[styles.card, styles.padCard, cardSurface]}>
            <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
              Theme
            </Text>
            <View
              style={[styles.segmentBar, { backgroundColor: colors.elevatedCard }]}
            >
              {THEME_MODES.map((m) => {
                const active = settings.themeMode === m.key;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => updateAppSettings({ themeMode: m.key })}
                    style={[
                      styles.segmentPill,
                      active && { backgroundColor: colors.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        {
                          color: active ? colors.accentText : colors.textSecondary,
                          fontFamily: active
                            ? 'Inter_600SemiBold'
                            : 'Inter_500Medium',
                        },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.subLabel,
                { color: colors.textSecondary, marginTop: 20 },
              ]}
            >
              Accent color
            </Text>
            <Pressable
              onPress={() => setAccentPickerOpen(true)}
              accessibilityLabel="Choose accent color"
              style={({ pressed }) => [
                styles.colorTriggerRow,
                {
                  backgroundColor: colors.elevatedCard,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <View style={styles.colorTriggerLeft}>
                <View
                  style={[
                    styles.colorPreviewDot,
                    { backgroundColor: settings.accentColor },
                  ]}
                />
                <Text
                  style={[styles.colorPreviewHex, { color: colors.textPrimary }]}
                >
                  {settings.accentColor.toUpperCase()}
                </Text>
              </View>
              <Text
                style={[styles.colorTriggerAction, { color: colors.accentOnBg }]}
              >
                Change
              </Text>
            </Pressable>
          </View>
        ) : null}

        {section === 'timer' ? (
          <View style={[styles.card, cardSurface]}>
            <StepperRow
              label="Focus duration"
              valueLabel={formatMinutesHHMM(settings.focusDurationMinutes)}
              canDecrement={settings.focusDurationMinutes > 5}
              canIncrement={settings.focusDurationMinutes < 120}
              onDecrement={() => {
                const cur = timerValsRef.current.focus;
                const next = Math.max(5, cur - 5);
                if (next === cur) return false;
                timerValsRef.current.focus = next;
                void updateAppSettings({ focusDurationMinutes: next });
                return next > 5;
              }}
              onIncrement={() => {
                const cur = timerValsRef.current.focus;
                const next = Math.min(120, cur + 5);
                if (next === cur) return false;
                timerValsRef.current.focus = next;
                void updateAppSettings({ focusDurationMinutes: next });
                return next < 120;
              }}
            />
            <StepperRow
              label="Short break"
              valueLabel={formatMinutesHHMM(settings.shortBreakMinutes)}
              canDecrement={settings.shortBreakMinutes > 1}
              canIncrement={settings.shortBreakMinutes < 30}
              onDecrement={() => {
                const cur = timerValsRef.current.shortBreak;
                const next = Math.max(1, cur - 1);
                if (next === cur) return false;
                timerValsRef.current.shortBreak = next;
                void updateAppSettings({ shortBreakMinutes: next });
                return next > 1;
              }}
              onIncrement={() => {
                const cur = timerValsRef.current.shortBreak;
                const next = Math.min(30, cur + 1);
                if (next === cur) return false;
                timerValsRef.current.shortBreak = next;
                void updateAppSettings({ shortBreakMinutes: next });
                return next < 30;
              }}
            />
            <StepperRow
              label="Long break"
              valueLabel={formatMinutesHHMM(settings.longBreakMinutes)}
              canDecrement={settings.longBreakMinutes > 5}
              canIncrement={settings.longBreakMinutes < 60}
              onDecrement={() => {
                const cur = timerValsRef.current.longBreak;
                const next = Math.max(5, cur - 5);
                if (next === cur) return false;
                timerValsRef.current.longBreak = next;
                void updateAppSettings({ longBreakMinutes: next });
                return next > 5;
              }}
              onIncrement={() => {
                const cur = timerValsRef.current.longBreak;
                const next = Math.min(60, cur + 5);
                if (next === cur) return false;
                timerValsRef.current.longBreak = next;
                void updateAppSettings({ longBreakMinutes: next });
                return next < 60;
              }}
            />
            <StepperRow
              label="Long break interval"
              valueLabel={`${settings.longBreakInterval}x`}
              canDecrement={settings.longBreakInterval > 2}
              canIncrement={settings.longBreakInterval < 8}
              onDecrement={() => {
                const cur = timerValsRef.current.interval;
                const next = Math.max(2, cur - 1);
                if (next === cur) return false;
                timerValsRef.current.interval = next;
                void updateAppSettings({ longBreakInterval: next });
                return next > 2;
              }}
              onIncrement={() => {
                const cur = timerValsRef.current.interval;
                const next = Math.min(8, cur + 1);
                if (next === cur) return false;
                timerValsRef.current.interval = next;
                void updateAppSettings({ longBreakInterval: next });
                return next < 8;
              }}
            />
            <ToggleRow
              label="Auto-start breaks"
              value={settings.autoStartBreaks}
              onValueChange={(v) => updateAppSettings({ autoStartBreaks: v })}
            />
            <ToggleRow
              label="Auto-start focus sessions"
              value={settings.autoStartFocus}
              onValueChange={(v) => updateAppSettings({ autoStartFocus: v })}
              last
            />
          </View>
        ) : null}

        {section === 'notifications' ? (
          <View style={[styles.card, cardSurface]}>
            <ToggleRow
              label="Completion sound"
              value={settings.completionSound}
              onValueChange={(v) => updateAppSettings({ completionSound: v })}
            />
            <ToggleRow
              label="Vibration"
              value={settings.vibration}
              onValueChange={(v) => updateAppSettings({ vibration: v })}
            />
            <ToggleRow
              label="Timer notifications"
              value={settings.timerNotifications}
              onValueChange={(v) => updateAppSettings({ timerNotifications: v })}
              last
            />
          </View>
        ) : null}

        {section === 'tags' ? (
          tagFormMode === 'none' ? (
            <>
              <Pressable
                onPress={() => {
                  setEditingTag(null);
                  setTagNameInput('');
                  setTagColorInput(DEFAULT_SAVED_COLORS[1]);
                  setTagError(null);
                  setTagFormMode('create');
                }}
                style={({ pressed }) => [
                  styles.addTagBtn,
                  {
                    backgroundColor: colors.accent,
                    shadowColor: colors.shadowColor,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Plus size={18} strokeWidth={2} color={colors.accentText} />
                <Text style={[styles.addTagBtnText, { color: colors.accentText }]}>
                  Add new tag
                </Text>
              </Pressable>

              <Text style={[styles.swipeHint, { color: colors.textMuted }]}>
                Tap a tag to edit
              </Text>

              <View style={[styles.card, cardSurface]}>
                {subjects.length === 0 ? (
                  <Text style={[styles.emptyTagsText, { color: colors.textSecondary }]}>
                    No tags yet. Tap Add new tag to create one.
                  </Text>
                ) : (
                  subjects.map((subj, idx) => (
                    <SwipeableTagRow
                      key={subj.id}
                      subject={subj}
                      totalSeconds={totalSecondsByTag.get(subj.id) ?? 0}
                      isLast={idx === subjects.length - 1}
                      onPressEdit={(target) => {
                        setEditingTag(target);
                        setTagNameInput(target.name);
                        setTagColorInput(target.color);
                        setTagError(null);
                        setTagFormMode('edit');
                      }}
                      onSwipeDelete={(target) => {
                        void removeSubject(target.id);
                      }}
                    />
                  ))
                )}
              </View>
            </>
          ) : (
            <View style={[styles.card, styles.padCard, cardSurface]}>
              <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                Tag name
              </Text>
              <TextInput
                value={tagNameInput}
                onChangeText={(t) => {
                  setTagNameInput(t);
                  if (tagError) setTagError(null);
                }}
                placeholder="e.g. GS1"
                placeholderTextColor={colors.textMuted}
                autoFocus
                maxLength={40}
                style={[
                  styles.tagInput,
                  {
                    backgroundColor: colors.elevatedCard,
                    color: colors.textPrimary,
                  },
                ]}
              />
              {tagError ? (
                <Text
                  style={{
                    color: colors.danger,
                    fontSize: 12,
                    marginTop: 6,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {tagError}
                </Text>
              ) : null}

              <Text
                style={[
                  styles.subLabel,
                  { color: colors.textSecondary, marginTop: 18 },
                ]}
              >
                Color
              </Text>
              <Pressable
                onPress={() => setTagPickerOpen(true)}
                accessibilityLabel="Choose tag color"
                style={({ pressed }) => [
                  styles.colorTriggerRow,
                  {
                    backgroundColor: colors.elevatedCard,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <View style={styles.colorTriggerLeft}>
                  <View
                    style={[
                      styles.colorPreviewDot,
                      { backgroundColor: tagColorInput },
                    ]}
                  />
                  <Text
                    style={[styles.colorPreviewHex, { color: colors.textPrimary }]}
                  >
                    {tagColorInput.toUpperCase()}
                  </Text>
                </View>
                <Text
                  style={[styles.colorTriggerAction, { color: colors.accentOnBg }]}
                >
                  Change
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveTag}
                disabled={!tagNameInput.trim()}
                style={({ pressed }) => [
                  styles.saveTagBtn,
                  {
                    backgroundColor: tagNameInput.trim()
                      ? colors.accent
                      : colors.elevatedCard,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.saveTagBtnText,
                    {
                      color: tagNameInput.trim() ? colors.accentText : colors.textMuted,
                    },
                  ]}
                >
                  {tagFormMode === 'create' ? 'Create tag' : 'Save changes'}
                </Text>
              </Pressable>
            </View>
          )
        ) : null}

        {section === 'preferences' ? (
          <View style={[styles.card, cardSurface]}>
            <StepperRow
              label="Daily focus goal"
              valueLabel={formatDuration(todayGoal.targetSeconds)}
              canDecrement={todayGoal.targetSeconds > 1800}
              canIncrement={todayGoal.targetSeconds < 12 * 3600}
              onDecrement={() => {
                const cur = timerValsRef.current.dailyGoal;
                const next = Math.max(1800, cur - 1800);
                if (next === cur) return false;
                timerValsRef.current.dailyGoal = next;
                void updateTodayGoal(next);
                return next > 1800;
              }}
              onIncrement={() => {
                const cur = timerValsRef.current.dailyGoal;
                const next = Math.min(12 * 3600, cur + 1800);
                if (next === cur) return false;
                timerValsRef.current.dailyGoal = next;
                void updateTodayGoal(next);
                return next < 12 * 3600;
              }}
            />

            <Pressable
              onPress={() => setDefaultSubjectModalOpen(true)}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.divider,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Default tag
              </Text>
              <View style={styles.valueAction}>
                {defaultSubject ? (
                  <View
                    style={[
                      styles.defaultTagDot,
                      { backgroundColor: defaultSubject.color },
                    ]}
                  />
                ) : null}
                <Text style={[styles.valueText, { color: colors.textSecondary }]}>
                  {defaultSubject?.name ?? 'None'}
                </Text>
              </View>
            </Pressable>

            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Week starts on
              </Text>
              <View style={styles.weekToggleRow}>
                {(['monday', 'sunday'] as WeekStartDay[]).map((day) => {
                  const active = settings.weekStartDay === day;
                  return (
                    <Pressable
                      key={day}
                      onPress={() => updateAppSettings({ weekStartDay: day })}
                      style={[
                        styles.weekTab,
                        {
                          backgroundColor: active
                            ? colors.accent
                            : colors.elevatedCard,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.weekTabText,
                          {
                            color: active ? colors.accentText : colors.textSecondary,
                            fontFamily: active
                              ? 'Inter_600SemiBold'
                              : 'Inter_500Medium',
                          },
                        ]}
                      >
                        {day === 'monday' ? 'Mon' : 'Sun'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

        {section === 'data' ? (
          <>
            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
              Export & backup
            </Text>
            <View style={[styles.card, cardSurface]}>
              <MenuRow
                icon={<FileSpreadsheet size={18} strokeWidth={1.8} color={colors.accentOnBg} />}
                tint={colors.accentSoft}
                label="Export study history (CSV)"
                subtitle="Spreadsheet-ready session records"
                onPress={handleExportCsv}
              />
              <MenuRow
                icon={<FileJson size={18} strokeWidth={1.8} color={colors.success} />}
                tint={colors.successSoft}
                label="Export analytics data (JSON)"
                subtitle="Daily, weekly, monthly & subject totals"
                onPress={handleExportAnalytics}
              />
              <MenuRow
                icon={<Download size={18} strokeWidth={1.8} color={colors.warning} />}
                tint={colors.warningSoft}
                label="Backup local database"
                subtitle="Save a full restore snapshot"
                onPress={handleBackupDatabase}
              />
              <MenuRow
                icon={<Upload size={18} strokeWidth={1.8} color={colors.accentOnBg} />}
                tint={colors.accentSoft}
                label="Restore from backup"
                subtitle="Replace local data from a JSON backup"
                onPress={handlePickRestore}
                last
              />
            </View>

            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
              Danger zone
            </Text>
            <View style={[styles.card, cardSurface]}>
              <Pressable
                onPress={() => setClearConfirmOpen(true)}
                style={({ pressed }) => [
                  styles.menuRow,
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={[styles.iconTile, { backgroundColor: colors.dangerSoft }]}>
                  <Trash2 size={18} strokeWidth={1.8} color={colors.danger} />
                </View>
                <View style={styles.menuRowText}>
                  <Text style={[styles.rowLabel, { color: colors.danger }]}>
                    Clear all session data
                  </Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    Tags and settings will be preserved
                  </Text>
                </View>
              </Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>

      <SubjectPickerModal
        visible={defaultSubjectModalOpen}
        selectedSubjectId={settings.defaultSubjectId}
        onSelect={(id) => updateAppSettings({ defaultSubjectId: id })}
        onClose={() => setDefaultSubjectModalOpen(false)}
      />

      <ColorPicker
        visible={accentPickerOpen}
        initialColor={settings.accentColor}
        onChange={(hex) => {
          void updateAppSettings({ accentColor: hex });
        }}
        onClose={() => setAccentPickerOpen(false)}
      />

      <ColorPicker
        visible={tagPickerOpen}
        initialColor={tagColorInput}
        onChange={(hex) => {
          setTagColorInput(hex);
        }}
        onClose={() => setTagPickerOpen(false)}
      />

      <ConfirmModal
        visible={clearConfirmOpen}
        title="Clear all data"
        message="This will permanently delete all recorded study sessions and reset daily goal progress. Tags and settings will be kept."
        confirmLabel="Clear data"
        destructive
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={async () => {
          setClearConfirmOpen(false);
          await wipeAllData();
        }}
      />

      <ConfirmModal
        visible={pendingRestore !== null}
        title="Restore backup"
        message="Restoring from backup will replace your current tags, sessions, and settings."
        confirmLabel="Restore"
        destructive
        onCancel={() => setPendingRestore(null)}
        onConfirm={async () => {
          if (pendingRestore) {
            await restoreFromBackup(pendingRestore);
            setPendingRestore(null);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  groupLabel: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 12,
    marginBottom: 8,
    paddingLeft: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  padCard: {
    padding: 18,
  },
  menuRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRowText: {
    flex: 1,
    gap: 2,
  },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  rowLabel: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  subLabel: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 10,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
  },
  segmentPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
  },
  colorTriggerRow: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  colorTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorPreviewDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  colorPreviewHex: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
  },
  colorTriggerAction: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  stepTouch: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnVisual: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValWrap: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  valueAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  },
  defaultTagDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  valueText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  weekToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weekTab: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekTabText: {
    fontSize: 13,
  },
  addTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: 26,
    marginBottom: 10,
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  addTagBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  swipeHint: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
    marginBottom: 10,
  },
  emptyTagsText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    padding: 20,
    textAlign: 'center',
  },
  tagInput: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  saveTagBtn: {
    marginTop: 22,
    minHeight: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveTagBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
