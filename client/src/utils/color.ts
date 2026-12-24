import { HSLColor, ColorHarmonyEngine } from '../engine/ColorHarmonyEngine';
import type { WardrobeItem } from '../types/item';

const HEX_RE = /^#[0-9a-f]{6}$/i;

/** "#FFFFFF,#E53935" -> ['#FFFFFF', '#E53935'] (bỏ phần không hợp lệ). */
export const parseExtraColors = (s?: string | null): string[] =>
  (s ?? '').split(',').map((x) => x.trim()).filter((x) => HEX_RE.test(x));

type ColorFields = Pick<WardrobeItem, 'color_h' | 'color_s' | 'color_l'> &
  Partial<Pick<WardrobeItem, 'pattern' | 'extra_colors'>>;

/** Màu chính đứng đầu, rồi tới các màu phụ. */
export const itemColors = (it: ColorFields): HSLColor[] => [
  { h: it.color_h ?? 0, s: it.color_s ?? 0, l: it.color_l ?? 100 },
  ...parseExtraColors(it.extra_colors).map((hex) => ColorHarmonyEngine.hexToHsl(hex)),
];

/** Món nhiều màu / có họa tiết. */
export const isBusy = (it: Partial<Pick<WardrobeItem, 'pattern' | 'extra_colors'>>): boolean =>
  (it.pattern ?? 'solid') !== 'solid' || parseExtraColors(it.extra_colors).length > 0;