import React, { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing } from '../constants/theme';
import { HistoryEntry, HistoryService } from '../services/HistoryService';
import { analyzeGaps, analyzeUsage } from '../services/InsightService';
import { OutfitService } from '../services/OutfitService';
import { WeatherService } from '../services/WeatherService';
import { useWardrobeStore } from '../store/wardrobeStore';
import type { WardrobeItem } from '../types/item';
import { dayKeys, wearStats } from '../utils/wearStats';

type Props = { visible: boolean; items: WardrobeItem[]; onClose: () => void };
type Tab = 'worn' | 'idle' | 'gaps';
const TABS: [Tab, string][] = [['worn', 'Đã mặc'], ['idle', 'Ít mặc'], ['gaps', 'Còn thiếu']];

export default function WearOverviewModal({ visible, items, onClose }: Props) {
  const router = useRouter();
  const deleteItem = useWardrobeStore((s) => s.deleteItem);
  const [tab, setTab] = useState<Tab>('worn');
  const [days, setDays] = useState<7 | 30>(7);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFailed(false);
    // Lấy đủ cả kỳ này lẫn kỳ trước để so sánh.
    HistoryService.getSince(dayKeys(days * 2)[0]).then(setEntries).catch(() => setFailed(true));
  }, [visible, days]);

  const ids = items.map((i) => i.id);
  const keys = dayKeys(days);
  const now = wearStats(entries, keys, ids);
  const before = wearStats(entries, dayKeys(days, days), ids);
  const byId = new Map(items.map((i) => [i.id, i]));
  const period = days === 7 ? '7 ngày' : '30 ngày';

  const { underused } = analyzeUsage(items);
  const gaps = analyzeGaps(items);

  const reuse = async (item: WardrobeItem) => {
    const first = (item.contexts || '').split(',').map((c) => c.trim()).find((c) => c && c !== 'Mọi dịp');
    const context = first || 'Đi học';
    const outfit = await OutfitService.findOutfitWith(items, item.id, context, WeatherService.getDefaultWeather());
    if (!outfit) {
      Alert.alert('Chưa phối được', 'Hãy thêm áo/quần đi kèm để Closy phối món này.');
      return;
    }
    onClose();
    router.push({
      pathname: '/outfit-detail',
      params: {
        context,
        title: outfit.title,
        subtitle: outfit.subtitle,
        type: outfit.type,
        harmonyBadge: outfit.harmonyBadge,
        itemsJson: JSON.stringify(outfit.items),
        itemIds: outfit.items.map((i) => i.id).join(','),
      },
    });
  };

  const donate = (item: WardrobeItem) => {
    Alert.alert('Đã cho đi?', `Xóa "${item.name}" khỏi tủ đồ? Hành động này không hoàn tác được.`, [
      { text: 'Giữ lại', style: 'cancel' },
      { text: 'Xóa khỏi tủ', style: 'destructive', onPress: () => deleteItem(item.id) },
    ]);
  };

  const stat = (value: string, label: string) => (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.sub}>{label}</Text>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.center}>
        <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Đóng thống kê" />
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Tổng quan mặc đồ</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Đóng">
              <Ionicons name="close" size={22} color={colors.textLight} />
            </Pressable>
          </View>

          <View style={styles.tabs}>
            {TABS.map(([id, label]) => (
              <Pressable
                key={id}
                style={[styles.tab, tab === id && styles.tabActive]}
                onPress={() => setTab(id)}
                accessibilityState={{ selected: tab === id }}
              >
                <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          {tab === 'worn' && <View style={styles.tabs}>
            {([7, 30] as const).map((d) => (
              <Pressable
                key={d}
                style={[styles.tab, days === d && styles.tabActive]}
                onPress={() => setDays(d)}
                accessibilityState={{ selected: days === d }}
              >
                <Text style={[styles.tabText, days === d && styles.tabTextActive]}>{d} ngày</Text>
              </Pressable>
            ))}
          </View>}

          <ScrollView contentContainerStyle={styles.body}>
            {tab === 'idle' ? (
              underused.length === 0 ? (
                <Text style={styles.sub}>Không có món nào bị bỏ quên.</Text>
              ) : (
                underused.map((u) => (
                  <View key={u.item.id} style={styles.line}>
                    <Image source={{ uri: u.item.image_path }} style={styles.thumb} resizeMode="contain" />
                    <View style={styles.grow}>
                      <Text style={styles.label} numberOfLines={1}>{u.item.name}</Text>
                      <Text style={styles.sub}>
                        {u.neverWorn ? `Chưa mặc lần nào · thêm ${u.idleDays} ngày` : `${u.idleDays} ngày chưa mặc`}
                      </Text>
                      {u.advice === 'donate' && (
                        <Pressable onPress={() => donate(u.item)} hitSlop={6}>
                          <Text style={styles.donate}>Đã cho đi?</Text>
                        </Pressable>
                      )}
                    </View>
                    <Pressable style={[styles.tab, styles.tabActive, styles.action]} onPress={() => reuse(u.item)}>
                      <Text style={[styles.tabText, styles.tabTextActive]}>Phối ngay</Text>
                    </Pressable>
                  </View>
                ))
              )
            ) : tab === 'gaps' ? (
              gaps.length === 0 ? (
                <Text style={styles.sub}>{items.length ? 'Tủ đồ của bạn khá đầy đủ.' : 'Thêm đồ vào tủ để Closy xem còn thiếu gì.'}</Text>
              ) : (
                gaps.map((g) => (
                  <View key={g.id} style={styles.line}>
                    <Ionicons
                      name={g.severity === 'high' ? 'alert-circle-outline' : 'bulb-outline'}
                      size={20}
                      color={g.severity === 'high' ? colors.danger : colors.primary}
                    />
                    <View style={styles.grow}>
                      <Text style={styles.label}>{g.title}</Text>
                      <Text style={styles.sub}>{g.detail}</Text>
                    </View>
                  </View>
                ))
              )
            ) : failed ? (
              <Text style={styles.sub}>Không tải được lịch sử. Hãy đóng và mở lại.</Text>
            ) : (
              <>
                <View style={styles.row}>
                  {stat(`${now.recordedDays}/${days}`, 'ngày đã ghi')}
                  {stat(`${now.wornItems}/${items.length}`, 'món đã mặc')}
                  {stat(String(now.repeats), 'lần mặc lặp')}
                </View>

                {days === 7 ? (
                  <View style={styles.week}>
                    {keys.map((k) => (
                      <View key={k} style={styles.day}>
                        <Text style={styles.sub}>{Number(k.slice(8))}</Text>
                        {(now.byDay.get(k) ?? []).slice(0, 3).map((id) => (
                          <Image key={id} source={{ uri: byId.get(id)?.image_path }} style={styles.mini} resizeMode="contain" />
                        ))}
                        {!now.byDay.has(k) && <View style={styles.empty} />}
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.month}>
                    {keys.map((k) => (
                      <View key={k} style={[styles.cell, now.byDay.has(k) && styles.cellOn]}>
                        <Text style={[styles.cellText, now.byDay.has(k) && styles.tabTextActive]}>{Number(k.slice(8))}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <Text style={styles.label}>Mặc lặp nhiều nhất</Text>
                {now.top.length === 0 ? (
                  <Text style={styles.sub}>Chưa có món nào mặc quá 1 lần trong {period}.</Text>
                ) : (
                  <View style={styles.row}>
                    {now.top.map(([id, count]) => (
                      <View key={id} style={styles.stat}>
                        <Image source={{ uri: byId.get(id)?.image_path }} style={styles.thumb} resizeMode="contain" />
                        <Text style={styles.sub} numberOfLines={1}>{byId.get(id)?.name}</Text>
                        <Text style={styles.label}>{count} lần</Text>
                      </View>
                    ))}
                  </View>
                )}

                {before.recordedDays > 0 && (
                  <Text style={styles.sub}>
                    {period} này bạn mặc {now.wornItems} món khác nhau, {period} trước đó là {before.wornItems} món.
                  </Text>
                )}
                <Text style={styles.note}>Chỉ tính những ngày bạn bấm "Xác nhận mặc".</Text>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: spacing.md },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.4)' },
  card: { maxHeight: '85%', backgroundColor: colors.bg, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  tabs: { flexDirection: 'row', gap: spacing.xs },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.surfaceSubtle },
  tabActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.chipInactiveText },
  tabTextActive: { color: colors.onPrimary },
  body: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.xs },
  stat: { flex: 1, alignItems: 'center', gap: 2, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceCard },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.primary },
  sub: { fontSize: 11, color: colors.textMuted },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  note: { fontSize: 11, color: colors.textLight },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', gap: 3 },
  mini: { width: '100%', aspectRatio: 1, borderRadius: radius.xs, backgroundColor: colors.surfaceSubtle },
  empty: { width: '100%', aspectRatio: 1, borderRadius: radius.xs, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  month: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: { width: 26, height: 26, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSubtle },
  cellOn: { backgroundColor: colors.primary },
  cellText: { fontSize: 10, color: colors.textMuted },
  thumb: { width: 56, height: 56 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceCard },
  grow: { flex: 1, gap: 2 },
  action: { flex: 0, paddingHorizontal: 12 },
  donate: { fontSize: 11, fontWeight: '700', color: colors.danger },
});
