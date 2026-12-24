import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';
import { COLOR_PALETTE, PaletteColor, colorById } from '../constants/colors';

type Props = {
  selectedId: string;
  onSelect: (c: PaletteColor) => void;
};

function Dot({ c, active, onPress }: { c: PaletteColor; active: boolean; onPress: () => void }) {
  const light = c.id === 'white' || c.id === 'cream' || c.id === 'beige' || c.id === 'light-gray' || c.id === 'yellow';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={5}
      accessibilityRole="button"
      accessibilityLabel={c.name}
      accessibilityState={{ selected: active }}
      style={[
        styles.dot,
        { backgroundColor: c.hex },
        c.border ? { borderWidth: 1, borderColor: c.border } : null,
        active && styles.dotActive,
      ]}
    >
      {active && <Ionicons name="checkmark" size={15} color={light ? colors.primary : '#FFFFFF'} />}
    </Pressable>
  );
}

/** Bộ chọn màu chính dạng thu gọn: mặc định 1 hàng, chỉ bung lưới 26 màu khi bấm "Đổi màu". */
export default function ColorPicker({ selectedId, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const primary = colorById(selectedId);

  return (
    <View style={styles.wrap}>
      <Pressable
        style={styles.selectorRow}
        onPress={() => setExpanded((prev) => !prev)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.selectorLeft}>
          <View
            style={[
              styles.previewDot,
              { backgroundColor: primary?.hex ?? '#FFFFFF' },
              primary?.border ? { borderWidth: 1, borderColor: primary.border } : null,
            ]}
          />
          <View>
            <Text style={styles.label}>Màu chính</Text>
            <Text style={styles.value}>{primary?.name ?? 'Chưa chọn'}</Text>
          </View>
        </View>
        <View style={styles.toggleBtn}>
          <Text style={styles.toggleText}>{expanded ? 'Thu gọn' : 'Đổi màu'}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.primary}
          />
        </View>
      </Pressable>

      {expanded && (
        <View style={styles.grid}>
          {COLOR_PALETTE.map((c) => (
            <Dot
              key={c.id}
              c={c}
              active={c.id === selectedId}
              onPress={() => {
                onSelect(c);
                setExpanded(false);
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  selectorLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previewDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  value: { fontSize: 14, fontWeight: '700', color: colors.text },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggleText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingTop: 2 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', elevation: 1 },
  dotActive: { borderWidth: 2.5, borderColor: colors.primary },
});
