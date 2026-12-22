import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Minus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { SubjectPickerModal } from '@/components/SubjectPickerModal';
import { useApp } from '@/context/AppContext';
import { buildSessionsCsv, exportDatabaseBackup } from '@/db/database';
import { ACCENT_OPTIONS } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeContext';
import { BackupPayload, ThemeMode, WeekStartDay } from '@/types';
import {
  computeMonthlyAnalytics,
  computeSubjectStats,
  computeTodayOverview,
  computeWeeklyAnalytics,
  computeYearlyAnalytics,
} from '@/utils/analytics';
import { formatDuration } from '@/utils/date';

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
    updateAppSettings,
    updateTodayGoal,
    restoreFromBackup,
    wipeAllData,
  } = useApp();

  const [defaultSubjectModalOpen, setDefaultSubjectModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const defaultSubject = subjects.find((s) => s.id === settings.defaultSubjectId);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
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
      await shareTextFile(
        `focusflow-history-${Date.now()}.csv`,
        csv,
        'text/csv'
      );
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

  const StepperRow = ({
    label,
    valueLabel,
    onDecrement,
    onIncrement,
    canDecrement,
    canIncrement,
  }: {
    label: string;
    valueLabel: string;
    onDecrement: () => void;
    onIncrement: () => void;
    canDecrement: boolean;
    canIncrement: boolean;
  }) => (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          disabled={!canDecrement}
          onPress={onDecrement}
          style={({ pressed }) => [
            styles.stepBtn,
            {
              backgroundColor: colors.elevatedCard,
              borderColor: colors.border,
              opacity: !canDecrement ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Minus size={14} color={colors.textPrimary} />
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
              borderColor: colors.border,
              opacity: !canIncrement ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Plus size={14} color={colors.textPrimary} />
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
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.elevatedCard, true: colors.accentSoft }}
        thumbColor={value ? colors.accent : colors.textMuted}
      />
    </View>
  );

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            onPress={() => router.back()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft size={18} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Settings</Text>
        </View>
        {statusMessage ? (
          <Text style={[styles.toastText, { color: colors.success }]}>
            {statusMessage}
          </Text>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Appearance */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Appearance
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
            Theme
          </Text>
          <View
            style={[
              styles.segmentBar,
              {
                backgroundColor: colors.secondaryBackground,
                borderColor: colors.border,
              },
            ]}
          >
            {THEME_MODES.map((m) => {
              const active = settings.themeMode === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => updateAppSettings({ themeMode: m.key })}
                  style={[
                    styles.segmentPill,
                    active && {
                      backgroundColor: colors.elevatedCard,
                      borderColor: colors.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active ? colors.textPrimary : colors.textSecondary,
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
              { color: colors.textSecondary, marginTop: 14 },
            ]}
          >
            Accent Color
          </Text>
          <View style={styles.accentRow}>
            {ACCENT_OPTIONS.map((opt) => {
              const active = settings.accentColor === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => updateAppSettings({ accentColor: opt.value })}
                  style={[
                    styles.accentChip,
                    {
                      borderColor: active ? opt.value : colors.border,
                      backgroundColor: active
                        ? colors.elevatedCard
                        : colors.secondaryBackground,
                    },
                  ]}
                >
                  <View
                    style={[styles.accentDot, { backgroundColor: opt.value }]}
                  />
                  <Text
                    style={[styles.accentLabel, { color: colors.textPrimary }]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Timer */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Timer
        </Text>
        <View
          style={[
            styles.card,
            styles.noPadCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <StepperRow
            label="Focus duration"
            valueLabel={`${settings.focusDurationMinutes}m`}
            canDecrement={settings.focusDurationMinutes > 5}
            canIncrement={settings.focusDurationMinutes < 90}
            onDecrement={() =>
              updateAppSettings({
                focusDurationMinutes: Math.max(5, settings.focusDurationMinutes - 5),
              })
            }
            onIncrement={() =>
              updateAppSettings({
                focusDurationMinutes: Math.min(90, settings.focusDurationMinutes + 5),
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

        {/* Notifications */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Notifications
        </Text>
        <View
          style={[
            styles.card,
            styles.noPadCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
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

        {/* Study Preferences */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Study Preferences
        </Text>
        <View
          style={[
            styles.card,
            styles.noPadCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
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
              Default subject
            </Text>
            <View style={styles.valueAction}>
              <Text style={[styles.valueText, { color: colors.textSecondary }]}>
                {defaultSubject?.name ?? 'None'}
              </Text>
              <ChevronRight size={16} color={colors.textMuted} />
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
                      styles.weekPill,
                      {
                        backgroundColor: active
                          ? colors.accentSoft
                          : colors.elevatedCard,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.weekPillText,
                        { color: active ? colors.accent : colors.textSecondary },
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

        {/* Data Management */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Data Management
        </Text>
        <View
          style={[
            styles.card,
            styles.noPadCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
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

        <View style={{ height: 32 }} />
      </ScrollView>

      <SubjectPickerModal
        visible={defaultSubjectModalOpen}
        selectedSubjectId={settings.defaultSubjectId}
        onSelect={(id) => updateAppSettings({ defaultSubjectId: id })}
        onClose={() => setDefaultSubjectModalOpen(false)}
      />

      <ConfirmModal
        visible={clearConfirmOpen}
        title="Clear All Data"
        message="This will permanently delete all recorded study sessions and reset daily goal progress. Subjects and settings will be kept."
        confirmLabel="Clear Data"
        destructive
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={async () => {
          setClearConfirmOpen(false);
          await wipeAllData();
          showToast('All session data cleared');
        }}
      />

      <ConfirmModal
        visible={pendingRestore !== null}
        title="Restore Backup"
        message="Restoring from backup will replace your current subjects, sessions, and settings."
        confirmLabel="Restore"
        destructive
        onCancel={() => setPendingRestore(null)}
        onConfirm={async () => {
          if (pendingRestore) {
            await restoreFromBackup(pendingRestore);
            setPendingRestore(null);
            showToast('Backup restored');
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
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.3,
  },
  toastText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 8,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  noPadCard: {
    padding: 0,
    overflow: 'hidden',
  },
  subLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 9,
    borderWidth: 1,
    padding: 3,
  },
  segmentPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  accentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  accentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  accentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  accentLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  rowLabel: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    flex: 1,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    borderWidth: 1,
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
  },
  valueText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  weekToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  weekPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
  },
  weekPillText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});
