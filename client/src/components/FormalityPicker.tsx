import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../constants/theme';
import { FORMALITY_LEVELS } from '../constants/formality';
import type { Formality } from '../types/item';

type Props = { value: Formality; onChange: (v: Formality) => void };

/** Chọn độ lịch sự 1-5: một hàng 5 nút, mô tả của mức đang chọn hiện bên dưới. */
export default function FormalityPicker({ value, onChange }: Props) {
  const current = FORMALITY_LEVELS.find((l) => l.value === value) ?? FORMALITY_LEVELS[2];
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {FORMALITY_LEVELS.map((l) => {
          const active = l.value === value;
          return (
            <Pressable
              key={l.value}
              style={[styles.step, active && styles.stepActive]}
              onPress={() => onChange(l.value)}
              accessibilityRole="button"
              accessibilityLabel={`Mức ${l.value}: ${l.label}`}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.num, active && styles.numActive]}>{l.value}</Text>
              <Text style={[styles.short, active && styles.shortActive]} numberOfLines={1}>
                {l.short}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.desc}>
        <Text style={styles.descBold}>{current.label}. </Text>
        {current.desc}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  row: { flexDirection: 'row', gap: spacing.xs },
  step: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    gap: 2,
  },
  stepActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  num: { fontSize: 16, fontWeight: '800', color: colors.textMuted },
  numActive: { color: colors.onPrimary },
  short: { fontSize: 9, fontWeight: '600', color: colors.textLight },
  shortActive: { color: colors.onPrimary },
  desc: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  descBold: { fontWeight: '700', color: colors.primary },
});