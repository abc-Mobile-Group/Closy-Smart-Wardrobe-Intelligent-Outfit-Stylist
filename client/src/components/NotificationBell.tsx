import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';
import { eventOutfit, PlannedEvent } from '../services/EventService';
import type { WardrobeItem } from '../types/item';
import { daysUntil, formatDateVi } from '../utils/eventDate';

type Props = { events: PlannedEvent[]; items: WardrobeItem[] };

/** Chuông trên màn Hôm nay: số đỏ là sự kiện hôm nay và ngày mai; chạm để xem tất cả sắp tới. */
export default function NotificationBell({ events, items }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const urgent = events.filter((e) => daysUntil(e.date) <= 1).length;

  const go = () => {
    setOpen(false);
    router.push('/events');
  };
  const when = (date: string) => {
    const n = daysUntil(date);
    return n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : `Còn ${n} ngày`;
  };

  return (
    <>
      <Pressable
        style={styles.bell}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={urgent ? `Thông báo, ${urgent} sự kiện sắp diễn ra` : 'Thông báo'}
      >
        <Ionicons name="notifications-outline" size={22} color={colors.primary} />
        {urgent > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{urgent > 9 ? '9+' : urgent}</Text>
          </View>
        )}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)} accessibilityLabel="Đóng thông báo" />
        <View style={styles.panel}>
          <Text style={styles.title}>Thông báo</Text>
          <ScrollView>
            {events.length === 0 && <Text style={styles.sub}>Chưa có sự kiện nào sắp tới.</Text>}
            {events.map((ev) => (
              <Pressable key={ev.id} style={styles.row} onPress={go}>
                <Text style={styles.name}>{when(ev.date)}: {ev.type}</Text>
                <Text style={styles.sub}>{formatDateVi(ev.date)}{ev.note ? ` · ${ev.note}` : ''}</Text>
                <View style={styles.thumbs}>
                  {eventOutfit(ev, items).map((i) => (
                    <Image key={i.id} source={{ uri: i.image_path }} style={styles.thumb} resizeMode="contain" />
                  ))}
                </View>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable onPress={go}>
            <Text style={styles.link}>Quản lý sự kiện</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bell: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  badge: {
    position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8,
    paddingHorizontal: 3, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: colors.onPrimary, fontSize: 10, fontWeight: '800' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.3)' },
  panel: {
    marginTop: 90, marginHorizontal: spacing.md, maxHeight: '65%', padding: spacing.md, gap: spacing.sm,
    borderRadius: radius.lg, backgroundColor: colors.bg,
  },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  row: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 2 },
  name: { fontSize: 14, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted },
  thumbs: { flexDirection: 'row', gap: spacing.xs, marginTop: 4 },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.surfaceSubtle },
  link: { fontSize: 13, fontWeight: '700', color: colors.primary, textAlign: 'center' },
});
