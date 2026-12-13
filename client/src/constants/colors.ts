import { ColorHarmonyEngine } from '../engine/ColorHarmonyEngine';
import type { Pattern } from '../types/item';

export interface PaletteColor {
  id: string;
  name: string;
  hex: string;
  border?: string;
  h: number;
  s: number;
  l: number;
}

// HSL luôn được tính từ HEX nên không còn lệch giữa lúc thêm mới và lúc sửa món.
const c = (id: string, name: string, hex: string, border?: string): PaletteColor => {
  const { h, s, l } = ColorHarmonyEngine.hexToHsl(hex);
  return { id, name, hex: hex.toUpperCase(), border, h, s, l };
};

/** 26 màu. PHẢI khớp id với server/color_extractor.py (_PRESET_DEFS). */
export const COLOR_PALETTE: PaletteColor[] = [
  // Trung tính
  c('white', 'Trắng', '#FFFFFF', '#E2E8F0'),
  c('cream', 'Kem', '#F5F2EB', '#E2E8F0'),
  c('light-gray', 'Xám nhạt', '#C9CDD2'),
  c('gray', 'Xám', '#808080'),
  c('charcoal', 'Xám đậm', '#4A4A4A'),
  c('black', 'Đen', '#1A1D23'),
  // Tông đất
  c('beige', 'Be', '#DCD4C6', '#E2E8F0'),
  c('camel', 'Vàng bò', '#C19A6B'),
  c('brown', 'Nâu', '#795548'),
  // Xanh dương
  c('sky', 'Xanh da trời', '#4FB2F0'),
  c('blue', 'Xanh dương', '#2196F3'),
  c('denim', 'Xanh jeans', '#5B7FA6'),
  c('navy', 'Xanh đậm', '#243A63'),
  // Xanh lá / lục
  c('mint', 'Xanh bạc hà', '#A8D5BA'),
  c('green', 'Xanh lá', '#43A047'),
  c('olive', 'Ô liu', '#636F4E'),
  c('teal', 'Xanh ngọc', '#00897B'),
  // Hồng / đỏ / cam / vàng
  c('dusty-pink', 'Hồng phấn', '#D29B9B'),
  c('hot-pink', 'Hồng đậm', '#D81B60'),
  c('red', 'Đỏ', '#E53935'),
  c('maroon', 'Đỏ đô', '#8E1B2E'),
  c('orange', 'Cam', '#F57C00'),
  c('mustard', 'Vàng mù tạt', '#C9A227'),
  c('yellow', 'Vàng', '#FDD835'),
  // Tím
  c('lavender', 'Tím nhạt', '#B8A9E0'),
  c('purple', 'Tím', '#7E57C2'),
];

export const MAX_EXTRA_COLORS = 2;

export const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'solid', label: 'Trơn' },
  { id: 'stripe', label: 'Kẻ sọc' },
  { id: 'check', label: 'Caro' },
  { id: 'floral', label: 'Hoa' },
  { id: 'print', label: 'In hình' },
  { id: 'colorblock', label: 'Phối khối màu' },
];

export const colorById = (id?: string | null) => COLOR_PALETTE.find((x) => x.id === id);
export const colorByHex = (hex?: string | null) =>
  hex ? COLOR_PALETTE.find((x) => x.hex.toLowerCase() === hex.toLowerCase()) : undefined;