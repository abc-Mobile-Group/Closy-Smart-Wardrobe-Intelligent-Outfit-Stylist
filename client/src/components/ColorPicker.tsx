import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';
import { COLOR_PALETTE, MAX_EXTRA_COLORS, PATTERNS, PaletteColor, colorById } from '../constants/colors';
import type { Pattern } from '../types/item';

type Props = {
  selectedId: string;
  onSelect: (c: PaletteColor) => void;
  pattern: Pattern;
  onPatternChange: (p: Pattern) => void;
  extraIds: string[];
  onToggleExtra: (c: PaletteColor) => void;
};

function Dot({ c, active, disabled, onPress }: { c: PaletteColor; active: boolean; disabled?: boolean; onPress: () => void }) {
  const light = c.id === 'white' || c.id === 'cream' || c.id === 'beige' || c.id === 'light-gray' || c.id === 'yellow';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={5}
      accessibilityRole="button"
      accessibilityLabel={c.name}
      accessibilityState={{ selected: active, disabled }}
      style={[
        styles.dot,
        { backgroundColor: c.hex },
        c.border ? { borderWidth: 1, borderColor: c.border } : null,
        active && styles.dotActive,
        disabled && styles.dotDisabled,
      ]}
    >
      {active && <Ionicons name="checkmark" size={15} color={light ? colors.primary : '#FFFFFF'} />}
    </Pressable>
  );
}

/** Màu chính (26 màu) + họa tiết + tối đa 2 màu phụ cho món nhiều màu. */
export default function ColorPicker({ selectedId, onSelect, pattern, onPatternChange, extraIds, onToggleExtra }: Props) {
  const primary = colorById(selectedId);
  const extraNames = extraIds.map((id) => colorById(id)?.name).filter(Boolean).join(', ');
  const busy = pattern !== 'solid';

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Màu chính</Text>
        <Text style={styles.value}>{primary?.name ?? 'Chưa chọn'}</Text>
      </View>
      <View style={styles.grid}>
        {COLOR_PALETTE.map((c) => (
          <Dot key={c.id} c={c} active={c.id === selectedId} onPress={() => onSelect(c)} />
        ))}
      </View>

      <Text style={styles.label}>Họa tiết</Text>
      <View style={styles.chipRow}>
        {PATTERNS.map((p) => {
          const active = p.id === pattern;
          return (
            <Pressable
              key={p.id}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onPatternChange(p.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {busy && (
        <>
          <View style={styles.labelRow}>
            <Text style={styles.label}>
              Màu phụ ({extraIds.length}/{MAX_EXTRA_COLORS})
            </Text>
            <Text style={styles.value} numberOfLines={1}>{extraNames || 'Chưa chọn'}</Text>
          </View>
          <View style={styles.grid}>
            {COLOR_PALETTE.filter((c) => c.id !== selectedId).map((c) => {
              const active = extraIds.includes(c.id);
              return (
                <Dot
                  key={c.id}
                  c={c}
                  active={active}
                  disabled={!active && extraIds.length >= MAX_EXTRA_COLORS}
                  onPress={() => onToggleExtra(c)}
                />
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  value: { fontSize: 12, fontWeight: '700', color: colors.primary, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', elevation: 1 },
  dotActive: { borderWidth: 2.5, borderColor: colors.primary },
  dotDisabled: { opacity: 0.3 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.chipInactiveText },
  chipTextActive: { color: colors.chipActiveText, fontWeight: '700' },
});