import React, { useEffect, useState } from 'react';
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
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Download,
  Minus,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ColorPicker } from '@/components/ColorPicker';
import { ConfirmModal } from '@/components/ConfirmModal';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { ToggleButton } from '@/components/ToggleButton';
import { useApp } from '@/context/AppContext';
import { buildSessionsCsv, exportDatabaseBackup, normalizeTagName } from '@/db/database';
import { DEFAULT_SAVED_COLORS, getContrastTextColor } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { BackupPayload, Subject, ThemeMode, WeekStartDay } from '@/types';
import {
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  computeYearlyAnalytics,
} from '@/utils/analytics';
import { formatDuration } from '@/utils/date';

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

  const accentTextColor = getContrastTextColor(colors.accent);

  const [section, setSection] = useState<SettingsSection>('menu');
  const [defaultSubjectModalOpen, setDefaultSubjectModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [accentPickerOpen, setAccentPickerOpen] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);

  // Tag management state (only in Settings)
  const [tagFormMode, setTagFormMode] = useState<'none' | 'create' | 'edit'>('none');
  const [editingTag, setEditingTag] = useState<Subject | null>(null);
  const [tagNameInput, setTagNameInput] = useState('');
  const [tagColorInput, setTagColorInput] = useState(DEFAULT_SAVED_COLORS[1]);
  const [tagError, setTagError] = useState<string | null>(null);
  const [deleteTagTarget, setDeleteTagTarget] = useState<Subject | null>(null);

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
    onDecrement: () => void;
    onIncrement: () => void;
    canDecrement: boolean;
    canIncrement: boolean;
    last?: boolean;
  }) => (
    <View
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          disabled={!canDecrement}
          onPress={onDecrement}
          style={({ pressed }) => [
            styles.stepBtn,
            {
              backgroundColor: colors.elevatedCard,
              opacity: !canDecrement ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Minus size={15} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.stepVal, { color: colors.textPrimary }]}>
          {valueLabel}
        </Text>
        <Pressable
          disabled={!canIncrement}
          onPress={onIncrement}
          style={({ pressed }) => [
            styles.stepBtn,
            {
              backgroundColor: colors.elevatedCard,
              opacity: !canIncrement ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Plus size={15} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );

  const ToggleRow = ({
    label,
    value,
    onValueChange,
    last = false,
  }: {
    label: string;
    value: boolean;
    onValueChange: (val: boolean) => void;
    last?: boolean;
  }) => (
    <View
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <ToggleButton
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
      />
    </View>
  );

  const MenuRow = ({
    label,
    subtitle,
    onPress,
    last = false,
  }: {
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
          borderBottomColor: colors.border,
        },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={styles.menuRowText}>
        <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top + 8 },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={handleBack}
            accessibilityLabel="Back"
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
          >
            <ArrowLeft size={20} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {tagFormMode === 'create'
              ? 'New tag'
              : tagFormMode === 'edit'
              ? 'Edit tag'
              : SECTION_TITLES[section]}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {section === 'menu' ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <MenuRow
              label="Appearance"
              subtitle={`Theme: ${settings.themeMode}`}
              onPress={() => setSection('appearance')}
            />
            <MenuRow
              label="Timer"
              subtitle={`${settings.focusDurationMinutes}m focus · ${settings.shortBreakMinutes}m break`}
              onPress={() => setSection('timer')}
            />
            <MenuRow
              label="Notifications"
              subtitle="Sound, vibration, and timer alerts"
              onPress={() => setSection('notifications')}
            />
            <MenuRow
              label="Study tags"
              subtitle={`${subjects.length} tags`}
              onPress={() => setSection('tags')}
            />
            <MenuRow
              label="Study preferences"
              subtitle={`Daily goal: ${formatDuration(todayGoal.targetSeconds)}`}
              onPress={() => setSection('preferences')}
            />
            <MenuRow
              label="Data management"
              subtitle="Export CSV, analytics, backup & reset"
              onPress={() => setSection('data')}
              last
            />
          </View>
        ) : null}

        {section === 'appearance' ? (
          <View style={[styles.card, styles.padCard, { backgroundColor: colors.card }]}>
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
                          color: active ? accentTextColor : colors.textSecondary,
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
                { color: colors.textSecondary, marginTop: 18 },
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
                style={[styles.colorTriggerAction, { color: colors.textSecondary }]}
              >
                Change
              </Text>
            </Pressable>
          </View>
        ) : null}

        {section === 'timer' ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <StepperRow
              label="Focus duration"
              valueLabel={`${settings.focusDurationMinutes}m`}
              canDecrement={settings.focusDurationMinutes > 5}
              canIncrement={settings.focusDurationMinutes < 120}
              onDecrement={() =>
                updateAppSettings({
                  focusDurationMinutes: Math.max(5, settings.focusDurationMinutes - 5),
                })
              }
              onIncrement={() =>
                updateAppSettings({
                  focusDurationMinutes: Math.min(120, settings.focusDurationMinutes + 5),
                })
              }
            />
            <StepperRow
              label="Short break"
              valueLabel={`${settings.shortBreakMinutes}m`}
              canDecrement={settings.shortBreakMinutes > 1}
              canIncrement={settings.shortBreakMinutes < 30}
              onDecrement={() =>
                updateAppSettings({
                  shortBreakMinutes: Math.max(1, settings.shortBreakMinutes - 1),
                })
              }
              onIncrement={() =>
                updateAppSettings({
                  shortBreakMinutes: Math.min(30, settings.shortBreakMinutes + 1),
                })
              }
            />
            <StepperRow
              label="Long break"
              valueLabel={`${settings.longBreakMinutes}m`}
              canDecrement={settings.longBreakMinutes > 5}
              canIncrement={settings.longBreakMinutes < 60}
              onDecrement={() =>
                updateAppSettings({
                  longBreakMinutes: Math.max(5, settings.longBreakMinutes - 5),
                })
              }
              onIncrement={() =>
                updateAppSettings({
                  longBreakMinutes: Math.min(60, settings.longBreakMinutes + 5),
                })
              }
            />
            <StepperRow
              label="Long break interval"
              valueLabel={`${settings.longBreakInterval}x`}
              canDecrement={settings.longBreakInterval > 2}
              canIncrement={settings.longBreakInterval < 8}
              onDecrement={() =>
                updateAppSettings({
                  longBreakInterval: Math.max(2, settings.longBreakInterval - 1),
                })
              }
              onIncrement={() =>
                updateAppSettings({
                  longBreakInterval: Math.min(8, settings.longBreakInterval + 1),
                })
              }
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
          <View style={[styles.card, { backgroundColor: colors.card }]}>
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
                  { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Plus size={16} color={accentTextColor} />
                <Text style={[styles.addTagBtnText, { color: accentTextColor }]}>
                  Add new tag
                </Text>
              </Pressable>

              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {subjects.length === 0 ? (
                  <Text style={[styles.emptyTagsText, { color: colors.textSecondary }]}>
                    No tags yet. Tap Add new tag to create one.
                  </Text>
                ) : (
                  subjects.map((subj, idx) => {
                    const isLast = idx === subjects.length - 1;
                    return (
                      <View
                        key={subj.id}
                        style={[
                          styles.row,
                          !isLast && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.tagNameWrap}>
                          <View
                            style={[
                              styles.tagColorDot,
                              { backgroundColor: subj.color },
                            ]}
                          />
                          <Text
                            style={[styles.rowLabel, { color: colors.textPrimary }]}
                            numberOfLines={1}
                          >
                            {subj.name}
                          </Text>
                        </View>
                        <View style={styles.tagActions}>
                          <Pressable
                            onPress={() => {
                              setEditingTag(subj);
                              setTagNameInput(subj.name);
                              setTagColorInput(subj.color);
                              setTagFormMode('edit');
                            }}
                            accessibilityLabel={`Edit ${subj.name}`}
                            style={styles.tagIconBtn}
                          >
                            <Pencil size={16} color={colors.textSecondary} />
                          </Pressable>
                          <Pressable
                            onPress={() => setDeleteTagTarget(subj)}
                            accessibilityLabel={`Delete ${subj.name}`}
                            style={styles.tagIconBtn}
                          >
                            <Trash2 size={16} color={colors.danger} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </>
          ) : (
            <View style={[styles.card, styles.padCard, { backgroundColor: colors.card }]}>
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
                <Text style={{ color: colors.danger, fontSize: 12, marginTop: 6, fontFamily: 'Inter_500Medium' }}>
                  {tagError}
                </Text>
              ) : null}

              <Text
                style={[
                  styles.subLabel,
                  { color: colors.textSecondary, marginTop: 16 },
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
                  style={[styles.colorTriggerAction, { color: colors.textSecondary }]}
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
                      color: tagNameInput.trim() ? accentTextColor : colors.textMuted,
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
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <StepperRow
              label="Daily focus goal"
              valueLabel={formatDuration(todayGoal.targetSeconds)}
              canDecrement={todayGoal.targetSeconds > 1800}
              canIncrement={todayGoal.targetSeconds < 12 * 3600}
              onDecrement={() =>
                updateTodayGoal(Math.max(1800, todayGoal.targetSeconds - 1800))
              }
              onIncrement={() =>
                updateTodayGoal(Math.min(12 * 3600, todayGoal.targetSeconds + 1800))
              }
            />

            <Pressable
              onPress={() => setDefaultSubjectModalOpen(true)}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Default tag
              </Text>
              <View style={styles.valueAction}>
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
                            color: active ? accentTextColor : colors.textSecondary,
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
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Pressable
              onPress={handleExportCsv}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Export study history (CSV)
              </Text>
              <Download size={16} color={colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={handleExportAnalytics}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Export analytics data (JSON)
              </Text>
              <Download size={16} color={colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={handleBackupDatabase}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Backup local database
              </Text>
              <Download size={16} color={colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={handlePickRestore}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                Restore from backup
              </Text>
              <Upload size={16} color={colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={() => setClearConfirmOpen(true)}
              style={({ pressed }) => [
                styles.row,
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.danger }]}>
                Clear all session data
              </Text>
              <Trash2 size={16} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}

        <View style={{ height: 32 }} />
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
        visible={deleteTagTarget !== null}
        title="Delete tag"
        message={`Delete "${deleteTagTarget?.name}"? Past session records will be preserved.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTagTarget(null)}
        onConfirm={async () => {
          if (deleteTagTarget) {
            await removeSubject(deleteTagTarget.id);
            setDeleteTagTarget(null);
          }
        }}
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  card: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  padCard: {
    padding: 16,
  },
  menuRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  menuRowText: {
    flex: 1,
    gap: 2,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  rowLabel: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  rowSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  subLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
  },
  segmentPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
  },
  colorTriggerRow: {
    minHeight: 48,
    borderRadius: 10,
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
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  colorPreviewHex: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    fontVariant: ['tabular-nums'],
  },
  colorTriggerAction: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    minWidth: 46,
    textAlign: 'center',
  },
  valueAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  valueText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  weekToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weekTab: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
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
    minHeight: 44,
    borderRadius: 10,
    marginBottom: 14,
  },
  addTagBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  emptyTagsText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    padding: 16,
  },
  tagNameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  tagColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tagActions: {
    flexDirection: 'row',
    gap: 4,
  },
  tagIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagInput: {
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  saveTagBtn: {
    marginTop: 22,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveTagBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
