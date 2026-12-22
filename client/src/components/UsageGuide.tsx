import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';

type Props = { visible: boolean; onClose: () => void };

const STEPS: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; desc: string }[] = [
  { icon: 'add-circle-outline', title: 'Thêm món đồ', desc: 'Vào tab Tủ đồ, chọn Thêm đồ rồi chụp hoặc chọn ảnh món bạn có.' },
  { icon: 'sparkles-outline', title: 'Phối đồ', desc: 'Chọn nơi bạn đi hôm nay để nhận gợi ý. Khóa món thích, đổi món khác, rồi Xác nhận mặc.' },
  { icon: 'stats-chart-outline', title: 'Lịch sử / Thống kê', desc: 'Vào tab Lịch sử và Thống kê để xem thói quen mặc đồ của bạn.' },
];

/** Hướng dẫn sử dụng ngắn 3 bước, mở từ nút ? ở màn Hôm nay. */
export default function UsageGuide({ visible, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title}>Hướng dẫn sử dụng</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Đóng hướng dẫn">
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {STEPS.map((s, i) => (
            <View key={s.title} style={styles.step}>
              <View style={styles.iconBg}>
                <Ionicons name={s.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.stepText}>
                <Text style={styles.stepTitle}>{i + 1}. {s.title}</Text>
                <Text style={styles.stepDesc}>{s.desc}</Text>
              </View>
            </View>
          ))}

          <Pressable style={styles.okBtn} onPress={onClose} accessibilityRole="button">
            <Text style={styles.okText}>Đã hiểu</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  step: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, gap: 2 },
  stepTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  stepDesc: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  okBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  okText: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
});