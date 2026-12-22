import { Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { SessionType } from '@/types';

const CHANNEL_ID = 'timer-completion';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function setupNotificationsAsync(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Timer Completion',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#8995FF',
        sound: 'default',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleTimerNotification(
  endTimeMs: number,
  sessionType: SessionType,
  subjectName: string | null,
  playSound: boolean
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const delaySeconds = Math.max(1, Math.ceil((endTimeMs - Date.now()) / 1000));

  const title =
    sessionType === 'focus'
      ? 'Focus session complete'
      : sessionType === 'short_break'
      ? 'Short break finished'
      : 'Long break finished';

  const body =
    sessionType === 'focus'
      ? subjectName
        ? `Completed ${subjectName} session. Time for a break.`
        : 'Great work. Ready for a break.'
      : 'Ready to begin your next focus session.';

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: playSound ? 'default' : undefined,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelAllTimerNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore on unsupported environments
  }
}

export async function triggerForegroundCompletionFeedback(options: {
  sound: boolean;
  vibration: boolean;
  notifications: boolean;
  sessionType: SessionType;
  subjectName: string | null;
}): Promise<void> {
  if (options.vibration && Platform.OS !== 'web') {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 180, 100, 180]);
      }
    } catch {
      // Ignore
    }
  }

  if (options.notifications && Platform.OS !== 'web') {
    try {
      const title =
        options.sessionType === 'focus'
          ? 'Focus session complete'
          : options.sessionType === 'short_break'
          ? 'Short break finished'
          : 'Long break finished';
      const body =
        options.sessionType === 'focus'
          ? options.subjectName
            ? `Completed ${options.subjectName} session.`
            : 'Focus session recorded.'
          : 'Break complete. Ready to focus.';

      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: options.sound ? 'default' : undefined,
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
        trigger: null,
      });
    } catch {
      // Ignore
    }
  }
}
