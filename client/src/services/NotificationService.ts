import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { reminderFor } from '../utils/eventReminder';

const CHANNEL = 'events';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensurePermission(): Promise<boolean> {
  // Android 13+ chỉ hiện hộp xin quyền sau khi đã có channel.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Nhắc sự kiện',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  if ((await Notifications.getPermissionsAsync()).granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export class NotificationService {
  /** Trả về id và giờ nhắc; null nếu không đặt được (web, bị chặn quyền, đã qua giờ). */
  static async scheduleEvent(
    event: { date: string; type: string },
    itemNames: string[],
  ): Promise<{ id: string; at: Date } | null> {
    if (Platform.OS === 'web') return null;
    const reminder = reminderFor(event.date);
    if (!reminder || !(await ensurePermission())) return null;
    const outfit = itemNames.length ? `Mặc bộ này nhé: ${itemNames.join(', ')}` : 'Vào Closy chọn đồ nhé.';
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${reminder.when === 'eve' ? 'Mai' : 'Hôm nay'}: ${event.type}`,
        body: outfit,
        data: { url: '/events' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
    });
    return { id, at: reminder.at };
  }

  static async cancel(id?: string | null): Promise<void> {
    if (Platform.OS === 'web' || !id) return;
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }

  /** Gọi onOpen khi người dùng chạm thông báo (kể cả lúc app đang tắt). */
  static onTap(onOpen: () => void): () => void {
    if (Platform.OS === 'web') return () => {};
    if (Notifications.getLastNotificationResponse()) {
      Notifications.clearLastNotificationResponse();
      onOpen();
    }
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      Notifications.clearLastNotificationResponse();
      onOpen();
    });
    return () => sub.remove();
  }
}
