import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { BarChart3, History, Settings, X } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { SessionType } from '@/types';
import { computeTodayOverview } from '@/utils/analytics';
import { formatDuration } from '@/utils/date';

interface GlassMenuModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigate: (route: '/analytics' | '/history' | '/settings') => void;
}

const MODES: Array<{ key: SessionType; label: string }> = [
  { key: 'focus', label: 'Focus' },
  { key: 'short_break', label: 'Short Break' },
  { key: 'long_break', label: 'Long Break' },
];

export function GlassMenuModal({
  visible,
  onClose,
  onNavigate,
}: GlassMenuModalProps) {
  const { timer, sessions, setSessionMode } = useApp();
  const today = computeTodayOverview(sessions);
  const canSwitchMode = timer.status === 'idle';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={styles.sheet}
          onPress={(e) => e.stopPropagation()}
        >
          {Platform.OS !== 'web' ? (
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          ) : null}
          <View style={styles.sheetOverlay} />

          <View style={styles.header}>
            <Text style={styles.title}>Menu</Text>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <X size={16} color="rgba(255,255,255,0.75)" />
            </Pressable>
          </View>

          {/* Session Mode Switcher */}
          <Text style={styles.sectionLabel}>Session Mode</Text>
          <View style={styles.modeRow}>
            {MODES.map((m) => {
              const active = timer.sessionType === m.key;
              return (
                <Pressable
                  key={m.key}
                  disabled={!canSwitchMode}
                  onPress={() => {
                    setSessionMode(m.key);
                    onClose();
                  }}
                  style={[
                    styles.modePill,
                    active && styles.modePillActive,
                    !canSwitchMode && { opacity: 0.45 },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeText,
                      active && styles.modeTextActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Navigation Links */}
          <Text style={[styles.sectionLabel, { marginTop: 18 }]}>Workspace</Text>
          <View style={styles.navList}>
            <Pressable
              onPress={() => {
                onClose();
                onNavigate('/analytics');
              }}
              style={({ pressed }) => [
                styles.navItem,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <BarChart3 size={18} color="#4EE1B5" strokeWidth={1.8} />
              <Text style={styles.navLabel}>Analytics</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigate('/history');
              }}
              style={({ pressed }) => [
                styles.navItem,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <History size={18} color="#4CB0C4" strokeWidth={1.8} />
              <Text style={styles.navLabel}>Session History</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigate('/settings');
              }}
              style={({ pressed }) => [
                styles.navItem,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Settings size={18} color="rgba(255,255,255,0.8)" strokeWidth={1.8} />
              <Text style={styles.navLabel}>Settings</Text>
            </Pressable>
          </View>

          {/* Subtle Today Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Today: {today.completedFocusSessions}{' '}
              {today.completedFocusSessions === 1 ? 'session' : 'sessions'} ·{' '}
              {today.totalFocusSeconds > 0
                ? formatDuration(today.totalFocusSeconds)
                : '0m'}
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 16, 15, 0.55)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 20,
    paddingLeft: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 310,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
    backgroundColor: 'rgba(13, 38, 36, 0.90)',
    padding: 18,
  },
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    color: 'rgba(255, 255, 255, 0.48)',
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: 'rgba(78, 225, 181, 0.18)',
    borderColor: 'rgba(78, 225, 181, 0.5)',
  },
  modeText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  modeTextActive: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600SemiBold',
  },
  navList: {
    gap: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  navLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  footer: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
});
