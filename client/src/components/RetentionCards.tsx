import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';
import {
  computeStreak,
  computeWardrobeUsage,
  computeWeeklySummary,
  ItemUsage,
  WornEntry,
} from '../services/RetentionService';

interface Props {
  history: WornEntry[];
  items: ItemUsage[];
}

export default function RetentionCards({ history, items }: Props) {
  const now = new Date();
  const streak = computeStreak(history, now);
  const usage = computeWardrobeUsage(items, now);
  const week = computeWeeklySummary(history, items, now);

  const streakHint =
    streak.current === 0
      ? 'Xác nhận mặc một bộ hôm nay để bắt đầu chuỗi.'
      : streak.wornToday
        ? `Kỷ lục của bạn: ${streak.best} ngày.`
        : 'Xác nhận mặc hôm nay để giữ chuỗi nhé.';

  return (
    <View style={styles.wrap}>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Tủ đồ đã dùng trong 30 ngày</Text>
        <Text style={styles.heroNumber}>{usage.percent}%</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${usage.percent}%` }]} />
        </View>
        <Text style={styles.heroSub}>
          {usage.used}/{usage.total} món được mặc lại gần đây
        </Text>
      </View>

      <View style={styles.row}>
        <View style={[styles.card, styles.cardFlex]}>
          <View style={styles.cardHead}>
            <Ionicons name="flame" size={18} color="#EA580C" />
            <Text style={styles.cardTitle}>Chuỗi ngày</Text>
          </View>
          <Text style={styles.big}>{streak.current} ngày</Text>
          <Text style={styles.hint}>{streakHint}</Text>
        </View>

        <View style={[styles.card, styles.cardFlex]}>
          <View style={styles.cardHead}>
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>Tuần này</Text>
          </View>
          <Text style={styles.big}>{week.outfits} bộ</Text>
          <Text style={styles.hint}>
            Mặc {week.activeDays}/7 ngày
            {week.neverWorn > 0 ? `, còn ${week.neverWorn} món chưa từng mặc` : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  hero: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 6,
  },
  heroLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  heroNumber: { fontSize: 44, fontWeight: '800', color: colors.primary },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceSubtle, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  heroSub: { fontSize: 12, color: colors.textMuted },

  row: { flexDirection: 'row', gap: spacing.sm },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  cardFlex: { flex: 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  big: { fontSize: 22, fontWeight: '800', color: colors.text },
  hint: { fontSize: 11, color: colors.textMuted, lineHeight: 15 },
});